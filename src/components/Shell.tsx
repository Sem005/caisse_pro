import React from 'react';
import { ShoppingCart, Package, BarChart2, CreditCard, Settings, LogOut, User, Menu, X, Zap, ArrowLeft } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useOrganization } from '../hooks/useOrganization';
import { cn } from '../lib/utils';
import ConnectivityStatus from './ConnectivityStatus';

import Logo from './Logo';

export default function Shell({ children, activeTab, setActiveTab }: { children: React.ReactNode, activeTab: string, setActiveTab: (tab: string) => void }) {
  const { logout, user, isAdmin } = useAuth();
  const { currentOrg, userRole } = useOrganization();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const tabs = [
    { id: 'dashboard', label: 'Tableau de bord', icon: BarChart2, roles: ['owner', 'analyst'] },
    { id: 'pos', label: 'Caisse', icon: ShoppingCart, roles: ['owner', 'cashier', 'inventory_manager'] },
    { id: 'inventory', label: 'Stock', icon: Package, roles: ['owner', 'inventory_manager', 'cashier', 'analyst'] },
    { id: 'sales', label: 'Historique', icon: CreditCard, roles: ['owner', 'cashier', 'analyst'] },
    { id: 'credits', label: 'Crédits', icon: User, roles: ['owner', 'cashier'] },
    { id: 'subscription', label: 'Abonnement', icon: Zap, roles: ['owner'] },
    { id: 'settings', label: 'Paramètres', icon: Settings, roles: ['owner', 'cashier', 'inventory_manager', 'analyst'] },
  ].filter(tab => tab.roles.includes(userRole || 'owner'));

  return (
    <div className="flex h-screen bg-[#F5F5F0] overflow-hidden">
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
        <header className="md:hidden flex items-center justify-between p-4 bg-white border-b border-[#E6E6E6]">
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
            <div className="scale-75 origin-right">
              <ConnectivityStatus />
            </div>
          </div>
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
            {mobileMenuOpen ? <X /> : <Menu />}
          </button>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden absolute inset-0 z-50 bg-white p-4">
            <div className="flex justify-between items-center mb-8">
              <h1 className="text-2xl font-serif font-bold text-[#5A5A40]">Menu</h1>
              <button onClick={() => setMobileMenuOpen(false)}><X /></button>
            </div>
            <nav className="space-y-2">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => { setActiveTab(tab.id); setMobileMenuOpen(false); }}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-4 rounded-xl text-lg font-medium",
                    activeTab === tab.id ? "bg-[#5A5A40] text-white" : "text-[#8E9299]"
                  )}
                >
                  <tab.icon />
                  {tab.label}
                </button>
              ))}
              <button
                onClick={() => logout()}
                className="w-full flex items-center gap-3 px-4 py-4 rounded-xl text-lg font-medium text-red-500"
              >
                <LogOut />
                Déconnexion
              </button>
            </nav>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8 lg:p-12 relative">
          {activeTab !== 'dashboard' && (
            <button 
              onClick={() => setActiveTab('dashboard')}
              className="hidden md:flex absolute top-8 lg:top-12 left-4 md:left-2 group items-center gap-2 text-[#8E9299] hover:text-[#5A5A40] transition-all"
            >
              <ArrowLeft className="w-5 h-5 transition-transform group-hover:-translate-x-1" />
              <span className="text-[10px] font-bold uppercase tracking-widest">Retour</span>
            </button>
          )}
          <div className={cn(activeTab !== 'dashboard' && "mt-12 md:mt-0")}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
