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
import TeamManagement from './components/TeamManagement';
import VerificationBanner from './components/VerificationBanner';
import { Loader2, Zap, Users, ShoppingBag, ArrowRight, Settings } from 'lucide-react';

function AppContent() {
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { currentOrg, loading: orgLoading, setOrgId, userRole } = useOrganization();
  const [activeTab, setActiveTab] = useState('dashboard');
  const isOwner = userRole === 'owner';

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
      case 'dashboard': return <Dashboard onViewHistory={() => setActiveTab('sales')} />;
      case 'pos': return <POS />;
      case 'inventory': return <Inventory />;
      case 'sales': return <SalesHistory />;
      case 'credits': return <Credits />;
      case 'subscription': return <Subscription />;
      case 'settings': {
        return (
          <div className="max-w-5xl mx-auto space-y-12 pb-24">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 border-b border-[#E6E6E6] pb-10 animate-in fade-in slide-in-from-top-4 duration-700">
              <div>
                <h2 className="text-4xl font-serif font-bold text-[#1A1A19]">Paramètres</h2>
                <p className="text-[#8E9299] mt-2 font-medium">Gestion de votre identité commerciale et de votre équipe</p>
              </div>
              <div className="flex items-center gap-3 bg-white p-2 rounded-2xl border border-[#E6E6E6] shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-[#F5F5F0] flex items-center justify-center">
                  <Settings className="w-5 h-5 text-[#5A5A40]" />
                </div>
                <div className="pr-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-[#8E9299]">Version</p>
                  <p className="text-xs font-bold text-[#1A1A19]">v1.0.4 Platinum</p>
                </div>
              </div>
            </div>
            
            <div className="animate-in fade-in duration-700 delay-150">
              {isAdmin && (
                <div className="bg-emerald-50/50 p-8 rounded-[40px] border border-emerald-100 flex items-start gap-5 relative overflow-hidden group mb-10">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full -mr-16 -mt-16 blur-2xl group-hover:scale-150 transition-transform duration-1000" />
                  <div className="shrink-0 w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm">
                    <Zap className="w-6 h-6 text-emerald-500" />
                  </div>
                  <div className="relative z-10">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-600 mb-2">Accès Administrateur Global</p>
                    <p className="text-sm text-emerald-800 leading-relaxed max-w-2xl">
                      Tableau de bord maître actif. Vous pouvez superviser toutes les opérations. Pour les configurations techniques (API Keys), veuillez utiliser la console AI Studio.
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-[1fr,1.5fr] gap-10 items-start">
                <div className="bg-white p-10 rounded-[40px] border border-[#E6E6E6] shadow-xl shadow-black/[0.02] space-y-8 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-[#F5F5F0] rounded-full -mr-12 -mt-12 blur-2xl opacity-50" />
                  
                  <div className="flex items-center gap-4 relative z-10 mb-2">
                    <div className="w-12 h-12 rounded-2xl bg-[#5A5A40] flex items-center justify-center text-white shadow-lg shadow-[#5A5A40]/20">
                      <ShoppingBag className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-xl font-serif font-bold text-[#1A1A19]">La Boutique</h3>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">Profil public</p>
                    </div>
                  </div>

                  <div className="space-y-6 relative z-10">
                    <div className="space-y-2">
                      <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">Identifiant Commercial</label>
                      <div className="flex items-center gap-3">
                        <div className="flex-1 px-6 py-4 rounded-2xl bg-[#F5F5F0] border-2 border-transparent text-[#1A1A19] font-bold text-sm">
                          {currentOrg.name}
                        </div>
                        {isOwner && (
                          <button 
                            onClick={() => setOrgId('')}
                            className="p-4 bg-white border border-[#E6E6E6] text-[#5A5A40] rounded-2xl hover:bg-[#F5F5F0] transition-all shadow-sm group"
                          >
                            <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">Devise Opérationnelle</label>
                      <div className="px-6 py-4 rounded-2xl bg-[#F5F5F0] border-2 border-transparent text-[#1A1A19] font-bold text-sm flex items-center justify-between">
                        <span>{currentOrg.currency}</span>
                        <span className="text-[10px] bg-white px-2 py-0.5 rounded uppercase tracking-tighter opacity-60">ISO Default</span>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-[#F5F5F0]">
                      <div className="flex items-start gap-3 p-4 rounded-2xl bg-[#F5F5F0]/50 border border-dashed border-[#E6E6E6]">
                        <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                        <p className="text-[11px] text-[#8E9299] leading-relaxed">
                          Ces paramètres sont verrouillés pendant la durée de votre abonnement actuel. Contactez le support pour toute modification majeure.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:sticky lg:top-8">
                  {isOwner ? (
                    <TeamManagement />
                  ) : (
                    <div className="bg-white p-12 rounded-[40px] border border-[#E6E6E6] flex flex-col items-center justify-center text-center shadow-xl shadow-black/[0.02]">
                      <div className="w-24 h-24 bg-[#F5F5F0] rounded-[48px] flex items-center justify-center mb-8">
                        <Users className="w-12 h-12 text-[#E6E6E6] opacity-30" />
                      </div>
                      <h3 className="text-xl font-serif font-bold text-[#1A1A19] mb-2">Gestion de l'équipe</h3>
                      <p className="text-[10px] text-[#8E9299] uppercase tracking-[0.2em] font-bold mb-4">Accès Restreint</p>
                      <p className="text-sm text-[#8E9299] max-w-xs leading-relaxed italic">
                        Seuls les administrateurs avec le rôle <strong className="text-[#1A1A19]">Propriétaire</strong> peuvent modifier la structure de l'équipe ou les autorisations.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      }
      default: return <Dashboard onViewHistory={() => setActiveTab('sales')} />;
    }
  };

  return (
    <>
      <VerificationBanner />
      <Shell activeTab={activeTab} setActiveTab={setActiveTab}>
        {renderContent()}
      </Shell>
    </>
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
