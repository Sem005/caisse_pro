import React, { useState } from 'react';
import { useAuth, AuthProvider } from './hooks/useAuth';
import { OrganizationProvider, useOrganization } from './hooks/useOrganization';
import { NotificationProvider } from './hooks/useNotifications';
import { SyncQueueProvider } from './hooks/useSyncQueue';
import Shell from './components/Shell';
import OrgOnboarding from './components/OrgOnboarding';
import Dashboard from './pages/Dashboard';
import POS from './pages/POS';
import Inventory from './pages/Inventory';
import SalesHistory from './pages/SalesHistory';
import Credits from './pages/Credits';
import Expenses from './pages/Expenses';
import Subscription from './pages/Subscription';
import Login from './pages/Login';
import TeamManagement from './components/TeamManagement';
import OrganizationSettings from './components/OrganizationSettings';
import VerificationBanner from './components/VerificationBanner';
import { Loader2, Zap, Users, ShoppingBag, ArrowRight, Settings } from 'lucide-react';

import { useTranslation } from 'react-i18next';

function AppContent() {
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { currentOrg, loading: orgLoading, setOrgId, userRole } = useOrganization();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('dashboard');
  const isOwner = userRole === 'owner';

  if (authLoading || orgLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F0]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 text-[#5A5A40] animate-spin" />
          <p className="text-[#8E9299] font-serif italic"><span>{t('common.loading')}</span></p>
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
      case 'expenses': return <Expenses />;
      case 'sales': return <SalesHistory />;
      case 'credits': return <Credits />;
      case 'subscription': return <Subscription />;
      case 'settings': {
        return (
          <div className="max-w-5xl mx-auto space-y-12 pb-24">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 border-b border-[#E6E6E6] pb-10 animate-in fade-in slide-in-from-top-4 duration-700">
              <div>
                <h2 className="text-4xl font-serif font-bold text-[#1A1A19]"><span>{t('settings.title')}</span></h2>
                <p className="text-[#8E9299] mt-2 font-medium"><span>{t('settings.subtitle')}</span></p>
              </div>
              <div className="flex items-center gap-3 bg-white p-2 rounded-2xl border border-[#E6E6E6] shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-[#F5F5F0] flex items-center justify-center">
                  <Settings className="w-5 h-5 text-[#5A5A40]" />
                </div>
                <div className="pr-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-[#8E9299]"><span>{t('common.details')}</span></p>
                  <p className="text-xs font-bold text-[#1A1A19]"><span>v1.0.4 Platinum</span></p>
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
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-600 mb-2"><span>{t('settings.admin_access')}</span></p>
                    <p className="text-sm text-emerald-800 leading-relaxed max-w-2xl">
                      <span>{t('settings.admin_message')}</span>
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-[1fr,1.5fr] gap-10 items-start">
                <OrganizationSettings />

                <div className="lg:sticky lg:top-8">
                  {isOwner ? (
                    <TeamManagement />
                  ) : (
                    <div className="bg-white p-12 rounded-[40px] border border-[#E6E6E6] flex flex-col items-center justify-center text-center shadow-xl shadow-black/[0.02]">
                      <div className="w-24 h-24 bg-[#F5F5F0] rounded-[48px] flex items-center justify-center mb-8">
                        <Users className="w-12 h-12 text-[#E6E6E6] opacity-30" />
                      </div>
                      <h3 className="text-xl font-serif font-bold text-[#1A1A19] mb-2"><span>{t('settings.team_mgmt')}</span></h3>
                      <p className="text-[10px] text-[#8E9299] uppercase tracking-[0.2em] font-bold mb-4"><span>{t('settings.restricted_access')}</span></p>
                      <p className="text-sm text-[#8E9299] max-w-xs leading-relaxed italic">
                        <span>{t('settings.owner_only_message')}</span>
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

import ErrorBoundary from './components/ErrorBoundary';

import { Toaster } from 'sonner';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <OrganizationProvider>
          <SyncQueueProvider>
            <NotificationProvider>
              <AppContent />
              <Toaster position="top-center" expand={true} richColors />
            </NotificationProvider>
          </SyncQueueProvider>
        </OrganizationProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
