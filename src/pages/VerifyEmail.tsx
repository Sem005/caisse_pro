import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../hooks/useAuth';
import { ShieldCheck, CheckCircle2, AlertCircle, RefreshCw, LogOut, ArrowRight, Mail } from 'lucide-react';
import { motion } from 'motion/react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import Logo from '../components/Logo';

export default function VerifyEmail() {
  const { user, logout, refreshUser } = useAuth();
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [cooldown, setCooldown] = useState(60);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const hasSentInitialRef = useRef(false);

  // Send initial verification code on mount if needed
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (cooldown > 0) {
      timer = setInterval(() => {
        setCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    // Focus first digit box
    setTimeout(() => {
      inputRefs.current[0]?.focus();
    }, 200);

    // Auto-trigger verification email code on mount if not already triggered
    if (user && !hasSentInitialRef.current) {
      hasSentInitialRef.current = true;
      handleResend();
    }
  }, [user]);

  const handleChange = (index: number, value: string) => {
    const cleaned = value.replace(/[^0-9]/g, '');
    if (!cleaned && value !== '') return;

    const newDigits = [...digits];

    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, 6).split('');
      for (let i = 0; i < 6; i++) {
        newDigits[i] = pasted[i] || '';
      }
      setDigits(newDigits);
      inputRefs.current[Math.min(pasted.length, 5)]?.focus();
    } else {
      newDigits[index] = cleaned;
      setDigits(newDigits);

      if (cleaned && index < 5) {
        inputRefs.current[index + 1]?.focus();
      }
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) return;

    const fullCode = digits.join('');
    if (fullCode.length !== 6) {
      setError('Veuillez saisir le code complet à 6 chiffres.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.uid, code: fullCode }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Code invalide ou expiré.');
      }

      try {
        await setDoc(doc(db, 'users', user.uid), { emailVerified: true, isVerified: true }, { merge: true });
      } catch (dbErr) {
        console.warn('Could not update Firestore user verification:', dbErr);
      }

      setSuccess('Email vérifié avec succès ! Redirection...');
      
      // Refresh user auth state
      setTimeout(async () => {
        if (refreshUser) {
          await refreshUser();
        } else {
          window.location.reload();
        }
      }, 1000);
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la vérification.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!user || cooldown > 0 || resendLoading) return;

    setResendLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/auth/send-verification-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.uid, email: user.email }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Erreur lors de l\'envoi du code.');
      }

      if (data.devCode) {
        setSuccess(`[Mode Test] Votre code de vérification est : ${data.devCode}`);
      } else {
        setSuccess('Un nouveau code de 6 chiffres a été envoyé à votre adresse e-mail.');
      }
      setCooldown(60);
      setDigits(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } catch (err: any) {
      setError(err.message || 'Impossible d\'envoyer le code pour le moment.');
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F0] flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-[#5A5A40]/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white rounded-[48px] p-8 md:p-12 shadow-2xl border border-[#E6E6E6] relative z-10 text-center"
      >
        <div className="flex flex-col items-center text-center mb-8">
          <Logo className="scale-125 mb-6" />
          <div className="w-16 h-16 rounded-3xl bg-[#5A5A40]/10 text-[#5A5A40] flex items-center justify-center border border-[#5A5A40]/20 shadow-inner mb-4">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-[#1A1A19]">Vérification de votre compte</h2>
          <p className="text-xs text-[#8E9299] mt-2 leading-relaxed">
            Pour accéder à CaissePro et créer votre boutique, vous devez obligatoirement vérifier votre adresse e-mail :
            <br />
            <strong className="text-[#1A1A19] font-mono text-xs">{user?.email}</strong>
          </p>
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 p-3.5 rounded-2xl bg-red-50 border border-red-100 text-red-700 text-xs font-medium flex items-center gap-2 text-left"
          >
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}

        {success && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs font-medium flex items-center gap-2 text-left"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{success}</span>
          </motion.div>
        )}

        <form onSubmit={handleVerify} className="space-y-6">
          <div className="flex items-center justify-center gap-2 sm:gap-3">
            {digits.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => { inputRefs.current[idx] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={digit}
                onChange={(e) => handleChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                className="w-11 h-14 sm:w-12 sm:h-16 text-center text-xl font-bold font-mono bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40] focus:bg-white rounded-2xl outline-none transition-all shadow-inner text-[#1A1A19]"
              />
            ))}
          </div>

          <button
            type="submit"
            disabled={loading || digits.join('').length !== 6}
            className="w-full py-4 bg-[#5A5A40] text-white rounded-2xl font-bold uppercase tracking-widest text-xs hover:bg-[#4A4A33] transition-all shadow-lg shadow-[#5A5A40]/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <span>Valider le code</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-[#E6E6E6] flex flex-col items-center gap-4">
          <div className="flex flex-col items-center gap-1">
            <p className="text-xs text-[#8E9299]">Vous n'avez pas reçu le code ?</p>
            <button
              type="button"
              onClick={handleResend}
              disabled={cooldown > 0 || resendLoading}
              className="text-xs font-bold text-[#5A5A40] hover:underline disabled:opacity-50 disabled:no-underline flex items-center gap-1.5 transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resendLoading ? 'animate-spin' : ''}`} />
              {cooldown > 0
                ? `Renvoyer un nouveau code (${cooldown}s)`
                : 'Renvoyer un nouveau code'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => logout()}
            className="text-xs font-bold text-red-600 hover:text-red-700 hover:underline flex items-center gap-1.5 transition-all mt-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Se déconnecter / Changer d'e-mail</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
