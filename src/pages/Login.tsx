import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { LogIn, ShoppingCart, ShieldCheck, Globe, Eye, EyeOff, UserPlus, Key, Building2 } from 'lucide-react';
import { motion } from 'motion/react';
import { auth } from '../lib/firebase';
import Logo from '../components/Logo';
import { useTranslation } from 'react-i18next';

export default function Login() {
  const { signIn, signInEmail, signUpEmail, sendVerification, resetPassword } = useAuth();
  const { t } = useTranslation();
  const [isRegister, setIsRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleResetPassword = async () => {
    if (!email) {
      setError(t('login.alerts.email_required_reset'));
      return;
    }
    setResetLoading(true);
    setError('');
    setSuccess('');
    try {
      await resetPassword(email);
      setSuccess(t('login.alerts.reset_link_sent', { email }));
    } catch (err: any) {
      setError(t('login.alerts.reset_error', { message: err.message || t('login.alerts.email_send_fail') }));
    } finally {
      setResetLoading(false);
    }
  };

  const handleResend = async () => {
    setResendLoading(true);
    try {
      await sendVerification();
      setSuccess(t('login.alerts.resend_success'));
    } catch (err: any) {
      setError(t('login.alerts.resend_error', { message: err.message || t('login.alerts.connectivity_issue') }));
    } finally {
      setResendLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      if (isRegister) {
        if (password.length < 6) throw new Error(t('login.alerts.password_too_short'));
        const createdUser = await signUpEmail(email, password, name);

        const cleanCode = joinCode.trim().toUpperCase().replace(/\s+/g, '');
        if (cleanCode && createdUser) {
          try {
            const res = await fetch('/api/store/join-with-code', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                joinCode: cleanCode,
                uid: createdUser.uid,
                email: email.trim().toLowerCase(),
                name: name.trim()
              })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
              console.warn("Join with store code failed:", data.error);
              setError("Compte créé mais le rattachement à la boutique a échoué : " + (data.error || "Code boutique invalide."));
            } else {
              setSuccess("Compte créé et rattaché à la boutique avec succès !");
            }
          } catch (joinErr: any) {
            console.error("Join code exception:", joinErr);
          }
        }
      } else {
        await signInEmail(email, password);
      }
    } catch (err: any) {
      console.error("Login form error:", err);
      if (err.code === 'auth/operation-not-allowed') {
        setError(t('login.alerts.email_not_enabled'));
      } else if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError(t('login.alerts.invalid_credentials'));
      } else if (err.code === 'auth/email-already-in-use') {
        setError(t('login.alerts.email_in_use'));
      } else {
        setError(err.message || t('login.alerts.generic_error'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError('');
    try {
      await signIn();
    } catch (err: any) {
      console.error("Google login error:", err);
      if (err.code === 'auth/unauthorized-domain') {
        setError(t('login.alerts.unauthorized_domain'));
      } else if (err.code === 'auth/popup-blocked') {
        setError(t('login.alerts.popup_blocked'));
      } else if (err.code === 'auth/popup-closed-by-user') {
        setError(t('login.alerts.popup_closed'));
      } else if (err.code === 'auth/cancelled-popup-request') {
        // Silently ignore
      } else {
        setError(err.message || t('login.alerts.google_error'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F0] flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-[#5A5A40]/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-white rounded-[48px] p-8 md:p-12 shadow-2xl border border-[#E6E6E6] relative z-10"
      >
        <div className="flex flex-col items-center text-center mb-6">
          <Logo className="scale-125 mb-4" />
          <p className="text-[#8E9299] mt-2 font-medium text-sm">
            <span>{isRegister ? t('login.subtitle_register') : t('login.subtitle_login')}</span>
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-600 text-xs font-bold leading-relaxed">
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-6 p-5 rounded-3xl bg-emerald-50 border border-emerald-100 shadow-sm animate-in fade-in slide-in-from-top-4 duration-500">
            <p className="text-[11px] font-bold text-emerald-700 leading-relaxed italic text-center mb-4">
              <span>{success}</span>
            </p>
            <button 
              key="btn-login-resend"
              onClick={handleResend}
              disabled={resendLoading}
              className="w-full py-2.5 bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-700 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {resendLoading ? <span key="l-ld">{t('common.loading')}</span> : <span key="l-rs">{t('login.resend_btn')}</span>}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 mb-6">
          {isRegister && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 ml-1"><span>{t('login.form.full_name')}</span></label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F0] border-none focus:ring-2 focus:ring-[#5A5A40]/20 outline-none"
                placeholder={t('login.form.full_name_placeholder')}
              />
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 ml-1"><span>{t('login.form.email')}</span></label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F0] border-none focus:ring-2 focus:ring-[#5A5A40]/20 outline-none"
              placeholder="votre@email.com"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5 ml-1">
              <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299]"><span>{t('login.form.password')}</span></label>
            </div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F0] border-none focus:ring-2 focus:ring-[#5A5A40]/20 outline-none pr-12"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#8E9299] hover:text-[#5A5A40] transition-colors"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {!isRegister && (
              <div className="flex justify-end mt-2">
                <button
                  type="button"
                  onClick={handleResetPassword}
                  disabled={resetLoading}
                  key="btn-reset-password"
                  className="text-[9px] font-bold text-[#5A5A40] hover:text-[#1A1A19] transition-colors disabled:opacity-50 uppercase tracking-widest"
                >
                  {resetLoading ? <span key="rst-ld">{t('common.loading')}</span> : <span key="rst-lbl">{t('login.forgot_password')}</span>}
                </button>
              </div>
            )}
          </div>

          {isRegister && (
            <>
              <div className="pt-2 border-t border-[#E6E6E6]/60 my-2">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-amber-800 mb-1.5 ml-1 flex items-center justify-between">
                  <span>Code Boutique (Gérant) — Optionnel</span>
                </label>
                <div className="relative">
                  <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#F5F5F0] border-none focus:ring-2 focus:ring-[#5A5A40]/20 outline-none font-mono font-bold text-xs uppercase tracking-wider"
                    placeholder="EX: 8K92-PX4A"
                  />
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            key="btn-submit-main"
            className="w-full bg-[#5A5A40] hover:bg-[#4A4A30] text-white py-4 rounded-2xl font-bold uppercase tracking-widest text-xs shadow-lg transition-all disabled:opacity-50 mt-2"
          >
            {loading ? (
              <span key="sb-ld">{t('common.loading')}</span>
            ) : isRegister ? (
              <span key="sb-rg">{t('login.register_submit')}</span>
            ) : (
              <span key="sb-lg">{t('login.login_submit')}</span>
            )}
          </button>
        </form>

        <div className="relative mb-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#E6E6E6]"></div>
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="px-2 bg-white text-[#8E9299] uppercase tracking-widest font-bold"><span>{t('login.separator')}</span></span>
          </div>
        </div>

        <button
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full border border-[#E6E6E6] hover:bg-[#F5F5F0] text-[#1A1A19] py-4 rounded-2xl flex items-center justify-center gap-3 transition-all disabled:opacity-50 mb-4"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path fill="#EA4335" d="M12 5.04c1.94 0 3.68.67 5.05 1.98l3.77-3.77C18.54 1.15 15.48 0 12 0 7.31 0 3.25 2.7 1.21 6.64l4.37 3.39c1.03-3.08 3.91-5.33 7.42-5.33z"/>
            <path fill="#4285F4" d="M23.49 12.27c0-.86-.08-1.7-.22-2.52H12v4.77h6.47c-.28 1.48-1.12 2.74-2.38 3.58l3.7 2.87c2.16-1.99 3.42-4.93 3.42-8.7z"/>
            <path fill="#FBBC05" d="M5.58 14.75c-.26-.78-.41-1.6-.41-2.48s.15-1.7.41-2.48L1.21 6.64C.44 8.21 0 9.97 0 12s.44 3.79 1.21 5.36l4.37-3.39z"/>
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.7-2.87c-1.03.68-2.35 1.08-3.93 1.08-3.04 0-5.63-2.05-6.55-4.81l-4.37 3.39C3.25 21.3 7.31 24 12 24z"/>
          </svg>
          <span className="font-bold uppercase tracking-widest text-[10px]">{t('login.google_login')}</span>
        </button>

        <div className="pt-2 border-t border-[#F5F5F0] space-y-2 text-center">
          <button 
            onClick={() => setIsRegister(!isRegister)}
            className="w-full text-[#8E9299] text-xs font-semibold hover:text-[#5A5A40] transition-colors py-1"
          >
            <span>{isRegister ? t('login.have_account') : t('login.no_account')}</span>
          </button>
        </div>
      </motion.div>

      <footer className="mt-8 text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8E9299]">
          <span>{t('login.footer')}</span>
        </p>
      </footer>
    </div>
  );
}
