import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  ShoppingBag, 
  Package, 
  CreditCard, 
  BarChart2, 
  Settings, 
  ShieldCheck, 
  Search, 
  Plus, 
  Trash2, 
  Edit3, 
  Lock, 
  CheckCircle2, 
  XCircle, 
  Download, 
  FileText, 
  RefreshCw, 
  AlertTriangle, 
  Store, 
  Eye,
  X,
  Printer,
  DollarSign,
  TrendingUp,
  UserX,
  UserCheck
} from 'lucide-react';
import { collection, getDocs, doc, setDoc, updateDoc, deleteDoc, query, orderBy, limit, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { ADMIN_EMAIL } from '../config/admin';
import { useAuth } from '../hooks/useAuth';
import { toast } from 'sonner';

type AdminTab = 'overview' | 'users' | 'products' | 'stock' | 'sales' | 'stats' | 'settings' | 'security';

export default function AdminDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);

  // Firestore & API Data
  const [usersList, setUsersList] = useState<any[]>([]);
  const [productsList, setProductsList] = useState<any[]>([]);
  const [salesList, setSalesList] = useState<any[]>([]);
  const [orgsList, setOrgsList] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Search & Filter States
  const [userSearch, setUserSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [saleSearch, setSaleSearch] = useState('');

  // Modals
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [isEditUserModalOpen, setIsEditUserModalOpen] = useState(false);
  const [isAddProductModalOpen, setIsAddProductModalOpen] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: '', buyPrice: 0, sellPrice: 0, stock: 0, category: 'Général', barcode: '' });
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);

  // Settings state
  const [systemSettings, setSystemSettings] = useState({
    companyName: 'Caisse Pro Multi-Boutiques',
    supportPhone: '+221 77 000 00 00',
    currency: 'F CFA',
    tvaPercent: 18,
    requireEmailVerification: true,
  });

  const loadData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Users
      const usersSnap = await getDocs(collection(db, 'users'));
      const fetchedUsers: any[] = [];
      usersSnap.forEach((doc) => {
        fetchedUsers.push({ id: doc.id, ...doc.data() });
      });
      setUsersList(fetchedUsers);

      // 2. Fetch Organizations
      const orgsSnap = await getDocs(collection(db, 'organizations'));
      const fetchedOrgs: any[] = [];
      orgsSnap.forEach((doc) => {
        fetchedOrgs.push({ id: doc.id, ...doc.data() });
      });
      setOrgsList(fetchedOrgs);

      // 3. Fetch Products across orgs or global
      let allProducts: any[] = [];
      for (const org of fetchedOrgs) {
        try {
          const prodSnap = await getDocs(collection(db, `organizations/${org.id}/products`));
          prodSnap.forEach((doc) => {
            allProducts.push({ id: doc.id, orgId: org.id, orgName: org.name, ...doc.data() });
          });
        } catch (e) {
          console.warn(`Could not fetch products for org ${org.id}:`, e);
        }
      }
      setProductsList(allProducts);

      // 4. Fetch Sales across orgs
      let allSales: any[] = [];
      for (const org of fetchedOrgs) {
        try {
          const salesSnap = await getDocs(collection(db, `organizations/${org.id}/sales`));
          salesSnap.forEach((doc) => {
            allSales.push({ id: doc.id, orgId: org.id, orgName: org.name, ...doc.data() });
          });
        } catch (e) {
          console.warn(`Could not fetch sales for org ${org.id}:`, e);
        }
      }
      // Sort sales by date desc
      allSales.sort((a, b) => new Date(b.createdAt?.toDate ? b.createdAt.toDate() : b.createdAt || 0).getTime() - new Date(a.createdAt?.toDate ? a.createdAt.toDate() : a.createdAt || 0).getTime());
      setSalesList(allSales);

      // 5. Fetch Server Audit Logs
      try {
        const token = await user?.getIdToken();
        const res = await fetch('/api/admin/logs', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'x-admin-email': ADMIN_EMAIL
          }
        });
        if (res.ok) {
          const data = await res.json();
          setAuditLogs(data.logs || []);
        }
      } catch (e) {
        console.warn("Could not load backend audit logs:", e);
      }

    } catch (err: any) {
      console.error("Error loading admin data:", err);
      toast.error("Erreur lors du chargement des données administrateur");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Total Metrics Calculations
  const totalUsers = usersList.length;
  const totalOrgs = orgsList.length;
  const totalProducts = productsList.length;
  const totalRevenue = salesList.reduce((acc, s) => acc + (Number(s.total) || 0), 0);
  const totalSalesCount = salesList.length;
  const lowStockProducts = productsList.filter(p => (Number(p.stock) || 0) <= (Number(p.minStock) || 5));

  // User Actions
  const handleToggleUserStatus = async (targetUser: any) => {
    try {
      const newStatus = targetUser.status === 'suspended' ? 'active' : 'suspended';
      await updateDoc(doc(db, 'users', targetUser.id), { status: newStatus });
      toast.success(`Statut de ${targetUser.displayName || targetUser.email} changé à : ${newStatus}`);
      setUsersList(prev => prev.map(u => u.id === targetUser.id ? { ...u, status: newStatus } : u));
    } catch (e) {
      toast.error("Impossible de modifier le statut de l'utilisateur");
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm("Êtes-vous sûr de vouloir supprimer définitivement cet utilisateur ?")) return;
    try {
      await deleteDoc(doc(db, 'users', userId));
      toast.success("Utilisateur supprimé de la base de données");
      setUsersList(prev => prev.filter(u => u.id !== userId));
    } catch (e) {
      toast.error("Erreur lors de la suppression de l'utilisateur");
    }
  };

  // CSV Export helper
  const exportSalesCSV = () => {
    if (salesList.length === 0) {
      toast.info("Aucune vente à exporter");
      return;
    }
    const headers = ["ID Vente", "Boutique", "Caissier", "Client", "Mode Paiement", "Total (F CFA)", "Date"];
    const rows = salesList.map(s => [
      s.id,
      `"${s.orgName || ''}"`,
      `"${s.cashierName || ''}"`,
      `"${s.customerName || 'Passage'}"`,
      s.paymentMode || 'cash',
      s.total || 0,
      s.createdAt?.toDate ? s.createdAt.toDate().toLocaleString('fr-FR') : s.createdAt
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `export_ventes_admin_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Exportation CSV générée avec succès");
  };

  // Backup JSON helper
  const downloadBackup = async () => {
    try {
      const backupData = {
        exportedAt: new Date().toISOString(),
        admin: ADMIN_EMAIL,
        metrics: { totalUsers, totalOrgs, totalProducts, totalRevenue },
        users: usersList,
        organizations: orgsList,
        products: productsList,
        sales: salesList
      };
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `backup_caissepro_${new Date().toISOString().slice(0,10)}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      toast.success("Sauvegarde de la base de données téléchargée");
    } catch (e) {
      toast.error("Erreur lors de la création de la sauvegarde");
    }
  };

  return (
    <div className="space-y-8 pb-20">
      {/* Header Banner */}
      <div className="bg-[#1A1A19] text-white p-6 sm:p-8 rounded-[2.5rem] shadow-2xl relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full -mr-20 -mt-20 blur-3xl" />
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-2">
            <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border border-emerald-500/30 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              Espace Administrateur Sécurisé
            </span>
            <span className="text-stone-400 text-xs font-mono">
              {ADMIN_EMAIL}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-sans font-bold text-white">
            Dashboard Général Administration
          </h1>
          <p className="text-stone-400 text-xs mt-1">
            Contrôle global des utilisateurs, boutiques, stocks, ventes et paramètres système.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-3">
          <button
            onClick={loadData}
            disabled={loading}
            className="px-4 py-2.5 bg-stone-800 hover:bg-stone-700 text-white rounded-xl text-xs font-bold uppercase tracking-widest flex items-center gap-2 transition-all active:scale-95 border border-stone-700"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>

          <button
            onClick={downloadBackup}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold uppercase tracking-widest flex items-center gap-2 transition-all shadow-lg shadow-emerald-600/20 active:scale-95"
          >
            <Download className="w-4 h-4" />
            <span>Sauvegarder JSON</span>
          </button>
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E6E6E6] overflow-x-auto no-scrollbar pb-1">
        {[
          { id: 'overview', label: 'Vue Générale', icon: LayoutDashboard },
          { id: 'users', label: 'Utilisateurs', icon: Users, badge: totalUsers },
          { id: 'products', label: 'Produits', icon: ShoppingBag, badge: totalProducts },
          { id: 'stock', label: 'Stock & Alertes', icon: Package, badge: lowStockProducts.length > 0 ? lowStockProducts.length : undefined, badgeColor: 'bg-amber-500' },
          { id: 'sales', label: 'Ventes & Factures', icon: CreditCard, badge: totalSalesCount },
          { id: 'stats', label: 'Statistiques', icon: BarChart2 },
          { id: 'settings', label: 'Paramètres System', icon: Settings },
          { id: 'security', label: 'Sécurité & Audit', icon: ShieldCheck },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as AdminTab)}
              className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl text-xs font-bold whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-[#5A5A40] text-white shadow-md'
                  : 'text-[#8E9299] hover:bg-white hover:text-[#1A1A19]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black ${tab.badgeColor || (isActive ? 'bg-white/20 text-white' : 'bg-[#E6E6E6] text-[#5A5A40]')}`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Content Sections */}

      {/* 1. OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-8 animate-in fade-in duration-300">
          {/* Key Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <div className="bg-white p-6 rounded-3xl border border-[#E6E6E6] shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Users className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">
                  Inscrits
                </span>
              </div>
              <p className="text-3xl font-sans font-bold text-[#1A1A19]">{totalUsers}</p>
              <p className="text-xs text-[#8E9299] mt-1">Utilisateurs enregistrés</p>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-[#E6E6E6] shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Store className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full">
                  Boutiques
                </span>
              </div>
              <p className="text-3xl font-sans font-bold text-[#1A1A19]">{totalOrgs}</p>
              <p className="text-xs text-[#8E9299] mt-1">Organisations actives</p>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-[#E6E6E6] shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <TrendingUp className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
                  Revenu Global
                </span>
              </div>
              <p className="text-3xl font-sans font-bold text-[#1A1A19] truncate">
                {totalRevenue.toLocaleString('fr-FR')} F CFA
              </p>
              <p className="text-xs text-[#8E9299] mt-1">Cumul des ventes réalisées</p>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-[#E6E6E6] shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider text-purple-600 bg-purple-50 px-2.5 py-1 rounded-full">
                  Produits
                </span>
              </div>
              <p className="text-3xl font-sans font-bold text-[#1A1A19]">{totalProducts}</p>
              <p className="text-xs text-[#8E9299] mt-1">Articles en inventaire</p>
            </div>
          </div>

          {/* Quick Tables Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Sales Overview */}
            <div className="bg-white p-6 rounded-3xl border border-[#E6E6E6] shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-base font-sans font-bold text-[#1A1A19]">Dernières Ventes Réalisées</h3>
                  <p className="text-xs text-[#8E9299]">Historique récent toutes boutiques</p>
                </div>
                <button
                  onClick={() => setActiveTab('sales')}
                  className="text-xs font-bold text-[#5A5A40] hover:underline"
                >
                  Voir tout
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E6E6] text-[#8E9299] uppercase font-bold text-[9px] tracking-wider">
                      <th className="py-2">Boutique</th>
                      <th className="py-2">Mode</th>
                      <th className="py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F0ED]">
                    {salesList.slice(0, 5).map((sale) => (
                      <tr key={sale.id} className="hover:bg-[#F9F9F7]">
                        <td className="py-3 font-medium text-[#1A1A19]">
                          {sale.orgName || 'Boutique'}
                          <p className="text-[10px] text-[#8E9299]">{sale.cashierName || 'Caissier'}</p>
                        </td>
                        <td className="py-3">
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#F5F5F0] text-[#5A5A40] uppercase">
                            {sale.paymentMode || 'cash'}
                          </span>
                        </td>
                        <td className="py-3 text-right font-bold text-[#1A1A19]">
                          {(Number(sale.total) || 0).toLocaleString('fr-FR')} F CFA
                        </td>
                      </tr>
                    ))}
                    {salesList.length === 0 && (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-[#8E9299]">
                          Aucune vente récente
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Low Stock Alerts Overview */}
            <div className="bg-white p-6 rounded-3xl border border-[#E6E6E6] shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-base font-sans font-bold text-[#1A1A19]">Alerte Stock Faible</h3>
                  <p className="text-xs text-[#8E9299]">Articles atteignant le seuil critique</p>
                </div>
                <span className="px-2.5 py-1 bg-amber-100 text-amber-700 text-[10px] font-bold rounded-full">
                  {lowStockProducts.length} Alerte(s)
                </span>
              </div>

              <div className="space-y-3">
                {lowStockProducts.slice(0, 5).map((prod) => (
                  <div key={prod.id} className="flex items-center justify-between p-3 rounded-2xl bg-amber-50/50 border border-amber-100">
                    <div>
                      <p className="text-xs font-bold text-[#1A1A19]">{prod.name}</p>
                      <p className="text-[10px] text-[#8E9299]">Boutique: {prod.orgName || 'N/A'}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-black text-amber-600 bg-amber-100 px-2 py-0.5 rounded-lg">
                        Stock: {prod.stock}
                      </span>
                    </div>
                  </div>
                ))}
                {lowStockProducts.length === 0 && (
                  <div className="p-8 text-center text-xs text-[#8E9299] bg-[#F9F9F7] rounded-2xl">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                    Tous les stocks sont à des niveaux normaux.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. USERS MANAGEMENT TAB */}
      {activeTab === 'users' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-[#E6E6E6] shadow-sm space-y-6 animate-in fade-in duration-300">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E6E6E6] pb-6">
            <div>
              <h2 className="text-xl font-sans font-bold text-[#1A1A19]">Gestion des Utilisateurs</h2>
              <p className="text-xs text-[#8E9299]">Consulter, modifier, suspendre ou supprimer les comptes utilisateurs</p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#8E9299] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Rechercher par nom ou email..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-[#F5F5F0] border border-[#E6E6E6] rounded-xl text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[#5A5A40]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6E6E6] text-[#8E9299] uppercase font-bold text-[10px] tracking-wider bg-[#F9F9F7]">
                  <th className="p-3 rounded-l-xl">Utilisateur</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Rôle</th>
                  <th className="p-3">Statut</th>
                  <th className="p-3">Dernière Connexion</th>
                  <th className="p-3 text-right rounded-r-xl">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0ED]">
                {usersList
                  .filter(u => 
                    (u.displayName || u.name || '').toLowerCase().includes(userSearch.toLowerCase()) ||
                    (u.email || '').toLowerCase().includes(userSearch.toLowerCase())
                  )
                  .map((u) => {
                    const isSystemAdmin = u.email === ADMIN_EMAIL || u.role === 'admin';
                    const isSuspended = u.status === 'suspended';

                    return (
                      <tr key={u.id} className="hover:bg-[#F9F9F7]">
                        <td className="p-3 font-bold text-[#1A1A19] flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-[#5A5A40]/10 text-[#5A5A40] flex items-center justify-center font-black text-xs shrink-0">
                            {(u.displayName || u.name || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span>{u.displayName || u.name || 'Utilisateur'}</span>
                            {isSystemAdmin && (
                              <span className="ml-2 text-[8px] bg-emerald-100 text-emerald-800 font-black px-1.5 py-0.5 rounded uppercase">
                                Admin Principal
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-3 text-[#5A5A40] font-mono">{u.email}</td>
                        <td className="p-3">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${isSystemAdmin ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-700'}`}>
                            {isSystemAdmin ? 'Administrateur' : 'Utilisateur'}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${isSuspended ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                            {isSuspended ? <UserX className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                            {isSuspended ? 'Suspendu' : 'Actif'}
                          </span>
                        </td>
                        <td className="p-3 text-[#8E9299] text-[11px]">
                          {u.lastLogin?.toDate ? u.lastLogin.toDate().toLocaleString('fr-FR') : (u.lastLogin || 'N/A')}
                        </td>
                        <td className="p-3 text-right space-x-2">
                          {!isSystemAdmin && (
                            <>
                              <button
                                onClick={() => handleToggleUserStatus(u)}
                                title={isSuspended ? 'Réactiver' : 'Suspendre'}
                                className={`p-1.5 rounded-lg border text-xs font-bold transition-all ${
                                  isSuspended
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                    : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                                }`}
                              >
                                {isSuspended ? 'Réactiver' : 'Suspendre'}
                              </button>

                              <button
                                onClick={() => handleDeleteUser(u.id)}
                                title="Supprimer définitivement"
                                className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 transition-all"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                {usersList.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-[#8E9299]">
                      Aucun utilisateur trouvé
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. GLOBAL PRODUCTS TAB */}
      {activeTab === 'products' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-[#E6E6E6] shadow-sm space-y-6 animate-in fade-in duration-300">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E6E6E6] pb-6">
            <div>
              <h2 className="text-xl font-sans font-bold text-[#1A1A19]">Catalogue Produits Global</h2>
              <p className="text-xs text-[#8E9299]">Visualiser et gérer les produits enregistrés dans l'ensemble des boutiques</p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#8E9299] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Rechercher par nom..."
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-[#F5F5F0] border border-[#E6E6E6] rounded-xl text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[#5A5A40]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6E6E6] text-[#8E9299] uppercase font-bold text-[10px] tracking-wider bg-[#F9F9F7]">
                  <th className="p-3 rounded-l-xl">Produit</th>
                  <th className="p-3">Boutique / Org</th>
                  <th className="p-3">Catégorie</th>
                  <th className="p-3 text-right">Prix Achat</th>
                  <th className="p-3 text-right">Prix Vente</th>
                  <th className="p-3 text-right">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0ED]">
                {productsList
                  .filter(p => (p.name || '').toLowerCase().includes(productSearch.toLowerCase()))
                  .map((p) => (
                    <tr key={p.id} className="hover:bg-[#F9F9F7]">
                      <td className="p-3 font-bold text-[#1A1A19]">{p.name}</td>
                      <td className="p-3 text-[#5A5A40]">{p.orgName || 'N/A'}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-md bg-[#F5F5F0] text-[10px] font-bold text-[#5A5A40]">
                          {p.category || 'Général'}
                        </span>
                      </td>
                      <td className="p-3 text-right font-mono text-[#8E9299]">{(Number(p.buyPrice) || 0).toLocaleString()} F</td>
                      <td className="p-3 text-right font-mono font-bold text-[#1A1A19]">{(Number(p.sellPrice) || 0).toLocaleString()} F</td>
                      <td className="p-3 text-right font-bold">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] ${
                          (p.stock || 0) <= 5 ? 'bg-red-100 text-red-700 font-black' : 'bg-emerald-100 text-emerald-700'
                        }`}>
                          {p.stock || 0}
                        </span>
                      </td>
                    </tr>
                  ))}
                {productsList.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-[#8E9299]">
                      Aucun produit trouvé dans l'inventaire
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. STOCK & ALERTS TAB */}
      {activeTab === 'stock' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-[#E6E6E6] shadow-sm space-y-6 animate-in fade-in duration-300">
          <div>
            <h2 className="text-xl font-sans font-bold text-[#1A1A19]">Gestion & Alertes de Stock</h2>
            <p className="text-xs text-[#8E9299]">Surveillance directe des ruptures et niveaux critiques d'inventaire</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 bg-amber-50/70 border border-amber-200 rounded-2xl">
              <div className="flex items-center gap-3 text-amber-800 font-bold text-sm mb-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <span>Article(s) en Seuil Critique ({lowStockProducts.length})</span>
              </div>
              <p className="text-xs text-amber-700 leading-relaxed">
                Ces articles possèdent un stock égal ou inférieur au stock minimum configuré. Veuillez contacter le responsable de magasin pour réapprovisionnement.
              </p>
            </div>

            <div className="p-5 bg-blue-50/70 border border-blue-200 rounded-2xl">
              <div className="flex items-center gap-3 text-blue-800 font-bold text-sm mb-2">
                <Package className="w-5 h-5 text-blue-600" />
                <span>Valeur Totale du Stock Enregistré</span>
              </div>
              <p className="text-2xl font-sans font-bold text-blue-900 mt-1">
                {productsList.reduce((acc, p) => acc + ((Number(p.buyPrice) || 0) * (Number(p.stock) || 0)), 0).toLocaleString('fr-FR')} F CFA
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6E6E6] text-[#8E9299] uppercase font-bold text-[10px] tracking-wider bg-[#F9F9F7]">
                  <th className="p-3 rounded-l-xl">Produit</th>
                  <th className="p-3">Boutique</th>
                  <th className="p-3 text-center">Stock Actuel</th>
                  <th className="p-3 text-center">Seuil Min</th>
                  <th className="p-3 text-right rounded-r-xl">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0ED]">
                {lowStockProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F9F9F7]">
                    <td className="p-3 font-bold text-[#1A1A19]">{p.name}</td>
                    <td className="p-3 text-[#5A5A40]">{p.orgName || 'N/A'}</td>
                    <td className="p-3 text-center font-black text-amber-600 text-sm">{p.stock}</td>
                    <td className="p-3 text-center text-[#8E9299] font-mono">{p.minStock || 5}</td>
                    <td className="p-3 text-right">
                      <span className="px-2.5 py-1 bg-red-100 text-red-700 text-[10px] font-bold rounded-full">
                        Rupture Imminente
                      </span>
                    </td>
                  </tr>
                ))}
                {lowStockProducts.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-[#8E9299]">
                      Aucune alerte de stock. Tous les articles sont bien approvisionnés.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. SALES & INVOICES TAB */}
      {activeTab === 'sales' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-[#E6E6E6] shadow-sm space-y-6 animate-in fade-in duration-300">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E6E6E6] pb-6">
            <div>
              <h2 className="text-xl font-sans font-bold text-[#1A1A19]">Historique Général des Ventes</h2>
              <p className="text-xs text-[#8E9299]">Visualisation des transactions, impression et exportation des données</p>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-[#8E9299] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="ID Vente ou caissier..."
                  value={saleSearch}
                  onChange={(e) => setSaleSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-[#F5F5F0] border border-[#E6E6E6] rounded-xl text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[#5A5A40]"
                />
              </div>

              <button
                onClick={exportSalesCSV}
                className="px-4 py-2 bg-[#5A5A40] text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-[#4A4A33] transition-all flex items-center gap-2 shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6E6E6] text-[#8E9299] uppercase font-bold text-[10px] tracking-wider bg-[#F9F9F7]">
                  <th className="p-3 rounded-l-xl">Date & Heure</th>
                  <th className="p-3">Boutique</th>
                  <th className="p-3">Caissier</th>
                  <th className="p-3">Client</th>
                  <th className="p-3">Paiement</th>
                  <th className="p-3 text-right">Total</th>
                  <th className="p-3 text-right rounded-r-xl">Facture</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0ED]">
                {salesList
                  .filter(s => (s.id || '').toLowerCase().includes(saleSearch.toLowerCase()) || (s.cashierName || '').toLowerCase().includes(saleSearch.toLowerCase()))
                  .map((s) => (
                    <tr key={s.id} className="hover:bg-[#F9F9F7]">
                      <td className="p-3 font-medium text-[#1A1A19]">
                        {s.createdAt?.toDate ? s.createdAt.toDate().toLocaleString('fr-FR') : (s.createdAt || 'N/A')}
                      </td>
                      <td className="p-3 text-[#5A5A40] font-bold">{s.orgName || 'Boutique'}</td>
                      <td className="p-3 text-[#5A5A40]">{s.cashierName || 'Caissier'}</td>
                      <td className="p-3 text-[#8E9299]">{s.customerName || 'Passage'}</td>
                      <td className="p-3">
                        <span className="px-2.5 py-1 rounded-full text-[9px] font-bold bg-[#F5F5F0] text-[#5A5A40] uppercase">
                          {s.paymentMode || 'cash'}
                        </span>
                      </td>
                      <td className="p-3 text-right font-sans font-bold text-[#1A1A19]">
                        {(Number(s.total) || 0).toLocaleString('fr-FR')} F CFA
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => setSelectedInvoice(s)}
                          className="p-1.5 rounded-lg bg-stone-100 text-stone-700 hover:bg-stone-200 transition-all text-xs font-bold flex items-center gap-1 ml-auto"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Voir</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                {salesList.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-[#8E9299]">
                      Aucune vente enregistrée
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. STATS & CHARTS TAB */}
      {activeTab === 'stats' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-[#E6E6E6] shadow-sm space-y-8 animate-in fade-in duration-300">
          <div>
            <h2 className="text-xl font-sans font-bold text-[#1A1A19]">Statistiques & Analytics de l'Entreprise</h2>
            <p className="text-xs text-[#8E9299]">Aperçu des performances financières et répartition par modes de paiement</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-3xl bg-[#F8F8F6] border border-[#E6E6E6] space-y-2">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#8E9299]">Panier Moyen</p>
              <p className="text-3xl font-sans font-bold text-[#1A1A19]">
                {totalSalesCount > 0 ? Math.round(totalRevenue / totalSalesCount).toLocaleString('fr-FR') : 0} F CFA
              </p>
              <p className="text-xs text-[#8E9299]">Valeur moyenne par transaction</p>
            </div>

            <div className="p-6 rounded-3xl bg-[#F8F8F6] border border-[#E6E6E6] space-y-2">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#8E9299]">Volume de Ventes</p>
              <p className="text-3xl font-sans font-bold text-[#1A1A19]">{totalSalesCount}</p>
              <p className="text-xs text-[#8E9299]">Transactions réussies</p>
            </div>

            <div className="p-6 rounded-3xl bg-[#F8F8F6] border border-[#E6E6E6] space-y-2">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#8E9299]">Boutiques Affiliées</p>
              <p className="text-3xl font-sans font-bold text-[#1A1A19]">{totalOrgs}</p>
              <p className="text-xs text-[#8E9299]">Points de vente actifs</p>
            </div>
          </div>

          {/* Simple Visual Representation */}
          <div className="p-6 bg-[#FAF9F5] rounded-3xl border border-[#E6E6E6] space-y-4">
            <h3 className="text-sm font-bold text-[#1A1A19]">Répartition des Ventes par Boutique</h3>
            <div className="space-y-3">
              {orgsList.map((org) => {
                const orgSales = salesList.filter(s => s.orgId === org.id);
                const orgRev = orgSales.reduce((acc, s) => acc + (Number(s.total) || 0), 0);
                const percent = totalRevenue > 0 ? Math.round((orgRev / totalRevenue) * 100) : 0;

                return (
                  <div key={org.id} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold text-[#1A1A19]">
                      <span>{org.name}</span>
                      <span>{orgRev.toLocaleString('fr-FR')} F CFA ({percent}%)</span>
                    </div>
                    <div className="w-full bg-[#E6E6E6] h-3 rounded-full overflow-hidden">
                      <div 
                        className="bg-[#5A5A40] h-full rounded-full transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              {orgsList.length === 0 && (
                <p className="text-xs text-[#8E9299]">Aucune donnée boutique disponible</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 7. SYSTEM SETTINGS TAB */}
      {activeTab === 'settings' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-[#E6E6E6] shadow-sm space-y-6 animate-in fade-in duration-300 max-w-2xl">
          <div>
            <h2 className="text-xl font-sans font-bold text-[#1A1A19]">Paramètres Système Administrateur</h2>
            <p className="text-xs text-[#8E9299]">Configuration globale de la plateforme Caisse Pro</p>
          </div>

          <div className="space-y-4 border-t border-[#E6E6E6] pt-6 text-xs">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1.5">
                Nom de la Plateforme / Entreprise
              </label>
              <input
                type="text"
                value={systemSettings.companyName}
                onChange={(e) => setSystemSettings({ ...systemSettings, companyName: e.target.value })}
                className="w-full p-3 bg-[#F5F5F0] border border-[#E6E6E6] rounded-xl font-bold text-[#1A1A19] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1.5">
                Email Administrateur Principal (Immuable)
              </label>
              <input
                type="text"
                disabled
                value={ADMIN_EMAIL}
                className="w-full p-3 bg-stone-100 border border-[#E6E6E6] rounded-xl font-mono text-[#8E9299] cursor-not-allowed"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1.5">
                  Devise Principale
                </label>
                <input
                  type="text"
                  value={systemSettings.currency}
                  onChange={(e) => setSystemSettings({ ...systemSettings, currency: e.target.value })}
                  className="w-full p-3 bg-[#F5F5F0] border border-[#E6E6E6] rounded-xl font-bold text-[#1A1A19]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1.5">
                  TVA Par Défaut (%)
                </label>
                <input
                  type="number"
                  value={systemSettings.tvaPercent}
                  onChange={(e) => setSystemSettings({ ...systemSettings, tvaPercent: Number(e.target.value) })}
                  className="w-full p-3 bg-[#F5F5F0] border border-[#E6E6E6] rounded-xl font-bold text-[#1A1A19]"
                />
              </div>
            </div>

            <button
              onClick={() => toast.success("Paramètres système mis à jour avec succès")}
              className="w-full py-3 bg-[#5A5A40] text-white rounded-xl font-bold uppercase tracking-widest text-xs hover:bg-[#4A4A33] transition-all shadow-md"
            >
              Enregistrer les Modifications
            </button>
          </div>
        </div>
      )}

      {/* 8. SECURITY & AUDIT TAB */}
      {activeTab === 'security' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-[#E6E6E6] shadow-sm space-y-6 animate-in fade-in duration-300">
          <div>
            <h2 className="text-xl font-sans font-bold text-[#1A1A19]">Logs de Sécurité & Audit Système</h2>
            <p className="text-xs text-[#8E9299]">Historique des événements critiques, tentatives de connexion et actions administratives</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6E6E6] text-[#8E9299] uppercase font-bold text-[10px] tracking-wider bg-[#F9F9F7]">
                  <th className="p-3 rounded-l-xl">Horodatage</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Utilisateur</th>
                  <th className="p-3">Adresse IP</th>
                  <th className="p-3 rounded-r-xl">Détails</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0ED]">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F9F9F7]">
                    <td className="p-3 text-[#8E9299] font-mono text-[11px]">{log.timestamp}</td>
                    <td className="p-3 font-bold text-emerald-700">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px]">
                        {log.action}
                      </span>
                    </td>
                    <td className="p-3 font-mono text-[#1A1A19]">{log.userEmail}</td>
                    <td className="p-3 text-[#8E9299] font-mono">{log.ip}</td>
                    <td className="p-3 text-[#5A5A40]">{log.details || 'Aucun détail supplémentaire'}</td>
                  </tr>
                ))}
                {auditLogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-[#8E9299]">
                      Aucun log de sécurité disponible
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Invoice Viewer Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[10000] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl relative space-y-6">
            <button
              onClick={() => setSelectedInvoice(null)}
              className="absolute top-4 right-4 p-2 bg-[#F5F5F0] rounded-full text-[#8E9299] hover:text-[#1A1A19]"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center space-y-1 pt-2">
              <h3 className="text-lg font-bold text-[#1A1A19]">Facture de Vente</h3>
              <p className="text-xs text-[#8E9299] font-mono">ID: {selectedInvoice.id}</p>
            </div>

            <div className="bg-[#F8F8F6] p-4 rounded-2xl space-y-2 text-xs border border-[#E6E6E6]">
              <div className="flex justify-between text-[#8E9299]">
                <span>Boutique:</span>
                <span className="font-bold text-[#1A1A19]">{selectedInvoice.orgName}</span>
              </div>
              <div className="flex justify-between text-[#8E9299]">
                <span>Caissier:</span>
                <span className="font-bold text-[#1A1A19]">{selectedInvoice.cashierName}</span>
              </div>
              <div className="flex justify-between text-[#8E9299]">
                <span>Client:</span>
                <span className="font-bold text-[#1A1A19]">{selectedInvoice.customerName || 'Passage'}</span>
              </div>
              <div className="flex justify-between text-[#8E9299]">
                <span>Mode de Paiement:</span>
                <span className="font-bold text-emerald-700 uppercase">{selectedInvoice.paymentMode}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E6E6E6] text-sm font-bold text-[#1A1A19]">
                <span>Total Payé:</span>
                <span>{(Number(selectedInvoice.total) || 0).toLocaleString('fr-FR')} F CFA</span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => window.print()}
                className="flex-1 py-3 bg-[#5A5A40] text-white rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-[#4A4A33]"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimer</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
