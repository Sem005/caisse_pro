import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, getDocs, limit, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { TrendingUp, ShoppingBag, Users, Package, ArrowUpRight, ArrowDownRight, Shield } from 'lucide-react';
import { motion } from 'motion/react';

export default function Dashboard() {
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
    <div className="space-y-8">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-4xl font-serif font-medium tracking-tight">Bonjour, {currentOrg?.name}</h2>
          <p className="text-[#8E9299] mt-1 font-medium italic">Aperçu global de votre activité aujourd'hui</p>
        </div>
        <button 
          onClick={shareReport}
          className="bg-emerald-600 text-white px-6 py-3 rounded-full text-xs font-bold uppercase tracking-widest flex items-center gap-2 hover:bg-emerald-700 transition-all shadow-sm"
        >
          Partager le rapport
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-white p-6 rounded-[24px] border border-[#E6E6E6] shadow-sm hover:shadow-md transition-all"
          >
            <div className="flex justify-between items-start mb-4">
              <div className={cn("p-3 rounded-2xl", card.bg)}>
                <card.icon className={cn("w-6 h-6", card.color)} />
              </div>
              <span className={cn("text-xs font-bold px-2 py-1 rounded-full uppercase tracking-wider", card.bg, card.color)}>
                {card.delta}
              </span>
            </div>
            <p className="text-xs uppercase tracking-widest font-semibold text-[#8E9299] mb-1">{card.label}</p>
            <p className="text-2xl font-mono font-medium tracking-tighter">{card.value}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Sales Chart */}
        <div className="lg:col-span-2 bg-white p-8 rounded-[32px] border border-[#E6E6E6] shadow-sm">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-xl font-serif font-medium">
              {timeRange === 'week' ? 'Performance Hebdomadaire' : 'Performance Mensuelle'}
            </h3>
            <div className="flex gap-2">
              <button 
                onClick={() => setTimeRange('week')}
                className={cn(
                  "px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest transition-all",
                  timeRange === 'week' ? "bg-[#5A5A40] text-white shadow-sm" : "bg-[#F5F5F0] text-[#8E9299] hover:text-[#5A5A40]"
                )}
              >
                Semaine
              </button>
              <button 
                onClick={() => setTimeRange('month')}
                className={cn(
                  "px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest transition-all",
                  timeRange === 'month' ? "bg-[#5A5A40] text-white shadow-sm" : "bg-[#F5F5F0] text-[#8E9299] hover:text-[#5A5A40]"
                )}
              >
                Mois
              </button>
            </div>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5A5A40" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#5A5A40" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#8E9299' }} 
                  dy={10}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#8E9299' }}
                  tickFormatter={(val) => formatCurrency(val, currentOrg?.currency).split(',')[0]}
                />
                <Tooltip 
                  contentStyle={{ 
                    borderRadius: '24px', 
                    border: 'none', 
                    boxShadow: '0 20px 40px rgba(0,0,0,0.1)',
                    padding: '12px 16px'
                  }}
                  formatter={(val: number) => [formatCurrency(val, currentOrg?.currency), 'Ventes']}
                />
                <Area 
                  type="monotone" 
                  dataKey="sales" 
                  stroke="#5A5A40" 
                  strokeWidth={4} 
                  fillOpacity={1} 
                  fill="url(#colorSales)"
                  animationDuration={1500}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Sales */}
        <div className="bg-white p-8 rounded-[32px] border border-[#E6E6E6] shadow-sm">
          <h3 className="text-xl font-serif font-medium mb-6">Ventes récentes</h3>
          <div className="space-y-6">
            {recentSales.map((sale) => (
              <div key={sale.id} className="flex items-center gap-4">
                <div className="w-10 h-10 bg-[#F5F5F0] rounded-full flex items-center justify-center font-mono text-xs font-bold">
                  {sale.cashierName?.[0] || 'C'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#1A1A1A] truncate">{sale.customerName || 'Vente directe'}</p>
                  <p className="text-xs text-[#8E9299]">{formatDate(sale.createdAt)}</p>
                </div>
                <p className="text-sm font-mono font-bold">{formatCurrency(sale.total, currentOrg?.currency)}</p>
              </div>
            ))}
            {recentSales.length === 0 && (
              <p className="text-center py-8 text-[#8E9299] italic">Aucune vente aujourd'hui</p>
            )}
          </div>
        </div>
      </div>

      {/* Low Stock Alerts */}
      <div className="bg-white p-8 rounded-[32px] border border-[#E6E6E6] shadow-sm">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <Package className="w-5 h-5 text-amber-600" />
            <h3 className="text-xl font-serif font-medium">Alertes de Stock Bas</h3>
          </div>
          {lowStockProducts.length > 0 && (
            <span className="text-[10px] font-bold uppercase tracking-widest bg-amber-50 text-amber-600 px-3 py-1 rounded-full border border-amber-100">
              {stats.lowStock} produits à restocker
            </span>
          )}
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {lowStockProducts.map((product) => (
            <div 
              key={product.id}
              className="flex items-center gap-4 p-4 rounded-2xl bg-[#F5F5F0]/50 border border-[#E6E6E6] hover:border-amber-200 transition-all group"
            >
              <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-xl shadow-sm">
                📦
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-[#1A1A19] truncate">{product.name}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className={cn(
                    "text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full",
                    product.stock <= 0 ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-600"
                  )}>
                    Stock: {product.stock}
                  </span>
                  <span className="text-[10px] font-medium text-[#8E9299]">Minimum: {product.minStock || 5}</span>
                </div>
              </div>
              <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            </div>
          ))}
          {lowStockProducts.length === 0 && (
            <div className="col-span-full py-12 text-center rounded-[24px] border-2 border-dashed border-[#E6E6E6]">
              <Package className="w-8 h-8 text-[#E6E6E6] mx-auto mb-3" />
              <p className="text-sm text-[#8E9299] font-medium italic">Tous vos stocks sont au-dessus des seuils d'alerte.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
