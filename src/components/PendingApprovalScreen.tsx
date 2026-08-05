import React from 'react';
import { useAuth } from '../hooks/useAuth';
import { Clock, XCircle, LogOut, RefreshCw, ShieldAlert, Store, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

export default function PendingApprovalScreen() {
  const { user, profile, logout } = useAuth();
  const isRejected = profile?.status === 'rejected';

  const handleRefresh = () => {
    window.location.reload();
  };

  return (
    <div className="min-h-screen bg-[#F5F5F0] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-[32px] p-8 shadow-2xl border border-stone-200 text-center space-y-6 animate-in fade-in zoom-in duration-300">
        <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto ${
          isRejected ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'
        }`}>
          {isRejected ? (
            <XCircle className="w-10 h-10" />
          ) : (
            <Clock className="w-10 h-10 animate-pulse" />
          )}
        </div>

        <div>
          <div className="flex items-center justify-center gap-2 mb-3">
            <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
              isRejected ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900'
            }`}>
              {isRejected ? 'Demande Refusée' : 'En Attente de Validation'}
            </span>
            {user?.emailVerified && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                E-mail vérifié
              </span>
            )}
          </div>

          <h2 className="text-2xl font-serif font-bold text-stone-900 mb-2">
            {isRejected ? 'Accès Non Autorisé' : 'Demande Envoyée au Gérant'}
          </h2>

          <p className="text-sm text-stone-600 leading-relaxed">
            {isRejected ? (
              'Votre demande de rattachement à la boutique a été refusée par le gérant. Veuillez contacter votre gérant ou vérifier le code boutique.'
            ) : (
              'Votre e-mail a été vérifié avec succès ! Votre compte est actuellement en attente d\'approbation finale par le gérant de la boutique.'
            )}
          </p>
        </div>

        {profile?.storeName && (
          <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 text-left flex items-center gap-3">
            <Store className="w-5 h-5 text-stone-500 shrink-0" />
            <div>
              <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Boutique cible</p>
              <p className="text-xs font-bold text-stone-800">{profile.storeName}</p>
            </div>
          </div>
        )}

        <div className="pt-2 space-y-3">
          {!isRejected && (
            <button
              onClick={handleRefresh}
              className="w-full py-3.5 bg-[#5A5A40] text-white rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-black transition-all shadow-md flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Vérifier le Statut</span>
            </button>
          )}

          <button
            onClick={() => logout()}
            className="w-full py-3.5 bg-stone-100 text-stone-700 rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-stone-200 transition-all flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Se Déconnecter</span>
          </button>
        </div>
      </div>
    </div>
  );
}
