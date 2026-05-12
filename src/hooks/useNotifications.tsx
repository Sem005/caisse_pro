import { useState, useEffect, useCallback } from 'react';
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

export function useNotifications() {
  const { currentOrg } = useOrganization();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!currentOrg) return;

    const q = query(
      collection(db, 'organizations', currentOrg.id, 'notifications'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newNotifications = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as Notification[];

      setNotifications(newNotifications);
      setUnreadCount(newNotifications.filter(n => !n.read).length);

      // Trigger toasts for NEW unread notifications
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added' && !change.doc.data().read) {
          const data = change.doc.data();
          // Avoid toast for very old notifications on first load
          const createdAt = data.createdAt?.toDate?.() || new Date();
          const now = new Date();
          if (now.getTime() - createdAt.getTime() < 10000) { // last 10 seconds
            toast(data.title, {
              description: data.message,
              action: data.actionUrl ? {
                label: 'Voir',
                onClick: () => window.location.hash = data.actionUrl
              } : undefined,
            });
          }
        }
      });
    }, (error) => {
      console.error("Notifications error:", error);
    });

    return () => unsubscribe();
  }, [currentOrg]);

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

  return {
    notifications,
    unreadCount,
    sendNotification,
    markAsRead,
    deleteNotification
  };
}
