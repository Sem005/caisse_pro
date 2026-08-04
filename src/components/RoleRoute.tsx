import React from 'react';
import { useOrganization } from '../hooks/useOrganization';
import { isCashier } from '../lib/permissions';
import { ShieldAlert, ArrowLeft, Lock, ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface RoleRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[]; // e.g. ['MANAGER', 'OWNER', 'ADMIN']
}

export default function RoleRoute({ children, allowedRoles }: RoleRouteProps) {
  const { userRole, loading } = useOrganization();
  const navigate = useNavigate();

  if (loading) {
    return null;
  }

  // If cashier or userRole not in allowedRoles, block access
  const userIsCashier = isCashier(userRole);
  
  if (userIsCashier || (allowedRoles && !allowedRoles.includes(userRole || ''))) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-white rounded-[2.5rem] p-8 sm:p-10 shadow-xl border border-amber-200/60 relative overflow-hidden text-center">
          <div className="absolute top-0 right-0 w-36 h-36 bg-amber-500/5 rounded-full -mr-16 -mt-16 blur-2xl pointer-events-none" />

          <div className="relative z-10 flex flex-col items-center">
            <div className="w-16 h-16 bg-amber-50 text-amber-700 rounded-2xl flex items-center justify-center mb-5 shadow-inner border border-amber-200/60">
              <Lock className="w-8 h-8" />
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black uppercase tracking-widest mb-3">
              <ShieldAlert className="w-3 h-3" />
              Profil Caissier / Vendeur
            </span>

            <h1 className="text-xl font-serif font-bold text-[#1A1A19] mb-2">
              Accès Réservé à la Gestion
            </h1>

            <p className="text-xs text-[#8E9299] leading-relaxed mb-6">
              Votre compte est configuré avec le rôle <strong>Caissier (CASHIER)</strong>. Vous disposez d'un accès exclusif à l'interface de caisse et à l'historique des ventes. Les modules de gestion des stocks, d'ajustement de prix et de rapports sont réservés au Gérant / Propriétaire.
            </p>

            <div className="w-full space-y-3">
              <button
                onClick={() => navigate('/pos')}
                className="w-full py-3.5 bg-[#5A5A40] text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-[#4A4A33] transition-all shadow-md flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Ouvrir l'Interface de Caisse (POS)</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
