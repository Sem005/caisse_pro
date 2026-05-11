import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, getDocs, limit, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { TrendingUp, ShoppingBag, Users, Package, ArrowUpRight, ArrowDownRight, Shield } from 'lucide-react';
import { motion } from 'motion/react';

interface DashboardProps {
  onViewHistory?: () => void;
}

export default function Dashboard({ onViewHistory }: DashboardProps) {
  const { currentOrg, userRole, rolePermissions } = useOrganization();
  const canViewReports = rolePermissions?.canViewReports || userRole === 'owner';

  const [stats, setStats] = useState({
    todayRevenue: 0,
    todaySales: 0,
    lowStock: 0,
    activeCredits: 0
  });
  const [recentSales, setRecentSales] = useState<any[]>([]);
  const [lowStockProducts, setLowStockProducts] = useState<any[]>([]);
  const [timeRange, setTimeRange] = useState<'week' | 'month'>('month');
  const [chartData, setChartData] = useState<any[]>([]);

  useEffect(() => {
    if (!currentOrg || !canViewReports) return;

    // Get today's start
    const today = new Date();
    today.setHours(0,0,0,0);

    const salesQ = query(
      collection(db, 'organizations', currentOrg.id, 'sales'),
      where('createdAt', '>=', today),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(salesQ, (snap) => {
      let revenue = 0;
      const sales: any[] = [];
      snap.forEach(doc => {
        const data = doc.data();
        revenue += data.total;
        sales.push({ id: doc.id, ...data });
      });
      setStats(prev => ({ ...prev, todayRevenue: revenue, todaySales: snap.size }));
      setRecentSales(sales.slice(0, 5));
    }, (error) => {
      console.error("Sales listener error:", error);
    });

    // Check low stock
    const productsQ = query(
      collection(db, 'organizations', currentOrg.id, 'products'),
      where('active', '==', true)
    );
    const unsubProducts = onSnapshot(productsQ, (snap) => {
      let lowCount = 0;
      const lowProducts: any[] = [];
      snap.forEach(doc => {
        const p = doc.data();
        const minStock = p.minStock || 5;
        if (p.stock <= minStock) {
          lowCount++;
          lowProducts.push({ id: doc.id, ...p });
        }
      });
      setStats(prev => ({ ...prev, lowStock: lowCount }));
      setLowStockProducts(lowProducts.sort((a, b) => a.stock - b.stock).slice(0, 6));
    }, (error) => {
      console.error("Products listener error:", error);
    });

    // Check active credits
    const creditsQ = query(
      collection(db, 'organizations', currentOrg.id, 'credits'),
      where('status', '!=', 'paid')
    );
    const unsubCredits = onSnapshot(creditsQ, (snap) => {
      setStats(prev => ({ ...prev, activeCredits: snap.size }));
    });

    return () => {
      unsubscribe();
      unsubProducts();
      unsubCredits();
    };
  }, [currentOrg]);

  // Fetch chart data
  useEffect(() => {
    if (!currentOrg || !canViewReports) return;

    const daysToFetch = 30; // Always fetch 30 to cover both views
    const startDate = new Date();
    startDate.setHours(0,0,0,0);
    startDate.setDate(startDate.getDate() - daysToFetch);

    const q = query(
      collection(db, 'organizations', currentOrg.id, 'sales'),
      where('createdAt', '>=', startDate),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const dailyTotals: Record<string, number> = {};
      
      snap.forEach(doc => {
        const sale = doc.data();
        const date = sale.createdAt?.toDate ? sale.createdAt.toDate() : new Date(sale.createdAt);
        const dateKey = date.toLocaleDateString();
        dailyTotals[dateKey] = (dailyTotals[dateKey] || 0) + sale.total;
      });

      if (timeRange === 'week') {
        const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
        const result = [];
        for (let i = 6; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          result.push({
            name: days[d.getDay()],
            sales: dailyTotals[d.toLocaleDateString()] || 0
          });
        }
        setChartData(result);
      } else {
        // Group by week for monthly view
        const result = [];
        const now = new Date();
        for (let i = 3; i >= 0; i--) {
          let weeklyTotal = 0;
          for (let j = 0; j < 7; j++) {
            const d = new Date(now);
            d.setDate(now.getDate() - (i * 7 + j));
            weeklyTotal += dailyTotals[d.toLocaleDateString()] || 0;
          }
          result.push({
            name: `Sem ${4-i}`,
            sales: weeklyTotal
          });
        }
        setChartData(result);
      }
    });

    return () => unsubscribe();
  }, [currentOrg, timeRange]);

  const cards = [
    { label: "Ventes du jour", value: formatCurrency(stats.todayRevenue, currentOrg?.currency), icon: TrendingUp, delta: "+12%", color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: "Nombre de ventes", value: stats.todaySales, icon: ShoppingBag, delta: "+5%", color: "text-blue-600", bg: "bg-blue-50" },
    { label: "Alertes stock", value: stats.lowStock, icon: Package, delta: "Critique", color: "text-amber-600", bg: "bg-amber-50" },
    { label: "Crédits en cours", value: stats.activeCredits, icon: Users, delta: "À suivre", color: "text-purple-600", bg: "bg-purple-50" },
  ];

  const shareReport = () => {
    const text = `Rapport Journalier - ${currentOrg?.name}\nDate: ${new Date().toLocaleDateString()}\n\nChiffre d'Affaires: ${formatCurrency(stats.todayRevenue, currentOrg?.currency)}\nVentes: ${stats.todaySales}\nAlertes Stock: ${stats.lowStock}\n\nGénéré par Caisse Pro`;
    navigator.clipboard.writeText(text);
    alert("Rapport copié ! Vous pouvez maintenant le coller sur WhatsApp.");
  };

  if (!canViewReports) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center text-center space-y-4">
        <div className="w-20 h-20 bg-amber-50 rounded-[32px] flex items-center justify-center">
          <Shield className="w-10 h-10 text-amber-600" />
        </div>
        <div className="max-w-xs">
          <h3 className="text-xl font-serif font-medium text-[#1A1A19]">Accès restreint</h3>
          <p className="text-[#8E9299] text-sm mt-2 font-medium italic">
            Vous n'avez pas l'autorisation de consulter les rapports et statistiques de performance.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 border-b border-[#E6E6E6] pb-10">
        <div className="space-y-1">
          <h2 className="text-4xl font-serif font-bold text-[#1A1A19] tracking-tight">Tableau de Bord</h2>
          <p className="text-[#8E9299] font-medium leading-relaxed">
            Content de vous revoir, <span className="text-[#5A5A40] font-bold">{currentOrg?.name}</span>. Voici l'état de votre commerce.
          </p>
        </div>
        <button 
          onClick={shareReport}
          className="w-full md:w-auto bg-[#1A1A19] text-white px-8 py-4 rounded-2xl text-[10px] font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-3 hover:bg-black transition-all shadow-xl shadow-black/10 active:scale-95"
        >
          <TrendingUp className="w-4 h-4" />
          Partager le rapport
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1, duration: 0.5 }}
            className="bg-white p-8 rounded-[32px] border border-[#E6E6E6] shadow-sm hover:shadow-xl hover:translate-y-[-4px] transition-all relative overflow-hidden group"
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-[#F5F5F0] rounded-full -mr-12 -mt-12 blur-2xl opacity-50 group-hover:opacity-100 transition-opacity" />
            
            <div className="flex justify-between items-start mb-6 relative z-10">
              <div className={cn("p-4 rounded-2xl shadow-sm", card.bg)}>
                <card.icon className={cn("w-6 h-6", card.color)} />
              </div>
              <span className={cn("text-[9px] font-black px-2.5 py-1 rounded-lg uppercase tracking-widest", card.bg, card.color)}>
                {card.delta}
              </span>
            </div>
            
            <div className="relative z-10">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] mb-1">{card.label}</p>
              <p className="text-3xl font-mono font-bold tracking-tighter text-[#1A1A19]">{card.value}</p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Sales Chart */}
        <div className="lg:col-span-2 bg-white p-8 sm:p-10 rounded-[40px] border border-[#E6E6E6] shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-[#F5F5F0] rounded-full -mr-32 -mt-32 blur-3xl opacity-30" />
          
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-10 relative z-10">
            <div>
              <h3 className="text-2xl font-serif font-bold text-[#1A1A19]">Analytique des Ventes</h3>
              <p className="text-[10px] text-[#8E9299] font-bold uppercase tracking-widest mt-1">Évolution temporelle</p>
            </div>
            <div className="flex bg-[#F5F5F0] p-1.5 rounded-2xl border border-[#E6E6E6]">
              <button 
                onClick={() => setTimeRange('week')}
                className={cn(
                  "px-5 py-2 rounded-xl text-[10px] font-bold uppercase tracking-[0.2em] transition-all",
                  timeRange === 'week' ? "bg-white text-[#1A1A19] shadow-md shadow-black/5" : "text-[#8E9299] hover:text-[#1A1A19]"
                )}
              >
                Semaine
              </button>
              <button 
                onClick={() => setTimeRange('month')}
                className={cn(
                  "px-5 py-2 rounded-xl text-[10px] font-bold uppercase tracking-[0.2em] transition-all",
                  timeRange === 'month' ? "bg-white text-[#1A1A19] shadow-md shadow-black/5" : "text-[#8E9299] hover:text-[#1A1A19]"
                )}
              >
                Mois
              </button>
            </div>
          </div>
          
          <div className="h-[350px] relative z-10">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5A5A40" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#5A5A40" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E6E6" opacity={0.5} />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 9, fontWeight: 900, fill: '#8E9299', textAnchor: 'middle' }} 
                  dy={15}
                  style={{ textTransform: 'uppercase', letterSpacing: '0.1em' }}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 9, fontWeight: 900, fill: '#8E9299' }}
                  tickFormatter={(val) => formatCurrency(val, currentOrg?.currency).split(',')[0]}
                  dx={-10}
                />
                <Tooltip 
                  cursor={{ stroke: '#5A5A40', strokeWidth: 1, strokeDasharray: '4 4' }}
                  contentStyle={{ 
                    borderRadius: '24px', 
                    border: '1px solid #E6E6E6', 
                    boxShadow: '0 25px 50px -12px rgba(0,0,0,0.15)',
                    padding: '16px 20px',
                    fontFamily: 'inherit'
                  }}
                  itemStyle={{ fontSize: '12px', fontWeight: 'bold', color: '#1A1A19' }}
                  labelStyle={{ fontSize: '10px', fontWeight: 'black', textTransform: 'uppercase', letterSpacing: '0.1em', color: '#8E9299', marginBottom: '8px', display: 'block' }}
                  formatter={(val: number) => [formatCurrency(val, currentOrg?.currency), 'Recette']}
                />
                <Area 
                  type="monotone" 
                  dataKey="sales" 
                  stroke="#5A5A40" 
                  strokeWidth={5} 
                  fillOpacity={1} 
                  fill="url(#colorSales)"
                  animationDuration={2000}
                  animationEasing="ease-in-out"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Sales */}
        <div className="bg-white p-8 sm:p-10 rounded-[40px] border border-[#E6E6E6] shadow-sm relative overflow-hidden flex flex-col">
          <div className="absolute top-0 right-0 w-32 h-32 bg-[#F5F5F0] rounded-full -mr-16 -mt-16 blur-2xl opacity-40" />
          
          <div className="mb-8 relative z-10 flex justify-between items-center">
            <div>
              <h3 className="text-2xl font-serif font-bold text-[#1A1A19]">Ventes</h3>
              <p className="text-[10px] text-[#8E9299] font-bold uppercase tracking-widest mt-1">Dernières 24h</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#F5F5F0] flex items-center justify-center">
              <ShoppingBag className="w-5 h-5 text-[#5A5A40]" />
            </div>
          </div>

          <div className="flex-1 space-y-6 relative z-10">
            {recentSales.map((sale) => (
              <div key={sale.id} className="flex items-center gap-4 group cursor-default">
                <div className="w-12 h-12 bg-[#F5F5F0] rounded-2xl flex items-center justify-center font-serif text-lg font-bold text-[#5A5A40] border border-[#E6E6E6]/50 transition-transform group-hover:scale-105">
                  {sale.cashierName?.[0] || 'C'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#1A1A19] truncate">{sale.customerName || 'Vente directe'}</p>
                  <p className="text-[10px] text-[#8E9299] font-medium uppercase tracking-[0.05em] mt-0.5">{formatDate(sale.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-mono font-bold text-[#1A1A19]">{formatCurrency(sale.total, currentOrg?.currency)}</p>
                  <span className="text-[9px] font-black uppercase tracking-widest text-[#8E9299] opacity-0 group-hover:opacity-100 transition-opacity">Détails</span>
                </div>
              </div>
            ))}
            {recentSales.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <div className="w-16 h-16 bg-[#F5F5F0] rounded-full flex items-center justify-center mb-4">
                  <ShoppingBag className="w-8 h-8 text-[#E6E6E6]" />
                </div>
                <p className="text-sm font-bold text-[#1A1A19]">Aucune activité</p>
                <p className="text-[10px] text-[#8E9299] font-medium mt-1">Les ventes s'afficheront ici</p>
              </div>
            )}
          </div>
          
          <button 
            onClick={onViewHistory}
            className="w-full mt-8 py-4 px-6 rounded-2xl border-2 border-[#F5F5F0] text-[10px] font-bold uppercase tracking-[0.2em] text-[#8E9299] hover:bg-[#F5F5F0] hover:text-[#1A1A19] transition-all"
          >
            Voir tout l'historique
          </button>
        </div>
      </div>

      {/* Low Stock Alerts */}
      <div className="bg-white p-8 sm:p-10 rounded-[40px] border border-[#E6E6E6] shadow-sm relative overflow-hidden">
        <div className="absolute top-0 left-0 w-48 h-48 bg-amber-50 rounded-full -ml-24 -mt-24 blur-3xl opacity-30" />
        
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 mb-8 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center shadow-inner shadow-amber-200/50">
              <Package className="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <h3 className="text-2xl font-serif font-bold text-[#1A1A19]">Alerte de Stock Bas</h3>
              <p className="text-[10px] text-[#8E9299] font-bold uppercase tracking-widest mt-1">Articles à restocker</p>
            </div>
          </div>
          {lowStockProducts.length > 0 && (
            <span className="text-[10px] font-black uppercase tracking-[0.2em] bg-amber-50 text-amber-600 px-5 py-2.5 rounded-2xl border border-amber-100 shadow-sm animate-pulse">
              {stats.lowStock} produits critiques
            </span>
          )}
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 relative z-10">
          {lowStockProducts.map((product) => (
            <div 
              key={product.id}
              className="flex items-center gap-5 p-6 rounded-3xl bg-[#FDFDFB] border border-[#E6E6E6] hover:border-amber-400 hover:shadow-xl hover:shadow-amber-900/5 transition-all group"
            >
              <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center text-2xl shadow-sm border border-[#F5F5F0] group-hover:scale-110 transition-transform">
                📦
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-base font-bold text-[#1A1A19] truncate">{product.name}</p>
                <div className="flex items-center gap-3 mt-1.5">
                  <span className={cn(
                    "text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg border",
                    product.stock <= 0 
                      ? "bg-red-50 text-red-600 border-red-100" 
                      : "bg-amber-50 text-amber-600 border-amber-100"
                  )}>
                    {product.stock <= 0 ? 'Rupture' : `Stock: ${product.stock}`}
                  </span>
                  <span className="text-[10px] font-bold text-[#8E9299] uppercase tracking-tighter opacity-60">Seuil: {product.minStock || 5}</span>
                </div>
              </div>
              <div className={cn(
                "w-2 h-2 rounded-full",
                product.stock <= 0 ? "bg-red-500 animate-ping" : "bg-amber-500 animate-pulse"
              )} />
            </div>
          ))}
          {lowStockProducts.length === 0 && (
            <div className="col-span-full py-16 text-center rounded-[40px] border-2 border-dashed border-[#F5F5F0] bg-[#FDFDFB]">
              <div className="w-20 h-20 bg-white rounded-[40px] flex items-center justify-center mx-auto mb-6 shadow-small">
                <Package className="w-10 h-10 text-[#E6E6E6] opacity-30" />
              </div>
              <p className="text-lg font-serif font-bold text-[#1A1A19]">Tous les voyants sont au vert</p>
              <p className="text-[10px] text-[#8E9299] font-bold uppercase tracking-widest mt-2">Votre stock est optimal actuellement</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
