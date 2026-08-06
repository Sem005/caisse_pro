import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { createUserWithEmailAndPassword, deleteUser } from 'firebase/auth';
import { auth } from '../lib/firebase';
import Logo from '../components/Logo';
import { Mail, Lock, User, Key, ArrowRight, AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { motion } from 'motion/react';

export default function JoinTeamScreen() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialCode = searchParams.get('code') || '';
  const initialEmail = searchParams.get('email') || '';

  const [code, setCode] = useState(initialCode);
  const [email, setEmail] = useState(initialEmail);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isExpiredOrInvalid, setIsExpiredOrInvalid] = useState(false);

  useEffect(() => {
    if (initialCode) setCode(initialCode.trim().toUpperCase());
    if (initialEmail) setEmail(initialEmail.trim().toLowerCase());
  }, [initialCode, initialEmail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIsExpiredOrInvalid(false);

    const cleanCode = code.trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    if (!cleanCode) {
      setError("Le code d'invitation est requis.");
      return;
    }
    if (!cleanEmail) {
      setError("Une adresse e-mail valide est requise.");
      return;
    }
    if (!cleanName) {
      setError("Veuillez saisir votre nom complet.");
      return;
    }
    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }

    setLoading(true);

    let createdUser: any = null;

    try {
      // 1. Create user account with Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      createdUser = userCredential.user;

      // 2. Finalize invitation & cashier setup via backend API
      const res = await fetch('/api/auth/join-with-invitation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cleanCode,
          email: cleanEmail,
          name: cleanName,
          uid: createdUser.uid
        })
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        // Backend rejected or cleanup was triggered
        const errMsg = data.error || "L'invitation est invalide ou expiré.";
        setError(errMsg);
        setIsExpiredOrInvalid(true);

        // Delete user on client side if still present to avoid orphan account
        if (createdUser) {
          await deleteUser(createdUser).catch(() => {});
        }
        return;
      }

      // 3. Force token refresh to propagate Custom Claims
      await createdUser.getIdTokenResult(true);

      setSuccess("Compte créé et rattaché à la boutique avec succès ! Redirection en cours...");

      setTimeout(() => {
        window.location.href = '/';
      }, 1500);

    } catch (err: any) {
      console.error("Join team submit error:", err);
      
      // Clean up user if creation succeeded but setup failed
      if (createdUser) {
        await deleteUser(createdUser).catch(() => {});
      }

      if (err.code === 'auth/email-already-in-use') {
        setError("Un compte existe déjà avec cet e-mail. Si vous avez déjà un compte, veuillez vous connecter.");
      } else if (err.code === 'auth/weak-password') {
        setError("Le mot de passe est trop faible. Utilisez au moins 8 caractères.");
      } else {
        setError(err.message || "Une erreur est survenue lors de la création du compte.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F0] flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background soft glow */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-[#5A5A40]/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-white rounded-[44px] p-8 md:p-10 shadow-2xl border border-[#E6E6E6] relative z-10 space-y-6"
      >
        <div className="flex flex-col items-center text-center space-y-2">
          <Logo className="scale-110 mb-2" />
          <span className="px-3 py-1 bg-stone-100 text-[#5A5A40] rounded-full text-[10px] font-black uppercase tracking-widest">
            Rejoindre l'équipe
          </span>
          <h2 className="text-xl font-bold font-serif text-[#1A1A19]">
            Inscription Caissier
          </h2>
          <p className="text-xs text-[#8E9299]">
            Complétez vos informations ci-dessous pour activer votre accès.
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-100 text-red-700 text-xs font-medium leading-relaxed space-y-2">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>

            {isExpiredOrInvalid && (
              <div className="pt-2 border-t border-red-200/60 flex flex-col gap-2">
                <p className="text-[11px] text-red-600 font-normal">
                  Demandez à votre gérant de vous renvoyer une nouvelle invitation par e-mail.
                </p>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-red-600 text-white rounded-xl text-[10px] font-bold uppercase tracking-wider hover:bg-red-700 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retour à la connexion</span>
                </Link>
              </div>
            )}
          </div>
        )}

        {success && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1 ml-1">
              Code d'invitation *
            </label>
            <div className="relative">
              <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="EX: 8F3A29B1"
                className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#F5F5F0] border-none focus:ring-2 focus:ring-[#5A5A40]/20 outline-none font-mono font-bold text-xs uppercase tracking-widest"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1 ml-1">
              Adresse E-mail *
            </label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="votre@email.com"
                className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#F5F5F0] border-none focus:ring-2 focus:ring-[#5A5A40]/20 outline-none font-bold text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1 ml-1">
              Nom et Prénom *
            </label>
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ex: Jean Dupont"
                className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#F5F5F0] border-none focus:ring-2 focus:ring-[#5A5A40]/20 outline-none font-bold text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1 ml-1">
              Mot de passe (8 caractères min) *
            </label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#F5F5F0] border-none focus:ring-2 focus:ring-[#5A5A40]/20 outline-none font-bold text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#1A1A19] hover:bg-black text-white py-4 rounded-2xl font-bold uppercase tracking-widest text-xs shadow-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
          >
            {loading ? (
              <span>Finalisation de l'inscription...</span>
            ) : (
              <>
                <span>Créer mon compte Caissier</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="pt-2 text-center">
          <Link
            to="/login"
            className="text-xs font-semibold text-[#8E9299] hover:text-[#1A1A19] transition-colors"
          >
            Déjà un compte ? Se connecter
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
