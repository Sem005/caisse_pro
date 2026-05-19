import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { ShieldAlert, Send, RefreshCw, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';

export default function VerificationBanner() {
  const { user, sendVerification, refreshUser } = useAuth();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // If user is not logged in or is already verified, don't show the banner
  if (!user || user.emailVerified || dismissed) return null;

  const handleSend = async () => {
    setLoading(true);
    try {
      await sendVerification();
      setSent(true);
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
    <AnimatePresence>
      <motion.div
        id="verification-banner"
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: 'auto', opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        className="bg-[#1A1A19] text-white overflow-hidden relative"
      >
        <div className="max-w-7xl mx-auto px-6 py-3 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center">
              <ShieldAlert className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-left">
              <p className="text-[10px] font-black uppercase tracking-widest text-white"><span>{t('login.verification.title')}</span></p>
              <p className="text-[9px] text-[#8E9299] font-bold uppercase tracking-tight mt-0.5">
                <span>{t('login.verification.subtitle', { email: user.email })}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!sent ? (
              <button
                onClick={handleSend}
                disabled={loading}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center gap-2 transition-all disabled:opacity-50"
              >
                {loading ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                <span>{t('login.verification.resend')}</span>
              </button>
            ) : (
              <span className="px-4 py-2 bg-emerald-500/10 text-emerald-500 rounded-xl text-[9px] font-black uppercase tracking-widest">
                <span>{t('login.verification.sent')}</span>
              </span>
            )}
            
            <button
              onClick={handleRefresh}
              disabled={loading}
              className="px-4 py-2 bg-[#5A5A40] hover:bg-[#4A4A30] rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center gap-2 transition-all shadow-lg active:scale-95"
            >
              <RefreshCw className={loading ? "w-3 h-3 animate-spin" : "w-3 h-3"} />
              <span>{t('login.verification.refresh')}</span>
            </button>

            <button 
              onClick={() => setDismissed(true)}
              className="p-2 hover:bg-white/5 rounded-xl text-[#8E9299] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="absolute bottom-0 left-0 h-[1px] w-full bg-gradient-to-r from-transparent via-amber-500/50 to-transparent" />
      </motion.div>
    </AnimatePresence>
  );
}
