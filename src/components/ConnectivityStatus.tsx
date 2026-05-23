import React, { useState, useEffect } from 'react';
import { Wifi, WifiOff, CloudUpload, Cloud, RefreshCw } from 'lucide-react';
import { db, auth } from '../lib/firebase';
import { onSnapshot, doc } from 'firebase/firestore';
import { cn } from '../lib/utils';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { useSyncQueue } from '../hooks/useSyncQueue';

export default function ConnectivityStatus() {
  const { t } = useTranslation();
  const [isOnline, setIsOnline] = useState(window.navigator.onLine);
  const [hasPendingWrites, setHasPendingWrites] = useState(false);
  const { queue, syncAllPending, isSyncing: queueIsSyncing } = useSyncQueue();

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    let unsubscribe: (() => void) | null = null;

    if (auth.currentUser) {
      // Listen to the user's own profile to track sync status safely
      const userRef = doc(db, 'users', auth.currentUser.uid);
      unsubscribe = onSnapshot(userRef, { includeMetadataChanges: true }, (snapshot) => {
        setHasPendingWrites(snapshot.metadata.hasPendingWrites);
      }, (error) => {
        // Silently handle sync monitor errors
        console.debug("Connectivity monitor error:", error);
      });
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (unsubscribe) unsubscribe();
    };
  }, [isOnline]);

  return (
    <motion.div 
      initial={false}
      animate={{
        backgroundColor: isOnline ? 'rgba(240, 253, 244, 0.5)' : 'rgba(255, 251, 235, 1)',
        borderColor: isOnline ? 'rgba(187, 247, 208, 0.3)' : 'rgba(253, 230, 138, 1)'
      }}
      className={cn(
        "flex items-center gap-2.5 px-3 py-1.5 rounded-xl border shadow-sm transition-all duration-500",
      )}
    >
      {/* Network Status */}
      <div className="flex items-center gap-2">
        <div className="relative flex items-center justify-center">
          <div className={cn(
            "w-1.5 h-1.5 rounded-full relative z-10",
            isOnline ? "bg-emerald-500" : "bg-amber-500 animate-pulse"
          )} />
          {isOnline && (
            <motion.div 
              animate={{ scale: [1, 2], opacity: [0.5, 0] }}
              transition={{ repeat: Infinity, duration: 2 }}
              className="absolute w-1.5 h-1.5 bg-emerald-400 rounded-full"
            />
          )}
        </div>
        
        <span className={cn(
          "text-[9px] font-bold uppercase tracking-[0.1em] whitespace-nowrap",
          isOnline ? "text-emerald-700" : "text-amber-700"
        )}>
          {isOnline ? t('common.connectivity.online') : t('common.connectivity.offline')}
        </span>
      </div>

      <div className={cn(
        "w-px h-3 opacity-20",
        isOnline ? "bg-emerald-700" : "bg-amber-700"
      )} />

      {/* Sync Status */}
      <div className="flex items-center gap-2">
        {queue.length > 0 ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (isOnline) syncAllPending();
            }}
            disabled={queueIsSyncing || !isOnline}
            className={cn(
              "flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-[0.1em] whitespace-nowrap transition-all",
              isOnline 
                ? "bg-amber-100 text-amber-800 hover:bg-amber-200 active:scale-95 cursor-pointer" 
                : "bg-amber-50 text-amber-600 opacity-80"
            )}
            title={isOnline ? "Changements en attente. Cliquez pour synchroniser" : "Changements en attente de connexion"}
          >
            {queueIsSyncing ? (
              <RefreshCw className="w-2.5 h-2.5 animate-spin text-amber-700" />
            ) : (
              <CloudUpload className="w-2.5 h-2.5 text-amber-700 animate-bounce" />
            )}
            <span>{queue.length} EN ATTENTE</span>
          </button>
        ) : hasPendingWrites ? (
          <div className="flex items-center gap-1.5 text-blue-600">
            <RefreshCw className="w-3 h-3 animate-spin" />
            <span className="text-[9px] font-bold uppercase tracking-[0.1em] whitespace-nowrap">{t('common.connectivity.syncing')}</span>
          </div>
        ) : isOnline ? (
          <div className="flex items-center gap-1.5 text-emerald-600">
            <Cloud className="w-3 h-3" />
            <span className="text-[9px] font-bold uppercase tracking-[0.1em] whitespace-nowrap opacity-80">{t('common.connectivity.synced')}</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-amber-600">
            <CloudUpload className="w-3 h-3" />
            <span className="text-[9px] font-bold uppercase tracking-[0.1em] whitespace-nowrap">{t('common.connectivity.pending')}</span>
          </div>
        )}
      </div>
    </motion.div>
  );
}
