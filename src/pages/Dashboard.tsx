import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, getDocs, limit, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { TrendingUp, ShoppingBag, Users, Package, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { motion } from 'motion/react';

export default function Dashboard() {
  const { currentOrg } = useOrganization();
  const [stats, setStats] = useState({
    todayRevenue: 0,
    todaySales: 0,
    lowStock: 0,
    activeCredits: 0
  });
  const [recentSales, setRecentSales] = useState<any[]>([]);

  useEffect(() => {
    if (!currentOrg) return;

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
    });

    // Check low stock
    const productsQ = query(
      collection(db, 'organizations', currentOrg.id, 'products'),
      where('active', '==', true)
    );
    const unsubProducts = onSnapshot(productsQ, (snap) => {
      let lowCount = 0;
      snap.forEach(doc => {
        const p = doc.data();
        if (p.stock <= (p.minStock || 5)) {
          lowCount++;
        }
      });
      setStats(prev => ({ ...prev, lowStock: lowCount }));
    });

    return () => {
      unsubscribe();
      unsubProducts();
    };
  }, [currentOrg]);

  const cards = [
    { label: "Ventes du jour", value: formatCurrency(stats.todayRevenue, currentOrg?.currency), icon: TrendingUp, delta: "+12%", color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: "Nombre de ventes", value: stats.todaySales, icon: ShoppingBag, delta: "+5%", color: "text-blue-600", bg: "bg-blue-50" },
    { label: "Alertes stock", value: stats.lowStock, icon: Package, delta: "Critique", color: "text-amber-600", bg: "bg-amber-50" },
    { label: "Crédits en cours", value: stats.activeCredits, icon: Users, delta: "Stable", color: "text-purple-600", bg: "bg-purple-50" },
  ];

  const data = [
    { name: 'Lun', sales: 4000 },
    { name: 'Mar', sales: 3000 },
    { name: 'Mer', sales: 2000 },
    { name: 'Jeu', sales: 2780 },
    { name: 'Ven', sales: 1890 },
    { name: 'Sam', sales: 2390 },
    { name: 'Dim', sales: 3490 },
  ];

  const shareReport = () => {
    const text = `Rapport Journalier - ${currentOrg?.name}\nDate: ${new Date().toLocaleDateString()}\n\nChiffre d'Affaires: ${formatCurrency(stats.todayRevenue)}\nVentes: ${stats.todaySales}\nAlertes Stock: ${stats.lowStock}\n\nGénéré par Caisse Pro`;
    navigator.clipboard.writeText(text);
    alert("Rapport copié ! Vous pouvez maintenant le coller sur WhatsApp.");
  };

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
            <h3 className="text-xl font-serif font-medium">Performance Hebdomadaire</h3>
            <div className="flex gap-2">
              <button className="px-3 py-1 rounded-full text-xs font-medium bg-[#F5F5F0]">Semaine</button>
              <button className="px-3 py-1 rounded-full text-xs font-medium text-[#8E9299]">Mois</button>
            </div>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5A5A40" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#5A5A40" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8E9299' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#8E9299' }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 20px rgba(0,0,0,0.05)' }}
                />
                <Area type="monotone" dataKey="sales" stroke="#5A5A40" strokeWidth={3} fillOpacity={1} fill="url(#colorSales)" />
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
    </div>
  );
}
