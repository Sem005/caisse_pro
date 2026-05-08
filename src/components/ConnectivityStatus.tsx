import React, { useState, useEffect } from 'react';
import { Wifi, WifiOff, CloudUpload, CloudCheck, RefreshCw } from 'lucide-react';
import { db, auth } from '../lib/firebase';
import { onSnapshot, doc } from 'firebase/firestore';
import { cn } from '../lib/utils';

export default function ConnectivityStatus() {
  const [isOnline, setIsOnline] = useState(window.navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [hasPendingWrites, setHasPendingWrites] = useState(false);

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
        setIsSyncing(snapshot.metadata.fromCache && isOnline);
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
    <div className={cn(
      "flex items-center gap-3 px-3 py-1.5 rounded-full border transition-all duration-500 shadow-sm",
      isOnline 
        ? "bg-white border-[#E6E6E6]" 
        : "bg-amber-50 border-amber-200"
    )}>
      {/* Network Status */}
      <div className="flex items-center gap-2">
        <div className={cn(
          "w-2 h-2 rounded-full",
          isOnline ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" : "bg-amber-500 animate-pulse"
        )} />
        {isOnline ? (
          <div className="flex items-center gap-1.5 text-emerald-700">
            <Wifi className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-widest hidden md:inline">Connecté</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-amber-700">
            <WifiOff className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-widest hidden md:inline">Mode Hors-ligne</span>
          </div>
        )}
      </div>

      <div className="w-px h-3 bg-[#E6E6E6]" />

      {/* Sync Status */}
      <div className="flex items-center gap-2">
        {hasPendingWrites ? (
          <div className="flex items-center gap-1.5 text-blue-600">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span className="text-[10px] font-bold uppercase tracking-widest hidden md:inline">Envoi en cours...</span>
          </div>
        ) : isOnline ? (
          <div className="flex items-center gap-1.5 text-[#8E9299]">
            <CloudCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span className="text-[10px] font-bold uppercase tracking-widest hidden lg:inline">Données à jour</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-amber-600">
            <CloudUpload className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-widest hidden md:inline">Sync en attente</span>
          </div>
        )}
      </div>
    </div>
  );
}
