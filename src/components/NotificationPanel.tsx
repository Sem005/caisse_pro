import React from 'react';
import { Bell, Trash2, Check, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { Notification } from '../hooks/useNotifications';
import DeleteConfirmationModal from './DeleteConfirmationModal';

import { useTranslation } from 'react-i18next';

interface NotificationPanelProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: Notification[];
  unreadCount: number;
  markAsRead: (id: string) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  className?: string;
}

export default function NotificationPanel({
  isOpen,
  onClose,
  notifications,
  unreadCount,
  markAsRead,
  deleteNotification,
  className
}: NotificationPanelProps) {
  const { t } = useTranslation();
  const [notifToDelete, setNotifToDelete] = React.useState<string | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const handleDelete = async () => {
    if (!notifToDelete) return;
    setIsDeleting(true);
    try {
      await deleteNotification(notifToDelete);
      setNotifToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[100] bg-black/10 backdrop-blur-[2px]"
          />
          <motion.div 
            initial={{ opacity: 0, x: 20, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 20, scale: 0.95 }}
            className={cn(
              "fixed right-4 top-4 bottom-4 w-full max-w-sm bg-white rounded-[2.5rem] border border-[#E6E6E6] shadow-2xl z-[101] overflow-hidden flex flex-col",
              className
            )}
          >
            <div className="p-8 border-b border-[#F5F5F0] bg-[#FDFDFB] flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-xs font-black uppercase tracking-[0.2em] text-[#1A1A19]">{t('notifications.title')}</h3>
                <p className="text-[10px] font-bold text-[#8E9299] mt-1 uppercase tracking-widest">{t('notifications.unread_count', { count: unreadCount })}</p>
              </div>
              <button 
                onClick={onClose}
                className="p-2 bg-[#F5F5F0] rounded-full hover:bg-[#E6E6E6] transition-colors"
              >
                <X className="w-5 h-5 text-[#8E9299]" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar py-2">
              {notifications.length > 0 ? (
                notifications.map((notif) => (
                  <div 
                    key={notif.id} 
                    className={cn(
                      "p-6 border-b border-[#F5F5F0] last:border-0 hover:bg-[#FBFBF9] group relative transition-all",
                      !notif.read && "bg-blue-50/20"
                    )}
                  >
                    <div className="flex gap-4">
                      <div className={cn(
                        "w-10 h-10 rounded-[1.25rem] flex items-center justify-center shrink-0 border shadow-sm",
                        notif.type === 'success' ? "bg-emerald-50 border-emerald-100 text-emerald-600" :
                        notif.type === 'warning' ? "bg-amber-50 border-amber-100 text-amber-600" :
                        notif.type === 'error' ? "bg-red-50 border-red-100 text-red-600" :
                        "bg-blue-50 border-blue-100 text-blue-600"
                      )}>
                        <Bell className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-bold text-[#1A1A19] leading-snug">{notif.title}</p>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-all translate-y-[-4px]">
                            {!notif.read && (
                              <button 
                                onClick={(e) => { e.stopPropagation(); markAsRead(notif.id); }} 
                                className="p-1.5 bg-white hover:bg-blue-50 rounded-lg text-blue-600 shadow-sm border border-[#E6E6E6]"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button 
                              onClick={(e) => { e.stopPropagation(); setNotifToDelete(notif.id); }} 
                              className="p-1.5 bg-white hover:bg-red-50 rounded-lg text-red-600 shadow-sm border border-[#E6E6E6]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-[#8E9299] mt-1.5 leading-relaxed">{notif.message}</p>
                        <p className="text-[9px] font-bold text-[#B0B2B5] mt-3 uppercase tracking-widest">
                          {new Date(notif.createdAt?.toDate?.() || Date.now()).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-12 text-center opacity-40">
                  <div className="w-16 h-16 bg-[#F5F5F0] rounded-full flex items-center justify-center mb-4">
                    <Bell className="w-8 h-8 text-[#8E9299]" />
                  </div>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">{t('dashboard.no_recent_activity')}</p>
                </div>
              )}
            </div>
          </motion.div>

          <DeleteConfirmationModal
            isOpen={!!notifToDelete}
            onClose={() => setNotifToDelete(null)}
            onConfirm={handleDelete}
            loading={isDeleting}
            title={t('modals.delete.title_notif')}
            message={t('modals.delete.message_generic')}
          />
        </>
      )}
    </AnimatePresence>
  );
}
