import React from 'react';
import { ShoppingCart, Package, BarChart2, CreditCard, Settings, LogOut, User, Menu, X, Zap } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useOrganization } from '../hooks/useOrganization';
import { cn } from '../lib/utils';

export default function Shell({ children, activeTab, setActiveTab }: { children: React.ReactNode, activeTab: string, setActiveTab: (tab: string) => void }) {
  const { logout, user, isAdmin } = useAuth();
  const { currentOrg } = useOrganization();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const tabs = [
    { id: 'dashboard', label: 'Tableau de bord', icon: BarChart2 },
    { id: 'pos', label: 'Caisse', icon: ShoppingCart },
    { id: 'inventory', label: 'Stock', icon: Package },
    { id: 'sales', label: 'Historique', icon: CreditCard },
    { id: 'credits', label: 'Crédits', icon: User },
    { id: 'subscription', label: 'Abonnement', icon: Zap },
    { id: 'settings', label: 'Paramètres', icon: Settings },
  ];

  return (
    <div className="flex h-screen bg-[#F5F5F0] overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-white border-right border-[#E6E6E6] py-8 px-4">
        <div className="px-4 mb-8">
          <div className="flex items-center justify-between mb-1">
            <h1 className="text-2xl font-serif font-bold text-[#5A5A40]">Caisse Pro</h1>
            {isAdmin && (
              <span className="bg-emerald-100 text-emerald-700 text-[8px] font-bold px-2 py-0.5 rounded-full uppercase tracking-widest">
                Admin
              </span>
            )}
          </div>
          <p className="text-xs text-[#8E9299] font-medium tracking-widest uppercase">
            {currentOrg?.name || 'Ma Boutique'}
          </p>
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

        <div className="mt-auto pt-8 border-t border-[#E6E6E6]">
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
          <h1 className="text-xl font-serif font-bold text-[#5A5A40]">Caisse Pro</h1>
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
        <main className="flex-1 overflow-y-auto p-4 md:p-8 lg:p-12">
          {children}
        </main>
      </div>
    </div>
  );
}
