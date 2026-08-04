import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ShoppingCart, Package, BarChart2, CreditCard, Settings, LogOut, Power, User, Menu, X, Zap, ArrowLeft, Wallet, Bell, BadgeCheck, ShieldCheck } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useOrganization } from '../hooks/useOrganization';
import { useNotifications } from '../hooks/useNotifications';
import { cn } from '../lib/utils';
import ConnectivityStatus from './ConnectivityStatus';
import { motion, AnimatePresence } from 'motion/react';
import NotificationPanel from './NotificationPanel';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from './LanguageSwitcher';


import { createPortal } from 'react-dom';
import Logo from './Logo';
import AnaAI from './AnaAI';

function LogoutConfirmModal({ isOpen, onClose, onConfirm, t }: any) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence mode="wait">
      {isOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
          />
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative bg-white w-full max-w-sm rounded-[2.5rem] p-6 sm:p-8 shadow-2xl overflow-hidden z-[10001]"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-50 rounded-full -mr-16 -mt-16 blur-3xl opacity-50" />
            
            <div className="relative z-10">
              <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mb-6">
                <LogOut className="w-7 h-7" />
              </div>

              <h3 className="text-xl font-bold text-[#1A1A19] mb-2"><span>{t('common.logout')}</span></h3>
              <p className="text-sm text-[#8E9299] leading-relaxed mb-8">
                <span>{t('common.logout_confirm')}</span>
              </p>

              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-4 rounded-xl text-[10px] font-black uppercase tracking-widest text-[#8E9299] hover:bg-[#F5F5F0] transition-colors"
                >
                  <span>{t('common.cancel')}</span>
                </button>
                <button
                  type="button"
                  onClick={onConfirm}
                  className="px-6 py-4 bg-red-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-600 transition-all shadow-lg shadow-red-500/20 flex items-center justify-center gap-2 active:scale-95"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t('common.logout')}</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

function MobileDrawer({ isOpen, onClose, activeTab, setActiveTab, tabs, currentOrg, profile, userRole, setShowLogoutConfirm, t, memberships = [], setOrgId }: any) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence mode="wait">
      {isOpen && (
        <div className="lg:hidden fixed inset-0 z-[10000]">
          {/* Overlay */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#141414]/40 backdrop-blur-sm"
          />
          
          {/* Drawer Content */}
          <motion.div 
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed right-0 top-0 bottom-0 w-[80%] sm:w-[400px] bg-white shadow-2xl flex flex-col animate-in slide-in-from-right duration-200"
          >
            <div className="p-6 border-b border-[#E6E6E6] flex justify-between items-center bg-[#FDFDFB]">
              <div>
                <h2 className="text-xl font-sans font-bold text-[#1A1A19]"><span>{t('common.menu')}</span></h2>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299]"><span>{t('common.quick_nav')}</span></p>
              </div>
              <button 
                onClick={onClose}
                className="p-2 bg-[#F5F5F0] rounded-full"
              >
                <X className="w-5 h-5 text-[#8E9299]" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-4 space-y-2">
              <div className="px-4 py-4 mb-4 bg-[#F5F5F0] rounded-3xl border border-[#E6E6E6]">
                <p className="text-[10px] text-[#8E9299] font-bold uppercase tracking-widest mb-1.5 flex items-center justify-between">
                  <span>{t('common.organization')}</span>
                  {memberships.length > 1 && (
                    <span className="text-[8px] bg-[#5A5A40]/10 text-[#5A5A40] px-1.5 py-0.5 rounded font-black uppercase tracking-normal">
                      {memberships.length} Shops
                    </span>
                  )}
                </p>
                <select
                  value={currentOrg?.id || ''}
                  onChange={(e) => {
                    setOrgId(e.target.value);
                    onClose();
                  }}
                  className="w-full bg-transparent text-xs sm:text-sm font-sans font-bold text-[#5A5A40] border border-[#E6E6E6] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#5A5A40] p-2 bg-white cursor-pointer"
                >
                  {memberships.map((m: any) => (
                    <option key={m.id} value={m.id} className="font-sans font-medium text-black">
                      {m.name} ({t(`team.roles.${m.role}.title`)})
                    </option>
                  ))}
                  <option value="" className="font-sans font-bold text-[#5A5A40]">
                    + {t('onboarding.create_new_shop') || 'Créer une boutique'}
                  </option>
                </select>
              </div>

              {tabs.map((tab: any) => (
                <button
                  key={tab.id}
                  onClick={() => { setActiveTab(tab.id); onClose(); }}
                  className={cn(
                    "w-full flex items-center gap-4 px-5 py-3 rounded-2xl text-sm font-bold transition-all active:scale-[0.98]",
                    activeTab === tab.id 
                      ? "bg-[#5A5A40] text-white shadow-lg shadow-[#5A5A40]/20" 
                      : "text-[#8E9299] hover:bg-[#F5F5F0]"
                  )}
                >
                  <tab.icon className={cn("w-5 h-5", activeTab === tab.id ? "text-white" : "text-[#5A5A40]")} />
                  <span>{tab.label}</span>
                </button>
              ))}
            </nav>

            <div className="p-4 bg-[#FDFDFB] border-t border-[#E6E6E6] space-y-3">
              <div className="bg-[#F8F8F6] rounded-2xl p-3 border border-[#E6E6E6]">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-[#5A5A40]/10 flex items-center justify-center text-[#5A5A40] font-black text-xs shrink-0">
                    <span>{
                      (() => {
                        const dName = (profile?.displayName && profile.displayName !== 'Utilisateur')
                          ? profile.displayName
                          : (profile?.name && profile.name !== 'Utilisateur')
                            ? profile.name
                            : (profile?.email || 'Utilisateur');
                        return dName.includes('@')
                          ? dName.slice(0, 2).toUpperCase()
                          : dName.split(' ').map((n: string) => n[0]).filter(Boolean).join('').toUpperCase().slice(0, 2) || 'U';
                      })()
                    }</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1">
                      <p className="text-xs font-black text-[#1A1A19] truncate"><span>{
                        (profile?.displayName && profile.displayName !== 'Utilisateur')
                          ? profile.displayName
                          : (profile?.name && profile.name !== 'Utilisateur')
                            ? profile.name
                            : (profile?.email || 'Utilisateur')
                      }</span></p>
                      <BadgeCheck className="w-3 h-3 text-blue-500 shrink-0" />
                    </div>
                    <p className="text-[9px] font-bold text-[#8E9299] uppercase tracking-wider">
                      <span>{userRole ? t(`team.roles.${userRole}.title`) : ''}</span>
                    </p>
                  </div>
                </div>
                
                <div className="h-px bg-[#E6E6E6] mb-2" />

                <div className="space-y-1">
                  <button
                    onClick={() => { setActiveTab('settings'); onClose(); }}
                    className="w-full flex items-center gap-3 px-2 py-2 rounded-lg text-[11px] font-bold text-[#5A5A40] hover:bg-white transition-all group"
                  >
                    <User className="w-4 h-4 text-[#8E9299] group-hover:text-[#5A5A40]" />
                    <span>{t('common.profile')}</span>
                  </button>
                  <button
                    onClick={() => setShowLogoutConfirm(true)}
                    className="w-full flex items-center gap-3 px-2 py-2 rounded-lg text-xs font-semibold text-red-500 hover:bg-red-50 transition-all group"
                  >
                    <Power className="w-4 h-4 text-red-500 group-hover:scale-110 transition-transform" />
                    <span>{t('common.logout')}</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export default function Shell({
  children,
  activeTab: customActiveTab,
  setActiveTab: customSetActiveTab
}: {
  children: React.ReactNode;
  activeTab?: string;
  setActiveTab?: (tab: string) => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();

  const currentTab = location.pathname.replace(/^\//, '').split('/')[0] || 'dashboard';
  const activeTab = customActiveTab || currentTab;

  const setActiveTab = customSetActiveTab || ((tab: string) => {
    navigate(`/${tab}`);
  });

  const { user, logout, isAdmin, profile } = useAuth();
  const { currentOrg, userRole, memberships, setOrgId } = useOrganization();
  const { notifications, unreadCount, markAsRead, deleteNotification } = useNotifications();
  const { t } = useTranslation();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = React.useState(false);

  const displayName = (profile?.displayName && profile.displayName !== 'Utilisateur')
    ? profile.displayName
    : (profile?.name && profile.name !== 'Utilisateur')
      ? profile.name
      : (user?.displayName && user.displayName !== 'Utilisateur')
        ? user.displayName
        : (user?.email || profile?.email || 'Utilisateur');

  const initials = displayName.includes('@')
    ? displayName.slice(0, 2).toUpperCase()
    : displayName.split(' ').map((n: string) => n[0]).filter(Boolean).join('').toUpperCase().slice(0, 2) || 'U';

  const baseTabs = [
    { id: 'dashboard', label: t('nav.dashboard'), icon: BarChart2, roles: ['owner', 'admin'] },
    { id: 'pos', label: t('nav.pos'), icon: ShoppingCart, roles: ['owner', 'admin'] },
    { id: 'inventory', label: t('nav.inventory'), icon: Package, roles: ['owner', 'admin'] },
    { id: 'expenses', label: t('nav.expenses'), icon: Wallet, roles: ['owner', 'admin'] },
    { id: 'sales', label: t('nav.sales'), icon: CreditCard, roles: ['owner', 'admin'] },
    { id: 'credits', label: t('nav.credits'), icon: User, roles: ['owner', 'admin'] },
    { id: 'subscription', label: t('nav.subscription'), icon: Zap, roles: ['owner'] },
    { id: 'settings', label: t('nav.settings', 'Paramètres'), icon: Settings, roles: ['owner', 'admin'] },
  ].filter(tab => tab.roles.includes(userRole || ''));

  if (isAdmin) {
    baseTabs.push({ id: 'admin', label: t('nav.admin', 'Administration'), icon: ShieldCheck, roles: ['owner', 'admin'] });
  }

  const tabs = baseTabs;

  return (
    <div className="flex h-screen bg-[#F5F5F0] overflow-hidden">
      <NotificationPanel 
        isOpen={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        unreadCount={unreadCount}
        markAsRead={markAsRead}
        deleteNotification={deleteNotification}
      />
      <AnaAI />
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 bg-white border-right border-[#E6E6E6] py-8 px-4">
        <div className="px-4 mb-8">
          <div className="flex items-center justify-between mb-4">
            <Logo />
            {isAdmin && (
              <span className="bg-emerald-100 text-emerald-700 text-[8px] font-bold px-2 py-0.5 rounded-full uppercase tracking-widest ml-2">
                {t('common.admin')}
              </span>
            )}
          </div>
          <div className="p-3 bg-[#F5F5F0] rounded-2xl border border-[#E6E6E6]">
            <p className="text-[10px] text-[#8E9299] font-bold uppercase tracking-widest mb-1.5 flex items-center justify-between">
              <span>{t('common.organization')}</span>
              {memberships.length > 1 && (
                <span className="text-[8px] bg-[#5A5A40]/10 text-[#5A5A40] px-1.5 py-0.5 rounded font-black uppercase tracking-normal">
                  {memberships.length} Shops
                </span>
              )}
            </p>
            <select
              value={currentOrg?.id || ''}
              onChange={(e) => setOrgId(e.target.value)}
              className="w-full bg-transparent text-xs font-sans font-bold text-[#5A5A40] border border-[#E6E6E6] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#5A5A40] p-1.5 bg-white cursor-pointer"
            >
              {memberships.map((m) => (
                <option key={m.id} value={m.id} className="font-sans font-medium text-black">
                  {m.name} ({t(`team.roles.${m.role}.title`)})
                </option>
              ))}
              <option value="" className="font-sans font-bold text-[#5A5A40]">
                + {t('onboarding.create_new_shop') || 'Créer une boutique'}
              </option>
            </select>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto no-scrollbar">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all group",
                activeTab === tab.id 
                  ? "bg-[#5A5A40] text-white" 
                  : "text-[#8E9299] hover:bg-[#F5F5F0] hover:text-[#1A1A1A]"
              )}
            >
              <tab.icon className={cn("w-5 h-5", activeTab === tab.id ? "text-white" : "text-[#8E9299] group-hover:text-[#1A1A1A]")} />
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="mt-auto space-y-3 pt-4 border-t border-[#E6E6E6]">
          <button
            onClick={() => setNotifOpen(!notifOpen)}
            className={cn(
              "w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium transition-all relative group",
              notifOpen ? "bg-[#F5F5F0] text-[#1A1A1A]" : "text-[#8E9299] hover:bg-[#F5F5F0] hover:text-[#1A1A1A]"
            )}
          >
            <div className="flex items-center gap-3">
              <Bell className="w-5 h-5" />
              <span>{t('notifications.title')}</span>
            </div>
            {unreadCount > 0 && (
              <span className="w-5 h-5 bg-[#D14D45] text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white">
                {unreadCount}
              </span>
            )}
          </button>
          
          <div className="bg-[#F8F8F6] rounded-2xl p-3 border border-[#E6E6E6]">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-9 h-9 rounded-xl bg-[#5A5A40]/10 flex items-center justify-center text-[#5A5A40] font-black text-xs shrink-0">
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <p className="text-xs font-black text-[#1A1A19] truncate">{displayName}</p>
                  <BadgeCheck className="w-3 h-3 text-blue-500 shrink-0" />
                </div>
                <p className="text-[9px] font-bold text-[#8E9299] uppercase tracking-wider">
                  {userRole ? t(`team.roles.${userRole}.title`) : ''}
                </p>
              </div>
            </div>
            
            <div className="h-px bg-[#E6E6E6] mb-2" />

            <div className="space-y-1">
              <button
                onClick={() => setActiveTab('settings')}
                className="w-full flex items-center gap-3 px-2 py-2 rounded-lg text-[11px] font-bold text-[#5A5A40] hover:bg-white transition-all group"
              >
                <User className="w-4 h-4 text-[#8E9299] group-hover:text-[#5A5A40]" />
                {t('common.profile')}
              </button>
              <button
                onClick={() => setShowLogoutConfirm(true)}
                className="w-full flex items-center gap-3 px-2 py-2 rounded-lg text-xs font-semibold text-red-500 hover:bg-red-50 transition-all group"
              >
                <Power className="w-4 h-4 text-red-500 group-hover:scale-110 transition-transform" />
                <span>{t('common.logout')}</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Logout Confirmation Modal */}
      <LogoutConfirmModal 
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={logout}
        t={t}
      />

      {/* Mobile Shell */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Mobile Header */}
        <header className="lg:hidden flex items-center justify-between p-4 bg-white border-b border-[#E6E6E6] sticky top-0 z-40">
          <div className="flex items-center gap-3">
            {activeTab !== 'dashboard' && (
              <button 
                onClick={() => setActiveTab('dashboard')}
                className="p-2 hover:bg-[#F5F5F0] rounded-full transition-all"
              >
                <ArrowLeft className="w-5 h-5 text-[#5A5A40]" />
              </button>
            )}
            <Logo className="scale-75 origin-left" />
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />

            <button 
              onClick={() => setNotifOpen(!notifOpen)}
              className="p-2 bg-[#F5F5F0] rounded-xl text-[#5A5A40] relative"
            >
              <Bell className="w-6 h-6" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#D14D45] text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white">
                  {unreadCount}
                </span>
              )}
            </button>
            
            <button 
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 bg-[#F5F5F0] rounded-xl text-[#5A5A40]"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        <MobileDrawer 
          isOpen={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          tabs={tabs}
          currentOrg={currentOrg}
          profile={profile}
          userRole={userRole}
          setShowLogoutConfirm={setShowLogoutConfirm}
          t={t}
          memberships={memberships}
          setOrgId={setOrgId}
        />

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-10 no-scrollbar pb-24 lg:pb-10 relative">
          {activeTab !== 'dashboard' && (
            <div className="hidden md:block mb-8">
              <button 
                onClick={() => setActiveTab('dashboard')}
                className="group flex items-center gap-2 text-[#8E9299] hover:text-[#5A5A40] transition-all"
              >
                <ArrowLeft className="w-5 h-5 transition-transform group-hover:-translate-x-1" />
                <span className="text-[10px] font-bold uppercase tracking-widest">{t('common.back_to_dashboard')}</span>
              </button>
            </div>
          )}
          <div className={cn(activeTab !== 'dashboard' && "mt-4 md:mt-0")}>
            {children}
          </div>
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-md border-t border-[#E6E6E6] px-6 py-3 flex items-center justify-between z-40">
          {tabs.slice(0, 4).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex flex-col items-center gap-1 transition-all duration-300",
                activeTab === tab.id ? "text-[#5A5A40]" : "text-[#8E9299]"
              )}
            >
              <div className={cn(
                "p-2 rounded-xl transition-all",
                activeTab === tab.id ? "bg-[#5A5A40]/10" : "bg-transparent"
              )}>
                <tab.icon className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest leading-none">
                {tab.id === 'dashboard' ? 'Home' : tab.label.split(' ')[0]}
              </span>
              {activeTab === tab.id && (
                <motion.div 
                  layoutId="activeTabIndicator"
                  className="w-1 h-1 bg-[#5A5A40] rounded-full mt-1"
                />
              )}
            </button>
          ))}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center gap-1 text-[#8E9299]"
          >
            <div className="p-2 rounded-xl">
              <Menu className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-widest leading-none">Menu</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
