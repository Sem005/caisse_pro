import React, { useState, useEffect, useRef } from 'react';
import { Mail, CheckCircle2, AlertCircle, RefreshCw, X, ShieldCheck, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';

interface VerificationCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  email: string;
  onSuccess?: () => void;
}

export default function VerificationCodeModal({
  isOpen,
  onClose,
  userId,
  email,
  onSuccess,
}: VerificationCodeModalProps) {
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [cooldown, setCooldown] = useState(60);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Timer for 60-second cooldown on resend
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (cooldown > 0 && isOpen) {
      timer = setInterval(() => {
        setCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown, isOpen]);

  // Focus first input on open
  useEffect(() => {
    if (isOpen) {
      setDigits(['', '', '', '', '', '']);
      setError('');
      setSuccess('');
      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 150);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChange = (index: number, value: string) => {
    // Only accept numeric inputs
    const cleaned = value.replace(/[^0-9]/g, '');
    if (!cleaned && value !== '') return;

    const newDigits = [...digits];

    if (cleaned.length > 1) {
      // Handle pasted code e.g. "123456"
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
        body: JSON.stringify({ userId, code: fullCode }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Code invalide ou expiré.');
      }

      try {
        await setDoc(doc(db, 'users', userId), { emailVerified: true, isVerified: true }, { merge: true });
      } catch (dbErr) {
        console.warn('Could not update Firestore user verification:', dbErr);
      }

      setSuccess('Email vérifié avec succès !');
      setTimeout(() => {
        if (onSuccess) onSuccess();
        onClose();
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la vérification.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resendLoading) return;

    setResendLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/auth/send-verification-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, email }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Erreur lors de l\'envoi du code.');
      }

      if (data.devCode) {
        setSuccess(`[Mode Test] Votre code à 6 chiffres est : ${data.devCode}`);
      } else {
        setSuccess('Un nouveau code de 6 chiffres a été envoyé à votre e-mail.');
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
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="relative w-full max-w-md bg-white rounded-[40px] p-8 sm:p-10 shadow-2xl border border-[#E6E6E6] text-center overflow-hidden"
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-2 rounded-full bg-[#F5F5F0] text-[#8E9299] hover:text-[#1A1A19] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header icon */}
          <div className="w-16 h-16 mx-auto mb-6 rounded-3xl bg-[#5A5A40]/10 text-[#5A5A40] flex items-center justify-center border border-[#5A5A40]/20 shadow-inner">
            <ShieldCheck className="w-8 h-8" />
          </div>

          <h3 className="text-2xl font-sans font-bold text-[#1A1A19] mb-2">
            Vérification de l'Email
          </h3>

          <p className="text-xs text-[#8E9299] mb-6 leading-relaxed">
            Nous avons envoyé un code de sécurité à 6 chiffres à :<br />
            <strong className="text-[#1A1A19] font-mono text-xs">{email}</strong>
          </p>

          {/* Error alert */}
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

          {/* Success alert */}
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

          {/* OTP Input Form */}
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
                  <span>Valider le Code</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Resend OTP Section */}
          <div className="mt-6 pt-6 border-t border-[#E6E6E6] flex flex-col items-center gap-2">
            <p className="text-xs text-[#8E9299]">Vous n'avez pas reçu le code ?</p>
            <button
              onClick={handleResend}
              disabled={cooldown > 0 || resendLoading}
              className="text-xs font-bold text-[#5A5A40] hover:underline disabled:opacity-50 disabled:no-underline flex items-center gap-1.5 transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resendLoading ? 'animate-spin' : ''}`} />
              {cooldown > 0
                ? `Renvoyer le code (${cooldown}s)`
                : 'Renvoyer un nouveau code'}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
