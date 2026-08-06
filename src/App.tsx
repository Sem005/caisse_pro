import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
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
import AdminDashboard from './pages/AdminDashboard';
import AdminRoute from './components/AdminRoute';
import RoleRoute from './components/RoleRoute';
import OrganizationSettings from './components/OrganizationSettings';
import VerifyEmail from './pages/VerifyEmail';
import JoinTeamScreen from './pages/JoinTeamScreen';
import { Loader2, Zap } from 'lucide-react';

import { useTranslation } from 'react-i18next';
import ErrorBoundary from './components/ErrorBoundary';
import { Toaster } from 'sonner';
import InstallPWA from './components/InstallPWA';

function SettingsView() {
  const { t } = useTranslation();
  const { isAdmin } = useAuth();
  return (
    <div className="max-w-3xl mx-auto space-y-12 pb-24">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 border-b border-[#E6E6E6] pb-10 animate-in fade-in slide-in-from-top-4 duration-700">
        <div>
          <h2 className="text-4xl font-serif font-bold text-[#1A1A19]"><span>{t('settings.title')}</span></h2>
          <p className="text-[#8E9299] mt-2 font-medium"><span>{t('settings.subtitle')}</span></p>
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

        <OrganizationSettings />
      </div>
    </div>
  );
}

import PendingApprovalScreen from './components/PendingApprovalScreen';

function AppContent() {
  const { user, profile, logout, loading: authLoading } = useAuth();
  const { currentOrg, loading: orgLoading } = useOrganization();
  const { t } = useTranslation();
  const navigate = useNavigate();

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
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/join" element={<JoinTeamScreen />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  if (!user.emailVerified) {
    return (
      <Routes>
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="*" element={<Navigate to="/verify-email" replace />} />
      </Routes>
    );
  }

  if (profile?.status === 'disabled') {
    return (
      <div className="min-h-screen bg-[#F5F5F0] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-[32px] p-8 shadow-xl border border-red-100 text-center space-y-6">
          <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div>
            <h2 className="text-xl font-bold font-serif text-stone-900 mb-2">Compte Désactivé</h2>
            <p className="text-sm text-stone-600 leading-relaxed">
              Votre compte caissier a été suspendu par le gérant de la boutique.
              Veuillez contacter votre gérant pour réactiver votre accès.
            </p>
          </div>
          <button
            onClick={() => logout()}
            className="w-full py-3.5 bg-stone-900 text-white rounded-2xl text-xs font-bold uppercase tracking-wider hover:bg-black transition-all shadow-md"
          >
            Se Déconnecter
          </button>
        </div>
      </div>
    );
  }

  if (profile?.status === 'pending' || profile?.status === 'rejected') {
    return <PendingApprovalScreen />;
  }

  if (!currentOrg) {
    return <OrgOnboarding />;
  }

  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Navigate to="/pos" replace />} />
        <Route path="/dashboard" element={
          <RoleRoute>
            <Dashboard onViewHistory={() => navigate('/sales')} />
          </RoleRoute>
        } />
        <Route path="/pos" element={<POS />} />
        <Route path="/inventory" element={
          <RoleRoute>
            <Inventory />
          </RoleRoute>
        } />
        <Route path="/expenses" element={
          <RoleRoute>
            <Expenses />
          </RoleRoute>
        } />
        <Route path="/sales" element={<SalesHistory />} />
        <Route path="/credits" element={
          <RoleRoute>
            <Credits />
          </RoleRoute>
        } />
        <Route path="/subscription" element={
          <RoleRoute>
            <Subscription />
          </RoleRoute>
        } />
        <Route path="/admin" element={
          <AdminRoute onGoHome={() => navigate('/pos')}>
            <AdminDashboard />
          </AdminRoute>
        } />
        <Route path="/settings" element={<SettingsView />} />
        <Route path="*" element={<Navigate to="/pos" replace />} />
      </Routes>
    </Shell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <OrganizationProvider>
            <SyncQueueProvider>
              <NotificationProvider>
                <AppContent />
                <InstallPWA />
                <Toaster position="top-center" expand={true} richColors />
              </NotificationProvider>
            </SyncQueueProvider>
          </OrganizationProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
