import React from 'react';
import { ShoppingCart, Package, BarChart2, CreditCard, Settings, LogOut, User, Menu, X, Zap, ArrowLeft, Wallet, Bell, Trash2, Check } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useOrganization } from '../hooks/useOrganization';
import { useNotifications } from '../hooks/useNotifications';
import { cn } from '../lib/utils';
import ConnectivityStatus from './ConnectivityStatus';
import { motion, AnimatePresence } from 'motion/react';
import { Toaster } from 'sonner';
import NotificationPanel from './NotificationPanel';

import Logo from './Logo';

export default function Shell({ children, activeTab, setActiveTab }: { children: React.ReactNode, activeTab: string, setActiveTab: (tab: string) => void }) {
  const { logout, user, isAdmin } = useAuth();
  const { currentOrg, userRole } = useOrganization();
  const { notifications, unreadCount, markAsRead, deleteNotification } = useNotifications();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);

  const tabs = [
    { id: 'dashboard', label: 'Tableau de bord', icon: BarChart2, roles: ['owner', 'analyst'] },
    { id: 'pos', label: 'Caisse', icon: ShoppingCart, roles: ['owner', 'cashier', 'inventory_manager'] },
    { id: 'inventory', label: 'Stock', icon: Package, roles: ['owner', 'inventory_manager', 'cashier', 'analyst'] },
    { id: 'expenses', label: 'Charges', icon: Wallet, roles: ['owner', 'inventory_manager', 'analyst'] },
    { id: 'sales', label: 'Historique', icon: CreditCard, roles: ['owner', 'cashier', 'analyst'] },
    { id: 'credits', label: 'Crédits', icon: User, roles: ['owner', 'cashier'] },
    { id: 'subscription', label: 'Abonnement', icon: Zap, roles: ['owner'] },
    { id: 'settings', label: 'Paramètres', icon: Settings, roles: ['owner', 'cashier', 'inventory_manager', 'analyst'] },
  ].filter(tab => tab.roles.includes(userRole || 'owner'));

  return (
    <div className="flex h-screen bg-[#F5F5F0] overflow-hidden">
      <Toaster position="top-right" richColors />
      <NotificationPanel 
        isOpen={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        unreadCount={unreadCount}
        markAsRead={markAsRead}
        deleteNotification={deleteNotification}
      />
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-white border-right border-[#E6E6E6] py-8 px-4">
        <div className="px-4 mb-8">
          <div className="flex items-center justify-between mb-4">
            <Logo />
            {isAdmin && (
              <span className="bg-emerald-100 text-emerald-700 text-[8px] font-bold px-2 py-0.5 rounded-full uppercase tracking-widest ml-2">
                Admin
              </span>
            )}
          </div>
          <div className="p-3 bg-[#F5F5F0] rounded-2xl border border-[#E6E6E6]">
            <p className="text-[10px] text-[#8E9299] font-bold uppercase tracking-widest mb-1">
              Organisation
            </p>
            <p className="text-xs font-serif font-bold text-[#5A5A40] truncate">
              {currentOrg?.name || 'Ma Boutique'}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all group",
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

        <div className="mt-auto space-y-4 pt-8 border-t border-[#E6E6E6]">
          <button
            onClick={() => setNotifOpen(!notifOpen)}
            className={cn(
              "w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-all relative group",
              notifOpen ? "bg-[#F5F5F0] text-[#1A1A1A]" : "text-[#8E9299] hover:bg-[#F5F5F0] hover:text-[#1A1A1A]"
            )}
          >
            <div className="flex items-center gap-3">
              <Bell className="w-5 h-5" />
              <span>Notifications</span>
            </div>
            {unreadCount > 0 && (
              <span className="w-5 h-5 bg-[#D14D45] text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white">
                {unreadCount}
              </span>
            )}
          </button>
          
          <ConnectivityStatus />
          <button
            onClick={() => logout()}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 transition-all"
          >
            <LogOut className="w-5 h-5" />
            Déconnexion
          </button>
        </div>
      </aside>

      {/* Mobile Shell */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between p-4 bg-white border-b border-[#E6E6E6] sticky top-0 z-40">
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
            
            <div className="scale-75 origin-right">
              <ConnectivityStatus />
            </div>
            <button 
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 bg-[#F5F5F0] rounded-xl text-[#5A5A40]"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <>
              {/* Overlay */}
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileMenuOpen(false)}
                className="md:hidden fixed inset-0 z-[60] bg-[#141414]/40 backdrop-blur-sm"
              />
              
              {/* Drawer Content */}
              <motion.div 
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className="md:hidden fixed right-0 top-0 bottom-0 w-[80%] z-[70] bg-white shadow-2xl flex flex-col"
              >
                <div className="p-6 border-b border-[#E6E6E6] flex justify-between items-center bg-[#FDFDFB]">
                  <div>
                    <h2 className="text-xl font-serif font-bold text-[#1A1A19]">Menu</h2>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">Navigation rapide</p>
                  </div>
                  <button 
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-2 bg-[#F5F5F0] rounded-full"
                  >
                    <X className="w-5 h-5 text-[#8E9299]" />
                  </button>
                </div>

                <nav className="flex-1 overflow-y-auto p-4 space-y-2">
                  <div className="px-4 py-6 mb-4 bg-[#F5F5F0] rounded-3xl border border-[#E6E6E6]">
                    <p className="text-[10px] text-[#8E9299] font-bold uppercase tracking-widest mb-1">
                      Organisation
                    </p>
                    <p className="text-base font-serif font-bold text-[#5A5A40]">
                      {currentOrg?.name || 'Ma Boutique'}
                    </p>
                  </div>

                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => { setActiveTab(tab.id); setMobileMenuOpen(false); }}
                      className={cn(
                        "w-full flex items-center gap-4 px-6 py-4 rounded-2xl text-base font-bold transition-all active:scale-[0.98]",
                        activeTab === tab.id 
                          ? "bg-[#5A5A40] text-white shadow-lg shadow-[#5A5A40]/20" 
                          : "text-[#8E9299] hover:bg-[#F5F5F0]"
                      )}
                    >
                      <tab.icon className={cn("w-6 h-6", activeTab === tab.id ? "text-white" : "text-[#5A5A40]")} />
                      {tab.label}
                    </button>
                  ))}
                </nav>

                <div className="p-6 bg-[#FDFDFB] border-t border-[#E6E6E6] space-y-4">
                  <button
                    onClick={() => logout()}
                    className="w-full flex items-center justify-center gap-3 px-6 py-4 rounded-2xl text-base font-bold text-red-500 bg-red-50 hover:bg-red-100 transition-all active:scale-[0.98]"
                  >
                    <LogOut className="w-5 h-5" />
                    Déconnexion
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8 lg:p-12 no-scrollbar">
          {activeTab !== 'dashboard' && (
            <div className="hidden md:block mb-8">
              <button 
                onClick={() => setActiveTab('dashboard')}
                className="group flex items-center gap-2 text-[#8E9299] hover:text-[#5A5A40] transition-all"
              >
                <ArrowLeft className="w-5 h-5 transition-transform group-hover:-translate-x-1" />
                <span className="text-[10px] font-bold uppercase tracking-widest">Retour au tableau de bord</span>
              </button>
            </div>
          )}
          <div className={cn(activeTab !== 'dashboard' && "mt-12 md:mt-0")}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
