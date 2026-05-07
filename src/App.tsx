import React, { useState } from 'react';
import { useAuth, AuthProvider } from './hooks/useAuth';
import { OrganizationProvider, useOrganization } from './hooks/useOrganization';
import Shell from './components/Shell';
import OrgOnboarding from './components/OrgOnboarding';
import Dashboard from './pages/Dashboard';
import POS from './pages/POS';
import Inventory from './pages/Inventory';
import SalesHistory from './pages/SalesHistory';
import Credits from './pages/Credits';
import Subscription from './pages/Subscription';
import Login from './pages/Login';
import { Loader2, Zap } from 'lucide-react';

function AppContent() {
  const { user, loading: authLoading } = useAuth();
  const { currentOrg, loading: orgLoading } = useOrganization();
  const [activeTab, setActiveTab] = useState('dashboard');

  if (authLoading || orgLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F0]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 text-[#5A5A40] animate-spin" />
          <p className="text-[#8E9299] font-serif italic">Chargement de votre caisse...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  if (!currentOrg) {
    return <OrgOnboarding />;
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <Dashboard />;
      case 'pos': return <POS />;
      case 'inventory': return <Inventory />;
      case 'sales': return <SalesHistory />;
      case 'credits': return <Credits />;
      case 'subscription': return <Subscription />;
      case 'settings': {
        const { isAdmin } = useAuth();
        const { setOrgId } = useOrganization();
        return (
          <div className="max-w-2xl space-y-8">
             <div>
              <h2 className="text-3xl font-serif font-medium">Paramètres</h2>
              <p className="text-[#8E9299]">Configurez les détails de votre boutique</p>
            </div>
            
            {isAdmin && (
              <div className="bg-emerald-50 p-6 rounded-[32px] border border-emerald-100 space-y-4">
                <div className="flex items-center gap-2 text-emerald-700 font-bold uppercase tracking-widest text-xs">
                  <Zap className="w-4 h-4" /> Mode Administrateur Actif
                </div>
                <p className="text-sm text-emerald-600">
                  Vous avez accès aux fonctions de gestion globale. Pour changer la clé Kkiapay, modifiez la variable d'environnement <strong>VITE_KKIAPAY_PUBLIC_KEY</strong> dans les réglages du projet AI Studio.
                </p>
              </div>
            )}

            <div className="bg-white p-8 rounded-[32px] border border-[#E6E6E6] space-y-6">
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-[#8E9299] mb-2">Nom de la boutique</label>
                <div className="flex items-center gap-3">
                  <input disabled value={currentOrg.name} className="flex-1 px-4 py-3 rounded-xl bg-[#F5F5F0] border-none text-[#1A1A1A] font-medium" />
                  <button 
                    onClick={() => setOrgId('')}
                    className="px-4 py-3 bg-[#5A5A40] text-white rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-[#4A4A30] transition-all"
                  >
                    Changer
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-[#8E9299] mb-2">Devise</label>
                <input disabled value={currentOrg.currency} className="w-full px-4 py-3 rounded-xl bg-[#F5F5F0] border-none text-[#1A1A1A] font-medium" />
              </div>
              <p className="text-xs text-[#8E9299] italic">La modification des paramètres est restreinte en phase MVP.</p>
            </div>
          </div>
        );
      }
      default: return <Dashboard />;
    }
  };

  return (
    <Shell activeTab={activeTab} setActiveTab={setActiveTab}>
      {renderContent()}
    </Shell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <OrganizationProvider>
        <AppContent />
      </OrganizationProvider>
    </AuthProvider>
  );
}
