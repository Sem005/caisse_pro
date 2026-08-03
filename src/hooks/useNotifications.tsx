import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { 
  collection, 
  query, 
  onSnapshot, 
  orderBy, 
  limit, 
  where, 
  addDoc, 
  updateDoc, 
  doc, 
  serverTimestamp,
  deleteDoc
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from './useOrganization';
import { toast } from 'sonner';

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  read: boolean;
  orgId: string;
  createdAt: any;
  actionUrl?: string;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  sendNotification: (notif: Omit<Notification, 'id' | 'read' | 'createdAt' | 'orgId'>) => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { currentOrg } = useOrganization();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const toastedIds = useRef<Set<string>>(new Set());

  // Clear tracked toasted IDs when active organization changes
  useEffect(() => {
    toastedIds.current.clear();
  }, [currentOrg?.id]);

  useEffect(() => {
    if (!currentOrg?.id) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    const q = query(
      collection(db, 'organizations', currentOrg.id, 'notifications'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    let isFirstCallback = true;

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newNotifications = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as Notification[];

      setNotifications(newNotifications);
      setUnreadCount(newNotifications.filter(n => !n.read).length);

      // Trigger toasts for genuinely NEW unread notifications exactly once
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const docId = change.doc.id;
          
          // On the first snapshot callback, we register all existing notifications so we don't toast them.
          if (isFirstCallback) {
            toastedIds.current.add(docId);
            return;
          }

          if (!change.doc.data().read) {
            // Skip if we have already toasted this notification ID in this session
            if (toastedIds.current.has(docId)) {
              return;
            }

            const data = change.doc.data();
            // Avoid toast for very old notifications
            const createdAt = data.createdAt?.toDate?.() || new Date();
            const now = new Date();
            
            if (now.getTime() - createdAt.getTime() < 10000) { // last 10 seconds
              toastedIds.current.add(docId);
              toast(data.title, {
                description: data.message,
                action: data.actionUrl ? {
                  label: 'Voir',
                  onClick: () => window.location.hash = data.actionUrl
                } : undefined,
              });
            }
          }
        }
      });

      isFirstCallback = false;
    }, (error) => {
      console.warn("Notifications listener notice:", error?.message || error);
    });

    return () => unsubscribe();
  }, [currentOrg?.id]);

  const sendNotification = useCallback(async (notif: Omit<Notification, 'id' | 'read' | 'createdAt' | 'orgId'>) => {
    if (!currentOrg) return;
    try {
      await addDoc(collection(db, 'organizations', currentOrg.id, 'notifications'), {
        ...notif,
        read: false,
        orgId: currentOrg.id,
        createdAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'notifications');
    }
  }, [currentOrg]);

  const markAsRead = useCallback(async (id: string) => {
    if (!currentOrg) return;
    try {
      await updateDoc(doc(db, 'organizations', currentOrg.id, 'notifications', id), {
        read: true
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'notifications');
    }
  }, [currentOrg]);

  const deleteNotification = useCallback(async (id: string) => {
    if (!currentOrg) return;
    try {
      await deleteDoc(doc(db, 'organizations', currentOrg.id, 'notifications', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'notifications');
    }
  }, [currentOrg]);

  return (
    <NotificationContext.Provider value={{
      notifications,
      unreadCount,
      sendNotification,
      markAsRead,
      deleteNotification
    }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
}
