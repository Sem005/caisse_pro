import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { ShieldAlert, Send, RefreshCw, X, KeyRound } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import VerificationCodeModal from './VerificationCodeModal';

export default function VerificationBanner() {
  const { user, sendVerification, refreshUser } = useAuth();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Close modal automatically if email becomes verified, or open on first mount
  useEffect(() => {
    if (user?.emailVerified) {
      setIsModalOpen(false);
    } else if (user && !user.emailVerified) {
      const modalOpenedKey = `verification_modal_opened_${user.uid}`;
      if (!sessionStorage.getItem(modalOpenedKey)) {
        setIsModalOpen(true);
        sessionStorage.setItem(modalOpenedKey, 'true');
      }
    }
  }, [user, user?.emailVerified]);

  if (!user || user.emailVerified) return null;

  const handleSend = async () => {
    setLoading(true);
    try {
      await sendVerification();
      setIsModalOpen(true);
    } catch (error) {
      console.error("Error sending verification:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setLoading(true);
    try {
      await refreshUser();
    } catch (error) {
      console.error("Error refreshing user:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!dismissed && (
        <AnimatePresence>
          <motion.div
            id="verification-banner"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-[#1A1A19] text-white overflow-hidden relative z-50 border-b border-amber-500/20 shadow-md"
          >
            <div className="max-w-7xl mx-auto px-6 py-3 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-4 h-4 text-amber-500" />
                </div>
                <div className="text-left">
                  <p className="text-[10px] font-black uppercase tracking-widest text-white">
                    <span>{t('login.verification.title', 'Vérification de compte requise')}</span>
                  </p>
                  <p className="text-[9px] text-[#8E9299] font-bold uppercase tracking-tight mt-0.5">
                    <span>{t('login.verification.subtitle', { email: user.email })}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap justify-end">
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="px-4 py-2 bg-amber-500 text-black hover:bg-amber-400 rounded-xl text-[10px] font-extrabold uppercase tracking-widest flex items-center gap-2 transition-all shadow-lg active:scale-95"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Saisir le code à 6 chiffres</span>
                </button>

                <button
                  onClick={handleSend}
                  disabled={loading}
                  className="px-3 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-all text-white/80 hover:text-white disabled:opacity-50"
                >
                  {loading ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                  <span>Renvoyer le code</span>
                </button>
                
                <button 
                  onClick={handleRefresh}
                  disabled={loading}
                  className="px-3 py-2 bg-[#5A5A40] hover:bg-[#4A4A30] rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-all shadow-lg active:scale-95 text-white"
                >
                  <RefreshCw className={loading ? "w-3 h-3 animate-spin" : "w-3 h-3"} />
                  <span>Actualiser</span>
                </button>

                <button 
                  onClick={() => setDismissed(true)}
                  className="p-2 hover:bg-white/5 rounded-xl text-[#8E9299] transition-colors"
                  title="Masquer la bannière"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="absolute bottom-0 left-0 h-[1px] w-full bg-gradient-to-r from-transparent via-amber-500/50 to-transparent" />
          </motion.div>
        </AnimatePresence>
      )}

      <VerificationCodeModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        userId={user.uid}
        email={user.email || ''}
        onSuccess={async () => {
          setIsModalOpen(false);
          await refreshUser();
        }}
      />
    </>
  );
}

