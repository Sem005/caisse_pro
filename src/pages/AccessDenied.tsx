import React from 'react';
import { ShieldAlert, ArrowLeft, Lock, Mail, AlertTriangle } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { ADMIN_EMAIL } from '../config/admin';

interface AccessDeniedProps {
  onGoHome?: () => void;
}

export default function AccessDenied({ onGoHome }: AccessDeniedProps) {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-[#F5F5F0] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full bg-white rounded-[2.5rem] p-8 sm:p-10 shadow-xl border border-red-100 relative overflow-hidden text-center">
        {/* Glow backdrop */}
        <div className="absolute top-0 right-0 w-36 h-36 bg-red-500/5 rounded-full -mr-16 -mt-16 blur-2xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-36 h-36 bg-amber-500/5 rounded-full -ml-16 -mb-16 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center">
          <div className="w-20 h-20 bg-red-50 text-red-600 rounded-3xl flex items-center justify-center mb-6 shadow-inner border border-red-100">
            <ShieldAlert className="w-10 h-10 animate-pulse" />
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 text-red-700 text-[10px] font-black uppercase tracking-widest mb-3">
            <Lock className="w-3 h-3" />
            Erreur 403 — Accès Interdit
          </span>

          <h1 className="text-2xl font-sans font-bold text-[#1A1A19] mb-3">
            Zone d'Administration Sécurisée
          </h1>

          <p className="text-xs text-[#8E9299] leading-relaxed mb-6">
            L'accès au Dashboard Admin est strictement réservé à l'administrateur principal. Même en modifiant le code client ou les variables locales, la sécurité serveur et Firestore bloquent tout accès non autorisé.
          </p>

          <div className="w-full bg-[#F8F8F6] p-4 rounded-2xl border border-[#E6E6E6] mb-6 text-left space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#8E9299] font-medium flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#5A5A40]" />
                Compte connecté:
              </span>
              <span className="font-bold text-[#1A1A19] truncate max-w-[180px]">
                {user?.email || 'Non connecté'}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#E6E6E6]">
              <span className="text-[#8E9299] font-medium flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Admin unique requis:
              </span>
              <span className="font-bold text-red-600 truncate max-w-[180px]">
                {ADMIN_EMAIL}
              </span>
            </div>
          </div>

          <div className="w-full space-y-3">
            {onGoHome ? (
              <button
                onClick={onGoHome}
                className="w-full py-3.5 bg-[#5A5A40] text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-[#4A4A33] transition-all shadow-md flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Retour à l'accueil</span>
              </button>
            ) : (
              <a
                href="/"
                className="w-full py-3.5 bg-[#5A5A40] text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-[#4A4A33] transition-all shadow-md flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Retour à l'accueil</span>
              </a>
            )}

            <button
              onClick={() => logout()}
              className="w-full py-2.5 text-[#8E9299] hover:text-red-600 text-xs font-bold uppercase tracking-widest transition-colors"
            >
              Changer de compte
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
