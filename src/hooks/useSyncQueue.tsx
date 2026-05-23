import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  collection, 
  doc, 
  runTransaction, 
  addDoc, 
  updateDoc, 
  serverTimestamp,
  getDoc 
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useOrganization } from './useOrganization';
import { useAuth } from './useAuth';
import { toast } from 'sonner';

export interface SyncOperation {
  id: string;
  type: 'SALE_CHECKOUT' | 'INVENTORY_ADD' | 'INVENTORY_UPDATE' | 'INVENTORY_DELETE' | 'STOCK_ADJUST';
  data: any;
  queuedAt: string;
  orgId: string;
}

interface SyncQueueContextType {
  queue: SyncOperation[];
  addToQueue: (type: SyncOperation['type'], data: any) => Promise<string>;
  syncAllPending: () => Promise<void>;
  isSyncing: boolean;
}

const SyncQueueContext = createContext<SyncQueueContextType | undefined>(undefined);

export function SyncQueueProvider({ children }: { children: React.ReactNode }) {
  const { currentOrg } = useOrganization();
  const { user } = useAuth();
  const [queue, setQueue] = useState<SyncOperation[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);

  // Load from local storage on mount/organization change
  useEffect(() => {
    const saved = localStorage.getItem('pending_sync_queue');
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as SyncOperation[];
        // Filter by current org if currentOrg is set
        if (currentOrg) {
          setQueue(parsed.filter(item => item.orgId === currentOrg.id));
        } else {
          setQueue(parsed);
        }
      } catch (e) {
        console.error("Failed to parse sync queue:", e);
      }
    }
  }, [currentOrg]);

  // Persists queue to local storage
  const saveQueue = (newQueue: SyncOperation[]) => {
    setQueue(newQueue);
    // Keep local storage synced with elements across all orgs by merging
    try {
      const saved = localStorage.getItem('pending_sync_queue');
      const allQueued: SyncOperation[] = saved ? JSON.parse(saved) : [];
      
      // Filter out elements of current org
      const otherOrgsQueued = currentOrg 
        ? allQueued.filter(item => item.orgId !== currentOrg.id) 
        : allQueued;
      
      const merged = [...otherOrgsQueued, ...newQueue];
      localStorage.setItem('pending_sync_queue', JSON.stringify(merged));
    } catch (e) {
      console.error("Failed to save sync queue:", e);
    }
  };

  const addToQueue = async (type: SyncOperation['type'], data: any): Promise<string> => {
    const orgId = currentOrg?.id || 'unknown';
    const id = `op_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const newItem: SyncOperation = {
      id,
      type,
      data,
      queuedAt: new Date().toISOString(),
      orgId
    };

    const updated = [...queue, newItem];
    saveQueue(updated);
    
    console.log(`[Offline SyncQueue] Queued operation ${type} - ID: ${id}`);
    return id;
  };

  const executeOperation = async (op: SyncOperation) => {
    if (!db) throw new Error("Database not initialized");

    switch (op.type) {
      case 'SALE_CHECKOUT': {
        const { cart, total, paymentMode, customerName, cashierId, cashierName, orgId } = op.data;
        if (!orgId) throw new Error("Missing organization ID in sale checkout payload");

        await runTransaction(db, async (transaction) => {
          const productUpdates: { ref: any, newStock: number }[] = [];

          for (const item of cart) {
            const prodRef = doc(db, 'organizations', orgId, 'products', item.id);
            const prodDoc = await transaction.get(prodRef);
            
            let currentStock = item.stock || 0;
            if (prodDoc.exists()) {
              currentStock = prodDoc.data().stock || 0;
            }
            // Deduced stock, bound floor to 0
            const newStock = Math.max(0, currentStock - item.quantity);
            productUpdates.push({ ref: prodRef, newStock });
          }

          const saleRef = doc(collection(db, 'organizations', orgId, 'sales'));
          
          // Apply stock updates
          productUpdates.forEach(update => {
            transaction.update(update.ref, {
              stock: update.newStock,
              updatedAt: serverTimestamp()
            });
          });

          // Save Sale doc
          transaction.set(saleRef, {
            total,
            itemsCount: cart.length,
            paymentMode,
            cashierId,
            cashierName,
            orgId,
            customerName: customerName || null,
            isCredit: paymentMode === 'credit',
            createdAt: serverTimestamp(),
            isOfflineSynced: true,
            syncedAt: serverTimestamp()
          });

          // Save Sale Items docs
          cart.forEach((item: any) => {
            const row = {
              productId: item.id,
              name: item.name,
              quantity: item.quantity,
              price: item.sellPrice,
              subtotal: item.sellPrice * item.quantity,
              orgId,
              saleId: saleRef.id
            };
            const itemRef = doc(collection(db, 'organizations', orgId, 'sales', saleRef.id, 'items'));
            transaction.set(itemRef, row);
          });

          // Add credit record if relevant
          if (paymentMode === 'credit') {
            const creditRef = doc(collection(db, 'organizations', orgId, 'credits'));
            transaction.set(creditRef, {
              saleId: saleRef.id,
              customerName: customerName || "Customer",
              totalAmount: total,
              paidAmount: 0,
              status: 'pending',
              orgId,
              updatedAt: serverTimestamp()
            });
          }
        });
        break;
      }

      case 'INVENTORY_ADD': {
        const { formData, orgId } = op.data;
        await addDoc(collection(db, 'organizations', orgId, 'products'), {
          ...formData,
          orgId,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          isOfflineSynced: true
        });
        break;
      }

      case 'INVENTORY_UPDATE': {
        const { productId, formData, orgId } = op.data;
        const prodRef = doc(db, 'organizations', orgId, 'products', productId);
        await updateDoc(prodRef, {
          ...formData,
          updatedAt: serverTimestamp(),
          isOfflineSynced: true
        });
        break;
      }

      case 'INVENTORY_DELETE': {
        const { productId, orgId } = op.data;
        const prodRef = doc(db, 'organizations', orgId, 'products', productId);
        await updateDoc(prodRef, { 
          active: false,
          updatedAt: serverTimestamp()
        });
        break;
      }

      case 'STOCK_ADJUST': {
        const { productId, delta, orgId } = op.data;
        const prodRef = doc(db, 'organizations', orgId, 'products', productId);
        
        // Read current stock first
        const prodDoc = await getDoc(prodRef);
        if (prodDoc.exists()) {
          const currentStock = prodDoc.data().stock || 0;
          await updateDoc(prodRef, {
            stock: Math.max(0, currentStock + delta),
            updatedAt: serverTimestamp(),
            isOfflineSynced: true
          });
        }
        break;
      }

      default:
        throw new Error(`Unsupported sync operation type: ${(op as any).type}`);
    }
  };

  const syncAllPending = async () => {
    if (isSyncing || queue.length === 0) return;
    if (!navigator.onLine) {
      console.log("[Offline SyncQueue] Sync skipped - client is currently offline");
      return;
    }

    setIsSyncing(true);
    console.log(`[Offline SyncQueue] Syncing ${queue.length} pending operations...`);
    const toastId = toast.loading(`Synchronisation hors-ligne de ${queue.length} opération(s)...`);

    const remaining: SyncOperation[] = [...queue];
    const failed: SyncOperation[] = [];
    let successCount = 0;

    for (const op of queue) {
      try {
        await executeOperation(op);
        successCount++;
        // Remove from remaining list
        const index = remaining.findIndex(item => item.id === op.id);
        if (index > -1) remaining.splice(index, 1);
        saveQueue([...remaining]);
      } catch (err) {
        console.error(`[Offline SyncQueue] Failed to sync operation ${op.id}:`, err);
        failed.push(op);
      }
    }

    setIsSyncing(false);

    if (successCount > 0) {
      toast.success(`${successCount} opération(s) synchronisée(s) avec succès !`, { id: toastId });
    } else {
      toast.dismiss(toastId);
    }

    if (failed.length > 0) {
      toast.error(`Échec de la synchronisation de ${failed.length} opération(s). Elles seront re-tentées plus tard.`);
    }
  };

  // Automeric trigger on online status restoration
  useEffect(() => {
    const handleOnline = () => {
      console.log("[Offline SyncQueue] Network connection restored. Auto syncing...");
      syncAllPending();
    };

    window.addEventListener('online', handleOnline);
    
    // Periodically retry sync every 30 seconds if we are online and there is pending data
    const interval = setInterval(() => {
      if (queue.length > 0 && navigator.onLine && !isSyncing) {
        syncAllPending();
      }
    }, 30000);

    return () => {
      window.removeEventListener('online', handleOnline);
      clearInterval(interval);
    };
  }, [queue, isSyncing]);

  return (
    <SyncQueueContext.Provider value={{
      queue,
      addToQueue,
      syncAllPending,
      isSyncing
    }}>
      {children}
    </SyncQueueContext.Provider>
  );
}

export function useSyncQueue() {
  const context = useContext(SyncQueueContext);
  if (!context) {
    throw new Error('useSyncQueue must be used within a SyncQueueProvider');
  }
  return context;
}
