import React, { useState, useEffect, useMemo, useRef } from 'react';
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { uploadImageToImgBB } from '../lib/imgbb';
import { useOrganization } from '../hooks/useOrganization';
import { useAuth } from '../hooks/useAuth';
import { isManagerOrOwner, isCashier } from '../lib/permissions';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Plus, Minus, Search, Edit2, Trash2, Package, X, Loader2, Save, Download, Tags, Filter, Scan, ChevronDown, Clock, User, AlertTriangle, RefreshCw, ShoppingBag, HandCoins } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { createPortal } from 'react-dom';
import CategoryManager from '../components/CategoryManager';
import BarcodeScanner from '../components/BarcodeScanner';
import DeleteConfirmationModal from '../components/DeleteConfirmationModal';

import { useTranslation } from 'react-i18next';
import { useSyncQueue } from '../hooks/useSyncQueue';

import { toast } from 'sonner';

export interface TimelineLog {
  id: string;
  type: 'creation' | 'edit' | 'stock_change' | 'delete' | 'alert' | 'sale' | 'credit';
  title: string;
  timestamp: Date;
  userEmail: string;
  details?: {
    itemName?: string;
    amountString?: string;
    modeLabel?: string;
    badgeStatus?: string;
  };
}

export default function Inventory() {
  const { currentOrg, userRole, rolePermissions } = useOrganization();
  const { user } = useAuth();
  const { addToQueue } = useSyncQueue();
  const { t, i18n } = useTranslation();

  const [logs, setLogs] = useState<TimelineLog[]>([]);
  const [salesLogs, setSalesLogs] = useState<TimelineLog[]>([]);
  const [creditsLogs, setCreditsLogs] = useState<TimelineLog[]>([]);

  // Load and sync local logs
  useEffect(() => {
    if (!currentOrg) return;
    const key = `caisse_pro_inv_logs_${currentOrg.id}`;
    const saved = localStorage.getItem(key);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setLogs(parsed.map((l: any) => ({
          ...l,
          timestamp: new Date(l.timestamp)
        })));
      } catch (e) {
        console.error("Failed to parse inventory logs", e);
        setLogs([]);
        localStorage.setItem(key, JSON.stringify([]));
      }
    } else {
      setLogs([]);
      localStorage.setItem(key, JSON.stringify([]));
    }
  }, [currentOrg, user]);

  // Load real-time sales for timeline
  useEffect(() => {
    if (!currentOrg) return;
    const q = query(collection(db, 'organizations', currentOrg.id, 'sales'));
    return onSnapshot(q, (snap) => {
      const list: TimelineLog[] = [];
      snap.forEach((d) => {
        const data = d.data();
        const date = data.createdAt ? (data.createdAt.toDate ? data.createdAt.toDate() : new Date(data.createdAt)) : new Date();
        list.push({
          id: d.id,
          type: 'sale',
          title: data.isCredit ? 'Vente à crédit enregistrée' : 'Vente enregistrée',
          timestamp: date,
          userEmail: data.cashierName || 'Caisse Pro',
          details: {
            itemName: data.customerName ? `Client: ${data.customerName}` : 'Client de passage',
            amountString: `Dépense : ${formatCurrency(data.total || 0, currentOrg.currency)}`,
            modeLabel: `VENTE : ${String(data.paymentMode || 'cash').toUpperCase()}`,
            badgeStatus: data.isCredit ? 'À Crédit' : 'Payé'
          }
        });
      });
      list.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
      setSalesLogs(list.slice(0, 20));
    }, (error) => {
      console.warn("Notice listening to sales for timeline:", error?.message || error);
    });
  }, [currentOrg]);

  // Load real-time credits for timeline
  useEffect(() => {
    if (!currentOrg) return;
    const q = query(collection(db, 'organizations', currentOrg.id, 'credits'));
    return onSnapshot(q, (snap) => {
      const list: TimelineLog[] = [];
      snap.forEach((d) => {
        const data = d.data();
        const date = data.updatedAt ? (data.updatedAt.toDate ? data.updatedAt.toDate() : new Date(data.updatedAt)) : new Date();
        const rest = (data.totalAmount || 0) - (data.paidAmount || 0);
        list.push({
          id: d.id,
          type: 'credit',
          title: data.status === 'paid' ? 'Crédit entièrement remboursé' : 'Crédit client en cours',
          timestamp: date,
          userEmail: 'Gestionnaire Caisse',
          details: {
            itemName: `Client: ${data.customerName || 'Inconnu'}`,
            amountString: `Reste : ${formatCurrency(rest, currentOrg.currency)} / ${formatCurrency(data.totalAmount || 0, currentOrg.currency)}`,
            modeLabel: `CRÉDIT : ${String(data.status || 'En cours').toUpperCase()}`,
            badgeStatus: data.status === 'paid' ? 'Soldé' : 'Non payé'
          }
        });
      });
      list.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
      setCreditsLogs(list.slice(0, 20));
    }, (error) => {
      console.warn("Notice listening to credits for timeline:", error?.message || error);
    });
  }, [currentOrg]);

  const addTimelineLog = (
    type: 'creation' | 'edit' | 'stock_change' | 'delete' | 'alert',
    title: string,
    itemName?: string,
    amountString?: string,
    modeLabel?: string,
    badgeStatus?: string
  ) => {
    if (!currentOrg) return;
    const newLog: TimelineLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      type,
      title,
      timestamp: new Date(),
      userEmail: user?.email || 'caissier@caissepro.com',
      details: {
        itemName,
        amountString,
        modeLabel,
        badgeStatus
      }
    };
    setLogs(prev => {
      const next = [newLog, ...prev].slice(0, 30);
      localStorage.setItem(`caisse_pro_inv_logs_${currentOrg.id}`, JSON.stringify(next));
      return next;
    });
  };

  const [filterLogType, setFilterLogType] = useState<'all' | 'creation' | 'stock_change' | 'alert' | 'sale' | 'credit'>('all');

  const combinedLogs = useMemo(() => {
    const all = [...logs, ...salesLogs, ...creditsLogs];
    return all.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }, [logs, salesLogs, creditsLogs]);

  const filteredLogs = useMemo(() => {
    return combinedLogs.filter(l => {
      if (filterLogType === 'all') return true;
      return l.type === filterLogType;
    });
  }, [combinedLogs, filterLogType]);

  const isManager = isManagerOrOwner(userRole);
  const canEdit = isManager || rolePermissions?.canEditProducts === true;
  const canDelete = isManager || rolePermissions?.canDeleteProducts === true;
  const canEditPrices = isManager || rolePermissions?.canEditPrices === true;
  const canManageCategories = isManager || rolePermissions?.canManageCategories === true;

  const [products, setProducts] = useState<any[]>([]);
  const [recentAdjustments, setRecentAdjustments] = useState<Record<string, { type: 'up' | 'down'; timestamp: number }>>({});
  const prevStocksRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (products.length === 0) return;

    const newAdjustments: Record<string, { type: 'up' | 'down'; timestamp: number }> = {};
    let changed = false;

    products.forEach((p) => {
      const prevStock = prevStocksRef.current[p.id];
      if (prevStock !== undefined && prevStock !== p.stock) {
        newAdjustments[p.id] = {
          type: p.stock > prevStock ? 'up' : 'down',
          timestamp: Date.now()
        };
        changed = true;

        // Auto-remove adjustment after 1.5s to trigger fade-out
        setTimeout(() => {
          setRecentAdjustments(prev => {
            const next = { ...prev };
            delete next[p.id];
            return next;
          });
        }, 1500);
      }
      prevStocksRef.current[p.id] = p.stock;
    });

    if (changed) {
      setRecentAdjustments(prev => ({ ...prev, ...newAdjustments }));
    }
  }, [products]);
  const [categories, setCategories] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerTarget, setScannerTarget] = useState<'search' | 'form'>('search');
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [productToDelete, setProductToDelete] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const itemsPerPage = 20;

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    buyPrice: 0,
    sellPrice: 0,
    stock: 0,
    minStock: 5,
    categoryId: '',
    category: '', // Label denormalized
    barcode: '',
    imageUrl: ''
  });

  useEffect(() => {
    if (!currentOrg) return;
    const pq = query(collection(db, 'organizations', currentOrg.id, 'products'), where('active', '==', true));
    const cq = collection(db, 'organizations', currentOrg.id, 'categories');

    const unsubProducts = onSnapshot(pq, (snap) => {
      const list: any[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setProducts(list);
    }, (error) => {
      console.warn("Products listener notice:", error?.message || error);
    });

    const unsubCategories = onSnapshot(cq, (snap) => {
      setCategories(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsubProducts();
      unsubCategories();
    };
  }, [currentOrg]);

  const handleExportCSV = () => {
    try {
      if (filteredProducts.length === 0) {
        toast.error(t('inventory.no_products_to_export') || 'Aucun produit à exporter');
        return;
      }

      const headers = [
        t('inventory.table.product'),
        t('inventory.table.category'),
        t('inventory.table.barcode'),
        t('inventory.table.stock'),
        t('inventory.form.min_stock'),
        t('inventory.form.buy_price'),
        t('inventory.form.sell_price')
      ];

      const rows = filteredProducts.map(p => [
        p.name,
        p.category || t('inventory.unclassified'),
        p.barcode || '',
        p.stock,
        p.minStock || 5,
        p.buyPrice,
        p.sellPrice
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => {
          const content = String(cell ?? '').replace(/"/g, '""');
          return `"${content}"`;
        }).join(','))
      ].join('\n');

      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `inventory_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      if (document.body.contains(link)) {
        document.body.removeChild(link);
      }
      URL.revokeObjectURL(url);
      
      toast.success(t('inventory.export_success') || 'Inventaire exporté avec succès');
    } catch (error) {
      console.error('Export error:', error);
      toast.error(t('common.error'));
    }
  };

  const handleBarcodeScan = (barcode: string) => {
    if (scannerTarget === 'search') {
      setSearch(barcode);
    } else {
      setFormData(prev => ({ ...prev, barcode }));
    }
    setIsScannerOpen(false);
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(200);
    }
  };

  const filteredProducts = useMemo(() => {
    let result = products.filter(p => {
      const pName = p.name || '';
      const pBarcode = p.barcode || '';
      const matchesSearch = pName.toLowerCase().includes(search.toLowerCase()) || pBarcode.includes(search);
      const matchesCategory = selectedCategory === 'all' || p.categoryId === selectedCategory;
      return matchesSearch && matchesCategory;
    });

    if (sortConfig) {
      result.sort((a, b) => {
        const aValue = a[sortConfig.key];
        const bValue = b[sortConfig.key];
        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [products, search, selectedCategory, sortConfig]);

  const requestSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const paginatedProducts = useMemo(() => {
    return filteredProducts.slice(
      (currentPage - 1) * itemsPerPage,
      currentPage * itemsPerPage
    );
  }, [filteredProducts, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedCategory]);

  const handleOpenModal = (product: any = null) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name,
        buyPrice: product.buyPrice,
        sellPrice: product.sellPrice,
        stock: product.stock,
        minStock: product.minStock || 5,
        categoryId: product.categoryId || '',
        category: product.category || '',
        barcode: product.barcode || '',
        imageUrl: product.imageUrl || ''
      });
    } else {
      setEditingProduct(null);
      setFormData({ name: '', buyPrice: 0, sellPrice: 0, stock: 0, minStock: 5, categoryId: '', category: '', barcode: '', imageUrl: '' });
    }
    setIsModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentOrg) return;

    if (!file.type.startsWith('image/')) {
      alert(t('common.error'));
      return;
    }

    setUploadingImage(true);
    try {
      const url = await uploadImageToImgBB(file);
      setFormData(prev => ({ ...prev, imageUrl: url }));
    } catch (error) {
      console.error("Image upload error:", error);
      alert(t('common.error'));
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCategoryChange = (catId: string) => {
    const cat = categories.find(c => c.id === catId);
    setFormData({ 
      ...formData, 
      categoryId: catId, 
      category: cat ? cat.name : '' 
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrg || !user || !canEdit) return;

    if (!user.emailVerified) {
      const banner = document.getElementById('verification-banner');
      banner?.scrollIntoView({ behavior: 'smooth' });
      alert(t('pos.email_not_verified'));
      return;
    }

    setLoading(true);
    const useOfflineFallback = !navigator.onLine;

    const handleOfflineSubmit = async () => {
      if (editingProduct) {
        await addToQueue('INVENTORY_UPDATE', {
          productId: editingProduct.id,
          formData,
          orgId: currentOrg.id
        });

        // Locally update state so changes display straight away
        setProducts(prev => prev.map(p => p.id === editingProduct.id ? { ...p, ...formData } : p));
        toast.info("Enregistrement de la modification de produit hors-ligne. Synchronisation automatique ultérieure.");
        
        addTimelineLog(
          'edit',
          'Produit mis à jour (Hors-ligne)',
          formData.name,
          `Prix: ${formData.sellPrice} ${currentOrg?.currency || 'FCFA'}`,
          'MODIFICATION HORS-LIGNE',
          'Appliqué'
        );
      } else {
        const offId = `off_prod_${Date.now()}`;
        await addToQueue('INVENTORY_ADD', {
          formData,
          orgId: currentOrg.id
        });

        // Locally append state so item displays instantly
        setProducts(prev => [
          {
            id: offId,
            ...formData,
            orgId: currentOrg.id,
            active: true,
            createdAt: new Date().toISOString()
          },
          ...prev
        ]);
        toast.info("Nouveau produit créé hors-ligne ! Il apparaîtra et sera synchronisé dès le retour du réseau.");
        
        addTimelineLog(
          'creation',
          'Nouveau produit créé (Hors-ligne)',
          formData.name,
          `${formData.stock} unités initiales`,
          'CRÉATION HORS-LIGNE',
          'Réussi'
        );
      }
      setIsModalOpen(false);
    };

    if (useOfflineFallback) {
      await handleOfflineSubmit();
      setLoading(false);
      return;
    }

    try {
      if (editingProduct) {
        await updateDoc(doc(db, 'organizations', currentOrg.id, 'products', editingProduct.id), {
          ...formData,
          updatedAt: serverTimestamp()
        });

        // Audit log price/product changes
        if (editingProduct.sellPrice !== formData.sellPrice || editingProduct.buyPrice !== formData.buyPrice) {
          await addDoc(collection(db, 'organizations', currentOrg.id, 'audit_logs'), {
            orgId: currentOrg.id,
            action: 'PRICE_CHANGE',
            userId: user?.uid || '',
            userEmail: user?.email || '',
            userName: user?.displayName || 'Gérant',
            userRole: userRole || 'MANAGER',
            details: `Modif prix ${formData.name}: Vente (${editingProduct.sellPrice} -> ${formData.sellPrice}), Achat (${editingProduct.buyPrice} -> ${formData.buyPrice})`,
            beforeValue: { sellPrice: editingProduct.sellPrice, buyPrice: editingProduct.buyPrice },
            afterValue: { sellPrice: formData.sellPrice, buyPrice: formData.buyPrice },
            createdAt: serverTimestamp()
          });
        }

        // Audit log stock change if modified via form
        if (editingProduct.stock !== formData.stock) {
          const delta = formData.stock - editingProduct.stock;
          await addDoc(collection(db, 'organizations', currentOrg.id, 'stock_movements'), {
            orgId: currentOrg.id,
            productId: editingProduct.id,
            productName: formData.name,
            quantityDelta: delta,
            stockBefore: editingProduct.stock || 0,
            stockAfter: formData.stock,
            type: delta > 0 ? 'ENTREE_STOCK' : 'AJUSTEMENT_MANUEL',
            userId: user?.uid || '',
            userEmail: user?.email || '',
            userName: user?.displayName || 'Gérant',
            userRole: userRole || 'MANAGER',
            reason: `Ajustement fiche produit (${editingProduct.stock} -> ${formData.stock})`,
            createdAt: serverTimestamp()
          });
        }
        
        addTimelineLog(
          'edit',
          'Produit mis à jour',
          formData.name,
          `Prix: ${formData.sellPrice} ${currentOrg?.currency || 'FCFA'}`,
          'MODIFICATION',
          'Appliqué'
        );
      } else {
        const prodDoc = await addDoc(collection(db, 'organizations', currentOrg.id, 'products'), {
          ...formData,
          orgId: currentOrg.id,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });

        // Audit log product creation
        await addDoc(collection(db, 'organizations', currentOrg.id, 'audit_logs'), {
          orgId: currentOrg.id,
          action: 'PRODUCT_CREATE',
          userId: user?.uid || '',
          userEmail: user?.email || '',
          userName: user?.displayName || 'Gérant',
          userRole: userRole || 'MANAGER',
          details: `Création produit ${formData.name} (Prix vente: ${formData.sellPrice}, Stock: ${formData.stock})`,
          createdAt: serverTimestamp()
        });

        if (formData.stock > 0) {
          await addDoc(collection(db, 'organizations', currentOrg.id, 'stock_movements'), {
            orgId: currentOrg.id,
            productId: prodDoc.id,
            productName: formData.name,
            quantityDelta: formData.stock,
            stockBefore: 0,
            stockAfter: formData.stock,
            type: 'ENTREE_STOCK',
            userId: user?.uid || '',
            userEmail: user?.email || '',
            userName: user?.displayName || 'Gérant',
            userRole: userRole || 'MANAGER',
            reason: 'Création initiale du produit',
            createdAt: serverTimestamp()
          });
        }
        
        addTimelineLog(
          'creation',
          'Nouveau produit créé',
          formData.name,
          `${formData.stock} unités initiales`,
          'CRÉATION',
          'Réussi'
        );
      }
      setIsModalOpen(false);
    } catch (error: any) {
      const isNetworkError = error?.code === 'unavailable' || 
        error?.message?.toLowerCase().includes('offline') || 
        error?.message?.toLowerCase().includes('network') || 
        error?.message?.toLowerCase().includes('unreachable');

      if (isNetworkError) {
        console.warn("[Inventory] Write failed, falling back to Sync Queue:", error);
        await handleOfflineSubmit();
      } else {
        handleFirestoreError(error, OperationType.WRITE, 'products');
      }
    } finally {
      setLoading(false);
    }
  };

  const updateStock = async (id: string, delta: number) => {
    if (!currentOrg || !canEdit) return;
    const p = products.find(prod => prod.id === id);
    if (!p) return;

    const useOfflineFallback = !navigator.onLine;

    const handleOfflineStock = async () => {
      await addToQueue('STOCK_ADJUST', {
        productId: id,
        delta,
        orgId: currentOrg.id
      });
      // Locally update state instantly
      const newStock = Math.max(0, (p.stock || 0) + delta);
      setProducts(prev => prev.map(prod => prod.id === id ? { ...prod, stock: newStock } : prod));
      toast.info("Ajustement de stock enregistré hors-ligne.");

      addTimelineLog(
        'stock_change',
        delta > 0 ? 'Stock réapprovisionné' : 'Stock diminué',
        p.name,
        `${delta > 0 ? '+' : ''}${delta} unités (Nouveau : ${newStock})`,
        delta > 0 ? 'RÉAPPROVISIONNEMENT HORS-LIGNE' : 'PRÉLÈVEMENT HORS-LIGNE',
        'Réussi'
      );

      if (newStock <= (p.minStock || 5)) {
        addTimelineLog(
          'alert',
          'Alerte : Stock minimal atteint',
          p.name,
          `${newStock} unités restantes`,
          'SURVEILLANCE',
          'Seuil critique'
        );
      }
    };

    if (useOfflineFallback) {
      await handleOfflineStock();
      return;
    }

    try {
      const newStock = Math.max(0, (p.stock || 0) + delta);
      await updateDoc(doc(db, 'organizations', currentOrg.id, 'products', id), {
        stock: newStock,
        updatedAt: serverTimestamp()
      });

      // Record stock movement audit log
      await addDoc(collection(db, 'organizations', currentOrg.id, 'stock_movements'), {
        orgId: currentOrg.id,
        productId: id,
        productName: p.name,
        quantityDelta: delta,
        stockBefore: p.stock || 0,
        stockAfter: newStock,
        type: 'AJUSTEMENT_MANUEL',
        userId: user?.uid || '',
        userEmail: user?.email || '',
        userName: user?.displayName || 'Gérant',
        userRole: userRole || 'MANAGER',
        reason: delta > 0 ? `Entrée manuelle (+${delta})` : `Ajustement/Prélèvement (${delta})`,
        createdAt: serverTimestamp()
      });

      addTimelineLog(
        'stock_change',
        delta > 0 ? 'Stock réapprovisionné' : 'Stock diminué',
        p.name,
        `${delta > 0 ? '+' : ''}${delta} unités (Nouveau : ${newStock})`,
        delta > 0 ? 'RÉAPPROVISIONNEMENT' : 'PRÉLÈVEMENT',
        'Réussi'
      );

      if (newStock <= (p.minStock || 5)) {
        addTimelineLog(
          'alert',
          'Alerte : Stock minimal atteint',
          p.name,
          `${newStock} unités restantes`,
          'SURVEILLANCE',
          'Seuil critique'
        );
      }
    } catch (error: any) {
      const isNetworkError = error?.code === 'unavailable' || 
        error?.message?.toLowerCase().includes('offline') || 
        error?.message?.toLowerCase().includes('network') || 
        error?.message?.toLowerCase().includes('unreachable');

      if (isNetworkError) {
        console.warn("[Inventory] Stock update failed, falling back to Sync Queue:", error);
        await handleOfflineStock();
      } else {
        console.error(error);
      }
    }
  };

  const handleDelete = async () => {
    if (!currentOrg || !productToDelete || !canDelete) return;
    const prod = products.find(p => p.id === productToDelete);
    setLoading(true);

    const useOfflineFallback = !navigator.onLine;

    const handleOfflineDelete = async () => {
      await addToQueue('INVENTORY_DELETE', {
        productId: productToDelete,
        orgId: currentOrg.id
      });
      // Locally update state instantly
      setProducts(prev => prev.map(p => p.id === productToDelete ? { ...p, active: false } : p));
      setProductToDelete(null);
      toast.info("Suppression de produit enregistrée hors-ligne.");

      if (prod) {
        addTimelineLog(
          'delete',
          'Produit archivé (Hors-ligne)',
          prod.name,
          'Retiré de l\'inventaire d\'affichage',
          'SUPPRESSION HORS-LIGNE',
          'Suivi'
        );
      }
    };

    if (useOfflineFallback) {
      await handleOfflineDelete();
      setLoading(false);
      return;
    }

    try {
      await updateDoc(doc(db, 'organizations', currentOrg.id, 'products', productToDelete), { active: false });
      if (prod) {
        addTimelineLog(
          'delete',
          'Produit archivé',
          prod.name,
          'Retiré de l\'inventaire actif',
          'ARCHIVAGE',
          'Réussi'
        );
      }
      setProductToDelete(null);
    } catch (error: any) {
      const isNetworkError = error?.code === 'unavailable' || 
        error?.message?.toLowerCase().includes('offline') || 
        error?.message?.toLowerCase().includes('network') || 
        error?.message?.toLowerCase().includes('unreachable');

      if (isNetworkError) {
        console.warn("[Inventory] Product deletion failed, falling back to Sync Queue:", error);
        await handleOfflineDelete();
      } else {
        handleFirestoreError(error, OperationType.WRITE, 'products');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 sm:gap-6">
        <div>
          <h2 className="text-2xl sm:text-4xl font-sans font-bold text-[#1A1A19]"><span>{t('inventory.title')}</span></h2>
          <p className="text-xs sm:text-base text-[#8E9299] mt-1"><span>{t('inventory.subtitle')}</span></p>
        </div>
        <div className="flex flex-wrap gap-2 sm:gap-3 w-full sm:w-auto">
          {canManageCategories && (
            <button
              onClick={() => setIsCatModalOpen(true)}
              className="flex-1 sm:flex-none px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl sm:rounded-2xl border border-[#E6E6E6] bg-white flex items-center justify-center gap-2 font-bold text-[9px] sm:text-[10px] uppercase tracking-widest hover:bg-[#F5F5F0] transition-all text-[#5A5A40] shadow-sm"
            >
              <Tags className="w-4 h-4" /> <span>{t('inventory.categories')}</span>
            </button>
          )}
          {canEdit && (
            <button
              onClick={() => handleOpenModal()}
              className="flex-1 sm:flex-none bg-[#1A1A19] text-white px-4 sm:px-8 py-3.5 sm:py-4 rounded-xl sm:rounded-2xl flex items-center justify-center gap-2 font-bold text-[9px] sm:text-[10px] uppercase tracking-widest hover:bg-black transition-all shadow-xl shadow-black/10 active:scale-95"
            >
              <Plus className="w-5 h-5" /> <span>{t('inventory.add_product')}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <div className="xl:col-span-8 space-y-4 sm:space-y-6">
        <div className="flex flex-col md:flex-row gap-3 sm:gap-4 items-center">
          <div className="relative flex-1 w-full group">
            <Search className="absolute left-4 sm:left-5 top-1/2 -translate-y-1/2 text-[#8E9299] w-4 h-4 sm:w-5 sm:h-5 group-focus-within:text-[#5A5A40] transition-colors" />
            <input
              type="text"
              placeholder={t('inventory.search_placeholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 sm:pl-14 pr-12 sm:pr-14 py-3 sm:py-4 rounded-xl sm:rounded-2xl bg-white border border-[#E6E6E6] outline-none focus:border-[#5A5A40] focus:ring-4 focus:ring-[#5A5A40]/5 transition-all shadow-sm text-xs sm:text-sm font-medium"
            />
            <button 
              onClick={() => {
                setScannerTarget('search');
                setIsScannerOpen(true);
              }}
              className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 p-1.5 sm:p-2 bg-[#F5F5F0] rounded-lg sm:rounded-xl text-[#5A5A40] hover:bg-[#E6E6E6] transition-colors"
            >
              <Scan className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
          <div className="relative w-full md:w-64">
            <Filter className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8E9299] w-3 h-3 sm:w-4 sm:h-4" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full pl-10 pr-10 py-3 sm:py-4 rounded-xl sm:rounded-2xl bg-white border border-[#E6E6E6] outline-none appearance-none cursor-pointer text-xs sm:text-sm font-medium focus:border-[#5A5A40] transition-all shadow-sm"
            >
              <option value="all">{t('pos.all_categories')}</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-[#8E9299] w-3 h-3 sm:w-4 sm:h-4 pointer-events-none" />
          </div>
          <div className="flex gap-2 w-full md:w-auto">
            <button 
              onClick={handleExportCSV}
              className="flex-1 md:flex-none p-3.5 sm:p-4 bg-white border border-[#E6E6E6] rounded-xl sm:rounded-2xl text-[#5A5A40] hover:bg-[#F5F5F0] shadow-sm transition-all active:scale-95 flex items-center justify-center"
            >
              <Download className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="bg-white rounded-[24px] sm:rounded-[40px] border border-[#E6E6E6] shadow-2xl shadow-black/5 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F5F5F0] bg-[#FDFDFB]">
                  <th className="hidden lg:table-cell px-8 py-5 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] w-16">#</th>
                  <th className="hidden sm:table-cell px-4 py-5 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] w-20"><span>{t('inventory.table.image')}</span></th>
                  <th 
                    className="px-4 sm:px-6 py-4 sm:py-5 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299] cursor-pointer hover:text-[#5A5A40] transition-colors"
                    onClick={() => requestSort('name')}
                  >
                    <div className="flex items-center gap-2">
                       <span>{t('inventory.table.product')}</span>
                       {sortConfig?.key === 'name' && <span className="text-[8px]">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>}
                    </div>
                  </th>
                  <th 
                    className="hidden lg:table-cell px-6 py-5 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] cursor-pointer hover:text-[#5A5A40] transition-colors"
                    onClick={() => requestSort('category')}
                  >
                    <div className="flex items-center gap-2">
                       <span>{t('inventory.table.category')}</span>
                       {sortConfig?.key === 'category' && <span className="text-[8px]">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>}
                    </div>
                  </th>
                  <th 
                    className="px-4 sm:px-6 py-4 sm:py-5 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299] cursor-pointer hover:text-[#5A5A40] transition-colors"
                    onClick={() => requestSort('stock')}
                  >
                    <div className="flex items-center gap-2">
                      <span>{t('inventory.table.stock')}</span>
                      {sortConfig?.key === 'stock' && <span className="text-[8px]">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>}
                    </div>
                  </th>
                  <th 
                    className="hidden md:table-cell px-6 py-5 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] cursor-pointer hover:text-[#5A5A40] transition-colors"
                    onClick={() => requestSort('sellPrice')}
                  >
                    <div className="flex items-center gap-2">
                      <span>{t('inventory.table.price')}</span>
                      {sortConfig?.key === 'sellPrice' && <span className="text-[8px]">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>}
                    </div>
                  </th>
                  <th className="px-4 sm:px-8 py-4 sm:py-5 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299] text-right"><span>{t('common.actions')}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F5F0]">
                {paginatedProducts.map((p, index) => {
                  const adjustment = recentAdjustments[p.id];
                  const isUp = adjustment && adjustment.type === 'up';
                  const isDown = adjustment && adjustment.type === 'down';

                  return (
                    <tr
                      key={p.id}
                      className={cn(
                        "group hover:bg-[#FDFDFB] transition-all duration-500",
                        isUp && "bg-emerald-500/15 hover:bg-emerald-500/20 shadow-inner",
                        isDown && "bg-red-500/15 hover:bg-red-500/20 shadow-inner"
                      )}
                    >
                      <td className="hidden lg:table-cell px-8 py-5">
                        <span className="text-[10px] font-mono font-bold text-[#8E9299]">
                          {index + 1 + (currentPage - 1) * itemsPerPage}
                        </span>
                      </td>
                      <td className="hidden sm:table-cell px-4 py-5">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-[#F5F5F0] overflow-hidden flex items-center justify-center border border-[#E6E6E6]">
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <Package className="w-5 h-5 sm:w-6 sm:h-6 text-[#8E9299]/30" />
                          )}
                        </div>
                      </td>
                      <td className="px-4 sm:px-6 py-3 sm:py-5">
                        <div className="flex items-center gap-3 sm:gap-4">
                          <div className={cn(
                            "w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center font-sans text-xs sm:text-sm font-bold transition-all shrink-0",
                            "bg-[#F5F5F0] text-[#5A5A40] group-hover:bg-[#5A5A40] group-hover:text-white"
                          )}>
                            {(p.name?.[0] || 'P').toUpperCase()}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-xs sm:text-sm font-bold text-[#1A1A19] group-hover:text-[#5A5A40] transition-colors truncate pr-4"><span>{p.name}</span></span>
                            {p.barcode && <span className="text-[7px] sm:text-[8px] font-mono text-[#8E9299] tracking-tighter truncate"><span>{p.barcode}</span></span>}
                          </div>
                        </div>
                      </td>
                      <td className="hidden lg:table-cell px-6 py-5">
                        <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299] bg-[#F5F5F0] px-2 py-1 rounded-lg">
                          <span>{p.category || t('inventory.unclassified')}</span>
                        </span>
                      </td>
                      <td className="px-4 sm:px-6 py-4 sm:py-5">
                        <div className="flex items-center gap-2 sm:gap-3">
                          <div className={cn(
                            "inline-flex items-center px-2 sm:px-2.5 py-1 rounded-lg text-[8px] sm:text-[9px] font-black uppercase tracking-widest whitespace-nowrap",
                            p.stock <= 0 ? "bg-red-50 text-red-600" : 
                            p.stock <= (p.minStock || 5) ? "bg-amber-50 text-amber-600 animate-pulse" : 
                            "bg-emerald-50 text-emerald-600"
                          )}>
                            <span>{p.stock}</span> <span className="hidden xs:inline ml-1"><span>{t('pos.units')}</span></span>
                          </div>
                          {canEdit && (
                            <div className="hidden sm:flex opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                              <button 
                                onClick={() => updateStock(p.id, -1)}
                                className="p-1 hover:bg-red-50 text-red-400 rounded-lg"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <button 
                                onClick={() => updateStock(p.id, 1)}
                                className="p-1 hover:bg-emerald-50 text-emerald-400 rounded-lg"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="hidden md:table-cell px-6 py-5">
                        <span className="text-[12px] sm:text-sm font-mono font-bold text-[#1A1A19]">
                          {formatCurrency(p.sellPrice, currentOrg?.currency)}
                        </span>
                      </td>
                      <td className="px-4 sm:px-8 py-4 sm:py-5 text-right">
                        <div className="flex gap-1 justify-end">
                          {canEdit && (
                            <button 
                              onClick={() => handleOpenModal(p)} 
                              className="p-1.5 sm:p-2.5 hover:bg-[#F5F5F0] rounded-lg sm:rounded-xl text-[#8E9299] hover:text-[#5A5A40] transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button 
                              onClick={() => setProductToDelete(p.id)} 
                              className="p-1.5 sm:p-2.5 hover:bg-red-50 rounded-lg sm:rounded-xl text-red-400 hover:text-red-600 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          
          {filteredProducts.length === 0 && (
            <div className="py-20 text-center text-[#8E9299]">
              <div className="w-16 h-16 bg-[#F5F5F0] rounded-full flex items-center justify-center mx-auto mb-4">
                <Search className="w-8 h-8 opacity-20" />
              </div>
              <p className="text-sm font-bold text-[#1A1A19]">{t('inventory.no_products')}</p>
              <p className="text-[10px] uppercase tracking-widest mt-1">{t('inventory.try_another')}</p>
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <div className="p-6 border-t border-[#E6E6E6] flex items-center justify-between bg-[#F5F5F0]/20">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">
              {t('common.page')} {currentPage} / {totalPages}
            </div>
            <div className="flex gap-2">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => prev - 1)}
                className="px-4 py-2 rounded-xl border border-[#E6E6E6] text-[10px] font-bold uppercase tracking-widest bg-white disabled:opacity-50 transition-all hover:bg-[#F5F5F0]"
              >
                {t('common.previous')}
              </button>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => prev + 1)}
                className="px-4 py-2 rounded-xl border border-[#E6E6E6] text-[10px] font-bold uppercase tracking-widest bg-white disabled:opacity-50 transition-all hover:bg-[#F5F5F0]"
              >
                {t('common.next')}
              </button>
            </div>
          </div>
        )}
        </div>

        {/* Beautiful Connected Timeline Side-Panel */}
        <div className="xl:col-span-4 bg-white rounded-[2rem] border border-[#E6E6E6] p-6 sm:p-8 shadow-sm flex flex-col h-[700px]">
          <div className="border-b border-[#F5F5F0] pb-4 mb-5 flex justify-between items-start">
            <div>
              <span className="text-[10px] bg-[#5A5A40]/10 text-[#5A5A40] px-3 py-1 rounded-full font-black uppercase tracking-widest leading-none">
                {t('inventory.timeline.direct_traceability')}
              </span>
              <h3 className="text-xl font-sans font-bold text-[#1A1A19] mt-2">
                {t('inventory.timeline.title')}
              </h3>
              <p className="text-[#8E9299] text-[11px] mt-1 leading-normal">
                {t('inventory.timeline.subtitle')}
              </p>
            </div>
            <button 
              onClick={() => {
                if (confirm(t('inventory.timeline.reset_confirm'))) {
                  setLogs([]);
                  if (currentOrg) {
                    localStorage.setItem(`caisse_pro_inv_logs_${currentOrg.id}`, JSON.stringify([]));
                  }
                  toast.success(t('inventory.timeline.reset_success'));
                }
              }}
              className="p-2 hover:bg-red-50 hover:text-red-600 rounded-xl text-[#8E9299] transition-colors shrink-0"
              title={t('inventory.timeline.reset_tooltip')}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Filter Buttons for the Timeline logs */}
          <div className="flex flex-wrap gap-1.5 mb-5 shrink-0">
            {[
              { key: 'all', label: t('inventory.timeline.filters.all') },
              { key: 'creation', label: t('inventory.timeline.filters.creation') },
              { key: 'stock_change', label: t('inventory.timeline.filters.stock_change') },
              { key: 'alert', label: t('inventory.timeline.filters.alert') },
              { key: 'sale', label: t('inventory.timeline.filters.sale') },
              { key: 'credit', label: t('inventory.timeline.filters.credit') }
            ].map(tabMap => (
              <button
                key={tabMap.key}
                onClick={() => setFilterLogType(tabMap.key as any)}
                className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                  filterLogType === tabMap.key 
                    ? 'bg-[#5A5A40] text-white font-black shadow-sm' 
                    : 'bg-[#F5F5F0] text-[#8E9299] hover:text-[#1A1A19] hover:bg-[#E6E6E6]'
                }`}
              >
                {tabMap.label}
              </button>
            ))}
          </div>

          {/* Vertical connections line representation */}
          <div className="flex-1 overflow-y-auto pr-1 -mr-2 scrollbar-thin scrollbar-thumb-stone-200 scrollbar-track-transparent">
            <div className="relative pl-6 py-2">
              
              {/* Timeline Line conductor */}
              {filteredLogs.length > 0 && (
                <div className="absolute left-[36px] top-4 bottom-4 w-[2px] bg-[#E6E6E6]/60" />
              )}

              <motion.div 
                className="space-y-8 relative"
                variants={{
                  hidden: { opacity: 0 },
                  show: {
                    opacity: 1,
                    transition: {
                      staggerChildren: 0.05
                    }
                  }
                }}
                initial="hidden"
                animate="show"
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {filteredLogs.length === 0 ? (
                    <motion.div 
                      key="empty-state"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      className="flex flex-col items-center justify-center text-center py-12 px-4 border border-dashed border-[#E6E6E6] rounded-2xl bg-[#FDFDFB]"
                    >
                      <div className="w-12 h-12 rounded-full bg-[#5A5A40]/5 flex items-center justify-center text-[#5A5A40]/45 mb-4">
                        <Clock className="w-6 h-6 stroke-[1.5]" />
                      </div>
                      <h5 className="font-sans font-bold text-[#1A1A19] text-sm">
                        {t('inventory.timeline.no_actions')}
                      </h5>
                      <p className="text-[#8E9299] text-xs leading-relaxed mt-2 max-w-[240px]">
                        {t('inventory.timeline.no_actions_desc')}
                      </p>
                    </motion.div>
                  ) : (
                    filteredLogs.map((log) => {
                      const getTranslatedTitle = (title: string) => {
                        if (title === 'Vente à crédit enregistrée') return t('inventory.timeline.titles.sale_credit');
                        if (title === 'Vente enregistrée') return t('inventory.timeline.titles.sale_normal');
                        if (title === 'Crédit entièrement remboursé') return t('inventory.timeline.titles.credit_paid');
                        if (title === 'Crédit client en cours') return t('inventory.timeline.titles.credit_pending');
                        if (title === 'Produit mis à jour (Hors-ligne)') return t('inventory.timeline.titles.product_updated_offline');
                        if (title === 'Produit mis à jour') return t('inventory.timeline.titles.product_updated');
                        if (title === 'Nouveau produit créé (Hors-ligne)') return t('inventory.timeline.titles.product_created_offline');
                        if (title === 'Nouveau produit créé') return t('inventory.timeline.titles.product_created');
                        if (title === 'Stock réapprovisionné') return t('inventory.timeline.titles.stock_replenished');
                        if (title === 'Stock diminué') return t('inventory.timeline.titles.stock_decreased');
                        if (title === 'Alerte : Stock minimal atteint') return t('inventory.timeline.titles.stock_min_alert');
                        if (title === 'Produit archivé (Hors-ligne)') return t('inventory.timeline.titles.product_archived_offline');
                        if (title === 'Produit archivé') return t('inventory.timeline.titles.product_archived');
                        return title;
                      };

                      const getTranslatedBadgeStatus = (status?: string) => {
                        if (!status) return '';
                        if (status === 'Appliqué') return t('inventory.timeline.statuses.applied');
                        if (status === 'Réussi') return t('inventory.timeline.statuses.success');
                        if (status === 'Seuil critique') return t('inventory.timeline.statuses.critical');
                        if (status === 'Payé') return t('inventory.timeline.statuses.paid');
                        if (status === 'Soldé') return t('inventory.timeline.statuses.settled');
                        if (status === 'Non payé') return t('inventory.timeline.statuses.unpaid');
                        if (status === 'À Crédit') return t('inventory.timeline.statuses.credit');
                        if (status === 'Alerte') return t('inventory.timeline.statuses.alert');
                        if (status === 'Suivi') return t('inventory.timeline.statuses.tracked');
                        return status;
                      };

                      const getTranslatedModeLabel = (label?: string) => {
                        if (!label) return '';
                        if (label === 'MODIFICATION HORS-LIGNE') return t('inventory.timeline.modes.offline_edit');
                        if (label === 'CRÉATION HORS-LIGNE') return t('inventory.timeline.modes.offline_create');
                        if (label === 'MODIFICATION') return t('inventory.timeline.modes.edit');
                        if (label === 'CRÉATION') return t('inventory.timeline.modes.create');
                        if (label === 'RÉAPPROVISIONNEMENT HORS-LIGNE') return t('inventory.timeline.modes.offline_replenishment');
                        if (label === 'PRÉLÈVEMENT HORS-LIGNE') return t('inventory.timeline.modes.offline_withdrawal');
                        if (label === 'RÉAPPROVISIONNEMENT') return t('inventory.timeline.modes.replenishment');
                        if (label === 'PRÉLÈVEMENT') return t('inventory.timeline.modes.withdrawal');
                        if (label === 'SURVEILLANCE') return t('inventory.timeline.modes.monitoring');
                        if (label === 'SUPPRESSION HORS-LIGNE') return t('inventory.timeline.modes.offline_delete');
                        if (label === 'ARCHIVAGE') return t('inventory.timeline.modes.archiving');
                        if (label.startsWith('VENTE : ')) return `${t('inventory.timeline.modes.sale')} : ${label.replace('VENTE : ', '')}`;
                        if (label.startsWith('CRÉDIT : ')) return `${t('inventory.timeline.modes.credit')} : ${label.replace('CRÉDIT : ', '')}`;
                        return label;
                      };

                      const getTranslatedItemName = (name?: string) => {
                        if (!name) return '';
                        if (name === 'Client de passage') return t('inventory.timeline.walk_in_customer');
                        if (name.startsWith('Client: ')) return `${t('inventory.timeline.client')}: ${name.replace('Client: ', '')}`;
                        return name;
                      };

                      const getTranslatedAmountString = (str?: string) => {
                        if (!str) return '';
                        let res = str;
                        if (res.startsWith('Dépense : ')) res = res.replace('Dépense : ', `${t('inventory.timeline.labels.expense')} : `);
                        if (res.startsWith('Reste : ')) res = res.replace('Reste : ', `${t('inventory.timeline.labels.remaining')} : `);
                        if (res.includes('unités initiales')) res = res.replace('unités initiales', t('inventory.timeline.labels.initial_units'));
                        if (res.includes('Nouveau :')) res = res.replace('Nouveau :', `${t('inventory.timeline.labels.new_stock')} :`);
                        if (res.includes('unités restantes')) res = res.replace('unités restantes', t('inventory.timeline.labels.units_remaining'));
                        if (res.includes('unités') && !res.includes('unités initiales') && !res.includes('unités restantes')) {
                          res = res.replace('unités', t('inventory.timeline.labels.units'));
                        }
                        if (res.startsWith('Prix: ')) res = res.replace('Prix: ', `${t('inventory.timeline.labels.price_prefix')}: `);
                        return res;
                      };

                      const getTranslatedUserEmail = (email: string) => {
                        if (email === 'Caisse Pro') return t('inventory.timeline.cashier_default');
                        if (email === 'Gestionnaire Caisse') return t('inventory.timeline.manager_default');
                        return email;
                      };

                      const formattedTimestamp = (() => {
                        const lang = i18n.language === 'en' ? 'en-US' : 'fr-FR';
                        const dateStr = log.timestamp.toLocaleDateString(lang, {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric'
                        });
                        const hours = String(log.timestamp.getHours()).padStart(2, '0');
                        const minutes = String(log.timestamp.getMinutes()).padStart(2, '0');
                        return `${t('inventory.timeline.on_date')} ${dateStr} ${t('inventory.timeline.at_time')} ${hours}:${minutes}`;
                      })();

                      return (
                      <motion.div 
                        key={log.id} 
                        variants={{
                          hidden: { opacity: 0, y: 15, scale: 0.96 },
                          show: { 
                            opacity: 1, 
                            y: 0, 
                            scale: 1,
                            transition: {
                              type: 'spring',
                              stiffness: 140,
                              damping: 15,
                              mass: 0.8
                            }
                          },
                          exit: { 
                            opacity: 0, 
                            y: -15, 
                            scale: 0.96,
                            transition: { duration: 0.15 } 
                          }
                        }}
                        layout="position"
                        className="relative flex items-start gap-4 hover:bg-[#FDFDFB]/80 p-2 -m-2 rounded-xl transition-colors"
                      >
                        {/* Circle Anchor styling with nested matching colors */}
                        <div className="relative z-10 shrink-0 w-6 h-6 flex items-center justify-center mt-1">
                          {log.type === 'creation' && (
                            <div className="w-6 h-6 rounded-full bg-white border-2 border-emerald-500 flex items-center justify-center text-emerald-500 shadow-sm">
                              <Plus className="w-3.5 h-3.5 stroke-[3]" />
                            </div>
                          )}
                          {log.type === 'edit' && (
                            <div className="w-6 h-6 rounded-full bg-white border-2 border-indigo-500 flex items-center justify-center text-indigo-500 shadow-sm">
                              <Edit2 className="w-2.5 h-2.5 stroke-[2.5]" />
                            </div>
                          )}
                          {log.type === 'stock_change' && (
                            <div className="w-6 h-6 rounded-full bg-white border-2 border-[#5A5A40] flex items-center justify-center text-[#5A5A40] shadow-sm">
                              <Package className="w-2.5 h-2.5 stroke-[2.5]" />
                            </div>
                          )}
                          {log.type === 'delete' && (
                            <div className="w-6 h-6 rounded-full bg-white border-2 border-red-500 flex items-center justify-center text-red-500 shadow-sm">
                              <Trash2 className="w-2.5 h-2.5 stroke-[2.5]" />
                            </div>
                          )}
                          {log.type === 'alert' && (
                            <div className="w-6 h-6 rounded-full bg-white border-2 border-amber-500 flex items-center justify-center text-amber-500 shadow-sm">
                              <AlertTriangle className="w-3 h-3 stroke-[2.5]" />
                            </div>
                          )}
                          {log.type === 'sale' && (
                            <div className="w-6 h-6 rounded-full bg-white border-2 border-blue-500 flex items-center justify-center text-blue-500 shadow-sm">
                              <ShoppingBag className="w-2.5 h-2.5 stroke-[2.5]" />
                            </div>
                          )}
                          {log.type === 'credit' && (
                            <div className="w-6 h-6 rounded-full bg-white border-2 border-purple-500 flex items-center justify-center text-purple-500 shadow-sm">
                              <HandCoins className="w-2.5 h-2.5 stroke-[2.5]" />
                            </div>
                          )}
                        </div>

                        {/* Timeline Content */}
                        <div className="flex-1 min-w-0">
                          <h4 className="text-sm font-sans font-bold text-[#1A1A19]">
                            {getTranslatedTitle(log.title)}
                          </h4>
                          
                          {log.details?.itemName && (
                            <p className="text-[#5A5A40] font-bold text-[13px] mt-0.5 truncate leading-relaxed">
                              {getTranslatedItemName(log.details.itemName)}
                            </p>
                          )}

                          {/* Info and timing elements */}
                          <div className="flex flex-col text-[10px] text-[#8E9299] mt-2 font-medium space-y-0.5">
                            <span className="flex items-center gap-1.5">
                              <Clock className="w-3 h-3 stroke-[2] shrink-0 text-[#8E9299]/70" />
                              <span>{formattedTimestamp}</span>
                            </span>
                            <span className="flex items-center gap-1.5">
                              <User className="w-3 h-3 stroke-[2] shrink-0 text-[#8E9299]/70" />
                              <span className="truncate">{t('inventory.timeline.by_user')} <strong className="text-stone-700 font-semibold">{getTranslatedUserEmail(log.userEmail)}</strong></span>
                            </span>
                          </div>

                          {/* Transaction slip badge details card */}
                          {log.details?.amountString && (
                            <div className="mt-3 bg-[#FDFDFB] border border-[#E6E6E6] rounded-xl p-3.5 max-w-full space-y-2 shadow-sm">
                              <div className="flex flex-col gap-1">
                                <span className="text-[9px] text-[#8E9299] font-mono font-black uppercase tracking-wider block">
                                  {getTranslatedModeLabel(log.details.modeLabel)}
                                </span>
                                <span className="text-[#1A1A19] font-mono font-black text-[11px] leading-relaxed block break-words">
                                  {getTranslatedAmountString(log.details.amountString)}
                                </span>
                              </div>
                              {log.details?.badgeStatus && (
                                <div className="flex justify-between items-center pt-2 border-t border-[#F5F5F0]">
                                  <span className="text-[9px] text-[#8E9299] uppercase font-bold tracking-tight">{t('inventory.timeline.status')}</span>
                                  <span className={cn(
                                    "inline-flex items-center px-1.5 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest leading-none shadow-sm",
                                    log.details.badgeStatus === 'Alerte' || log.details.badgeStatus === 'Seuil critique' || log.details.badgeStatus === 'Non payé'
                                      ? 'bg-amber-500 text-white animate-pulse'
                                      : log.details.badgeStatus === 'Appliqué' || log.details.badgeStatus === 'À Crédit'
                                      ? 'bg-indigo-500 text-white'
                                      : 'bg-emerald-500 text-white'
                                  )}>
                                    {getTranslatedBadgeStatus(log.details.badgeStatus)}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    );
                  })
                  )}
                </AnimatePresence>
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      <ProductModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        editingProduct={editingProduct}
        formData={formData}
        setFormData={setFormData}
        handleSubmit={handleSubmit}
        handleImageUpload={handleImageUpload}
        handleCategoryChange={handleCategoryChange}
        categories={categories}
        uploadingImage={uploadingImage}
        loading={loading}
        canEditPrices={canEditPrices}
        setIsScannerOpen={setIsScannerOpen}
        setScannerTarget={setScannerTarget}
        t={t}
      />

      <CategoryManager 
        isOpen={isCatModalOpen} 
        onClose={() => setIsCatModalOpen(false)} 
      />

      <BarcodeScanner 
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScan={handleBarcodeScan}
      />

      <DeleteConfirmationModal
        isOpen={!!productToDelete}
        onClose={() => setProductToDelete(null)}
        onConfirm={handleDelete}
        loading={loading}
        title={t('inventory.delete_product')}
        message={t('inventory.delete_confirm')}
      />
    </div>
  );
}

function ProductModal({ 
  isOpen, 
  onClose, 
  editingProduct, 
  formData, 
  setFormData, 
  handleSubmit, 
  handleImageUpload, 
  handleCategoryChange, 
  categories, 
  uploadingImage, 
  loading, 
  canEditPrices,
  setIsScannerOpen,
  setScannerTarget,
  t 
}: any) {
  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence mode="wait">
      {isOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-2 sm:p-4 bg-[#141414]/40 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="bg-white rounded-[24px] sm:rounded-[40px] w-full max-w-lg overflow-hidden shadow-2xl border border-[#E6E6E6] max-h-[95vh] flex flex-col z-[10001]"
          >
            <div className="bg-[#1A1A19] p-4 sm:p-6 flex justify-between items-center text-white shrink-0">
              <h3 className="text-lg sm:text-xl font-sans font-medium">
                <span>{editingProduct ? t('inventory.edit_product') : t('inventory.new_product')}</span>
              </h3>
              <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 sm:p-8 space-y-4 sm:space-y-6 overflow-y-auto custom-scrollbar">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.form.name')}</span></label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 text-sm"
                    placeholder={t('inventory.form.name_placeholder')}
                  />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.table.category')}</span></label>
                <select
                  value={formData.categoryId}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-medium text-sm"
                >
                  <option value="">{t('inventory.form.select_category')}</option>
                  {categories.map((cat: any) => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.form.buy_price')}</span></label>
                  <input
                    type="number"
                    required
                    disabled={!canEditPrices}
                    value={formData.buyPrice}
                    onChange={(e) => setFormData({ ...formData, buyPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono disabled:opacity-50 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.form.sell_price')}</span></label>
                  <input
                    type="number"
                    required
                    disabled={!canEditPrices}
                    value={formData.sellPrice}
                    onChange={(e) => setFormData({ ...formData, sellPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono disabled:opacity-50 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.form.initial_stock')}</span></label>
                  <input
                    type="number"
                    required
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.form.min_stock')}</span></label>
                  <input
                    type="number"
                    value={formData.minStock}
                    onChange={(e) => setFormData({ ...formData, minStock: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.form.image')}</span></label>
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl sm:rounded-2xl bg-[#F5F5F0] border-2 border-dashed border-[#E6E6E6] flex items-center justify-center overflow-hidden relative group shrink-0">
                    {formData.imageUrl ? (
                      <>
                        <img src={formData.imageUrl} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, imageUrl: '' })}
                          className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
                        >
                          <Trash2 className="w-4 h-4 sm:w-5 sm:h-5" />
                        </button>
                      </>
                    ) : (
                      <Package className="w-6 h-6 sm:w-8 sm:h-8 text-[#8E9299]/30" />
                    )}
                    {uploadingImage && (
                      <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
                        <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 animate-spin text-[#5A5A40]" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <label className="inline-flex items-center px-3 sm:px-4 py-2 border border-[#E6E6E6] rounded-lg sm:rounded-xl text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#5A5A40] cursor-pointer hover:bg-[#F5F5F0] transition-colors">
                      <span>{formData.imageUrl ? t('inventory.form.change_image') : t('inventory.form.select_image')}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                        className="hidden"
                      />
                    </label>
                    <p className="text-[8px] text-[#8E9299] mt-1.5 uppercase tracking-tight"><span>{t('inventory.form.supported_formats')}</span></p>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.form.barcode')}</span></label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={formData.barcode}
                    onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                    className="flex-1 px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono text-sm"
                    placeholder={t('inventory.form.barcode_placeholder')}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setScannerTarget('form');
                      setIsScannerOpen(true);
                    }}
                    className="p-2.5 sm:p-3 bg-[#F5F5F0] rounded-xl text-[#5A5A40] hover:bg-[#E6E6E6]"
                  >
                    <Scan className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="flex gap-3 sm:gap-4 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 px-4 py-3 rounded-xl sm:rounded-2xl border border-[#E6E6E6] font-bold uppercase tracking-widest text-[10px] sm:text-xs h-12 sm:h-14"
                >
                  <span>{t('common.cancel')}</span>
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-4 py-3 rounded-xl sm:rounded-2xl bg-[#5A5A40] text-white font-bold uppercase tracking-widest text-[10px] sm:text-xs flex items-center justify-center gap-2 transition-all hover:bg-[#4A4A30] h-12 sm:h-14"
                >
                  {loading ? <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin" /> : <><Save className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> <span>{t('common.save')}</span></>}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
