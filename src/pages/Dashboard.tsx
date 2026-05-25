import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, getDocs, limit, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { TrendingUp, ShoppingBag, Users, Package, ArrowUpRight, ArrowDownRight, Shield, Download, Sparkles, CheckCircle2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '../components/LanguageSwitcher';

import compatibilityImage from '../assets/images/multidevice_pos_sync_1779716189277.png';

interface DashboardProps {
  onViewHistory?: () => void;
}

export default function Dashboard({ onViewHistory }: DashboardProps) {
  const { currentOrg, userRole, rolePermissions } = useOrganization();
  const { t, i18n } = useTranslation();
  const canViewReports = rolePermissions?.canViewReports || userRole === 'owner';

  const handleDownload = async (e: React.MouseEvent) => {
    e.preventDefault();
    try {
      const response = await fetch(compatibilityImage);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = "fiche_compatibilite_caisse_pro.png";
      document.body.appendChild(link);
      link.click();
      if (document.body.contains(link)) {
        document.body.removeChild(link);
      }
      URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error("Failed to download via blob helper, falling back:", error);
      const link = document.createElement('a');
      link.href = compatibilityImage;
      link.download = "fiche_compatibilite_caisse_pro.png";
      link.target = "_blank";
      link.click();
    }
  };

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
        revenue += (data.total || 0);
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
        if ((p.stock || 0) <= minStock) {
          lowCount++;
          lowProducts.push({ id: doc.id, ...p });
        }
      });
      setStats(prev => ({ ...prev, lowStock: lowCount }));
      setLowStockProducts(lowProducts.sort((a, b) => (a.stock || 0) - (b.stock || 0)).slice(0, 6));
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
  }, [currentOrg, canViewReports]);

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
        const rawDate = sale.createdAt;
        if (!rawDate) return;
        
        try {
          const date = rawDate.toDate ? rawDate.toDate() : new Date(rawDate);
          if (isNaN(date.getTime())) return;
          const dateKey = date.toLocaleDateString();
          dailyTotals[dateKey] = (dailyTotals[dateKey] || 0) + (sale.total || 0);
        } catch (e) {
          console.warn("Invalid date in sale:", sale.id);
        }
      });

      if (timeRange === 'week') {
        const daysFr = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
        const daysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const days = i18n.language.startsWith('fr') ? daysFr : daysEn;
        const result = [];
        for (let i = 6; i >= 0; i--) {
          const d = new Date();
          d.setHours(0,0,0,0);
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
        now.setHours(0,0,0,0);
        for (let i = 3; i >= 0; i--) {
          let weeklyTotal = 0;
          for (let j = 0; j < 7; j++) {
            const d = new Date(now);
            d.setDate(now.getDate() - (i * 7 + j));
            weeklyTotal += dailyTotals[d.toLocaleDateString()] || 0;
          }
          result.push({
            name: `${t('dashboard.week_abbrev')} ${4-i}`,
            sales: weeklyTotal
          });
        }
        setChartData(result);
      }
    });

    return () => unsubscribe();
  }, [currentOrg, timeRange, i18n.language, canViewReports, t]);

  const cards = [
    { label: t('dashboard.stats.revenue'), value: formatCurrency(stats.todayRevenue, currentOrg?.currency), icon: TrendingUp, delta: "+12%", color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: t('dashboard.stats.sales_count'), value: stats.todaySales, icon: ShoppingBag, delta: "+5%", color: "text-blue-600", bg: "bg-blue-50" },
    { label: t('dashboard.stats.low_stock'), value: stats.lowStock, icon: Package, delta: t('dashboard.stats.critical'), color: "text-amber-600", bg: "bg-amber-50" },
    { label: t('dashboard.stats.credits'), value: stats.activeCredits, icon: Users, delta: t('dashboard.stats.to_follow'), color: "text-purple-600", bg: "bg-purple-50" },
  ];

  const shareReport = () => {
    const text = t('dashboard.report_template', {
      orgName: currentOrg?.name,
      date: new Date().toLocaleDateString(),
      revenue: formatCurrency(stats.todayRevenue, currentOrg?.currency),
      sales: stats.todaySales,
      stock: stats.lowStock
    });
    navigator.clipboard.writeText(text);
    alert(t('dashboard.report_copied'));
  };

  if (!canViewReports) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center text-center space-y-4">
        <div className="w-20 h-20 bg-amber-50 rounded-[32px] flex items-center justify-center">
          <Shield className="w-10 h-10 text-amber-600" />
        </div>
        <div className="max-w-xs">
          <h3 className="text-xl font-serif font-medium text-[#1A1A19]">{t('dashboard.restricted_access')}</h3>
          <p className="text-[#8E9299] text-sm mt-2 font-medium italic">
            {t('dashboard.no_permission')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6 border-b border-[#E6E6E6] pb-6 sm:pb-10">
        <div className="space-y-1">
          <div className="hidden md:block mb-4">
            <LanguageSwitcher align="left" />
          </div>
          <h2 className="text-2xl sm:text-4xl font-sans font-bold text-[#1A1A19] tracking-tight"><span>{t('dashboard.title')}</span></h2>
          <p className="text-[#8E9299] text-xs sm:text-base font-medium leading-relaxed">
            <span>{t('dashboard.welcome')}, <span className="text-[#5A5A40] font-bold">{currentOrg?.name}</span>. {t('dashboard.estate')}.</span>
          </p>
        </div>
        <button 
          onClick={shareReport}
          className="w-full sm:w-auto bg-[#1A1A19] text-white px-6 sm:px-8 py-3.5 sm:py-4 rounded-xl sm:rounded-2xl text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-3 hover:bg-black transition-all shadow-xl shadow-black/10 active:scale-95"
        >
          <TrendingUp className="w-4 h-4" />
          <span>{t('dashboard.share_report')}</span>
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {cards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1, duration: 0.5 }}
            className="bg-white p-4 sm:p-8 rounded-[24px] sm:rounded-[32px] border border-[#E6E6E6] shadow-sm hover:shadow-xl hover:translate-y-[-4px] transition-all relative overflow-hidden group"
          >
            <div className="absolute top-0 right-0 w-16 h-16 sm:w-24 sm:h-24 bg-[#F5F5F0] rounded-full -mr-8 -mt-8 sm:-mr-12 sm:-mt-12 blur-xl sm:blur-2xl opacity-50 group-hover:opacity-100 transition-opacity" />
            
            <div className="flex justify-between items-start mb-4 sm:mb-6 relative z-10">
              <div className={cn("p-2.5 sm:p-4 rounded-xl sm:rounded-2xl shadow-sm", card.bg)}>
                <card.icon className={cn("w-4 h-4 sm:w-6 sm:h-6", card.color)} />
              </div>
              <span className={cn("hidden xs:inline-block text-[8px] sm:text-[9px] font-black px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg uppercase tracking-widest", card.bg, card.color)}>
                {card.delta}
              </span>
            </div>
            
            <div className="relative z-10">
              <p className="text-[8px] sm:text-[10px] font-black uppercase tracking-[0.15em] sm:tracking-[0.2em] text-[#8E9299] mb-1 truncate"><span>{card.label}</span></p>
              <p className="text-xl sm:text-3xl font-mono font-bold tracking-tighter text-[#1A1A19] truncate"><span>{card.value}</span></p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Sales Chart */}
        <div className="lg:col-span-2 bg-white p-6 sm:p-10 rounded-[32px] sm:rounded-[40px] border border-[#E6E6E6] shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 w-48 sm:w-64 h-48 sm:h-64 bg-[#F5F5F0] rounded-full -mr-24 sm:-mr-32 -mt-24 sm:-mt-32 blur-3xl opacity-30" />
          
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 sm:mb-10 relative z-10">
            <div>
              <h3 className="text-xl sm:text-2xl font-sans font-bold text-[#1A1A19]"><span>{t('dashboard.sales_analytics')}</span></h3>
              <p className="text-[9px] sm:text-[10px] text-[#8E9299] font-bold uppercase tracking-widest mt-1"><span>{t('dashboard.time_evolution')}</span></p>
            </div>
            <div className="flex bg-[#F5F5F0] p-1 rounded-xl sm:p-1.5 sm:rounded-2xl border border-[#E6E6E6] w-full sm:w-auto">
              <button 
                onClick={() => setTimeRange('week')}
                className={cn(
                  "flex-1 sm:flex-none px-4 sm:px-5 py-2 rounded-lg sm:rounded-xl text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.15em] sm:tracking-[0.2em] transition-all",
                  timeRange === 'week' ? "bg-white text-[#1A1A19] shadow-md shadow-black/5" : "text-[#8E9299] hover:text-[#1A1A19]"
                )}
              >
                <span>{t('dashboard.week')}</span>
              </button>
              <button 
                onClick={() => setTimeRange('month')}
                className={cn(
                  "flex-1 sm:flex-none px-4 sm:px-5 py-2 rounded-lg sm:rounded-xl text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.15em] sm:tracking-[0.2em] transition-all",
                  timeRange === 'month' ? "bg-white text-[#1A1A19] shadow-md shadow-black/5" : "text-[#8E9299] hover:text-[#1A1A19]"
                )}
              >
                <span>{t('dashboard.month')}</span>
              </button>
            </div>
          </div>
          
          <div className="h-[250px] sm:h-[350px] relative z-10">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
                  tickFormatter={(val) => val >= 1000 ? `${(val/1000).toFixed(0)}k` : val}
                  width={40}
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
                  formatter={(val: number) => [formatCurrency(val, currentOrg?.currency), t('dashboard.stats.revenue')]}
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
        <div className="bg-white p-6 sm:p-10 rounded-[32px] sm:rounded-[40px] border border-[#E6E6E6] shadow-sm relative overflow-hidden flex flex-col">
          <div className="absolute top-0 right-0 w-24 sm:w-32 h-24 sm:h-32 bg-[#F5F5F0] rounded-full -mr-12 sm:-mr-16 -mt-12 sm:-mt-16 blur-2xl opacity-40" />
          
          <div className="mb-6 sm:mb-8 relative z-10 flex justify-between items-center">
            <div>
              <h3 className="text-xl sm:text-2xl font-sans font-bold text-[#1A1A19]"><span>{t('dashboard.recent_sales')}</span></h3>
              <p className="text-[9px] sm:text-[10px] text-[#8E9299] font-bold uppercase tracking-widest mt-1"><span>{t('dashboard.last_24h')}</span></p>
            </div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#F5F5F0] flex items-center justify-center">
              <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5 text-[#5A5A40]" />
            </div>
          </div>

          <div className="flex-1 space-y-4 sm:space-y-6 relative z-10">
            {recentSales.map((sale) => (
              <div key={sale.id} className="flex items-center gap-3 sm:gap-4 group cursor-default">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-[#F5F5F0] rounded-xl sm:rounded-2xl flex items-center justify-center font-serif text-base sm:text-lg font-bold text-[#5A5A40] border border-[#E6E6E6]/50 transition-transform group-hover:scale-105 shrink-0">
                  <span>{(sale.cashierName?.[0] || sale.userName?.[0] || 'C').toUpperCase()}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-[#1A1A19] truncate pr-4"><span>{sale.customerName || t('pos.direct_sale')}</span></p>
                  <p className="text-[8px] text-[#8E9299] font-medium uppercase tracking-[0.05em] mt-0.5 truncate"><span>{formatDate(sale.createdAt)}</span></p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs sm:text-sm font-mono font-bold text-[#1A1A19]"><span>{formatCurrency(sale.total, currentOrg?.currency)}</span></p>
                  <span className="hidden sm:inline-block text-[9px] font-black uppercase tracking-widest text-[#8E9299] opacity-0 group-hover:opacity-100 transition-opacity"><span>{t('common.details')}</span></span>
                </div>
              </div>
            ))}
            {recentSales.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <div className="w-16 h-16 bg-[#F5F5F0] rounded-full flex items-center justify-center mb-4">
                  <ShoppingBag className="w-8 h-8 text-[#E6E6E6]" />
                </div>
                <p className="text-sm font-bold text-[#1A1A19]"><span>{t('dashboard.no_recent_activity')}</span></p>
                <p className="text-[10px] text-[#8E9299] font-medium mt-1"><span>{t('dashboard.sales_will_appear')}</span></p>
              </div>
            )}
          </div>
          
          <button 
            onClick={onViewHistory}
            className="w-full mt-8 py-4 px-6 rounded-2xl border-2 border-[#F5F5F0] text-[10px] font-bold uppercase tracking-[0.2em] text-[#8E9299] hover:bg-[#F5F5F0] hover:text-[#1A1A19] transition-all"
          >
            <span>{t('dashboard.view_all')}</span>
          </button>
        </div>
      </div>

      {/* Hardware Compatibility Section */}
      <div className="bg-white rounded-[32px] sm:rounded-[40px] border border-[#E6E6E6] shadow-sm relative overflow-hidden p-6 sm:p-10 transition-all duration-300">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#5A5A40]/5 rounded-full -mr-32 -mt-32 blur-3xl opacity-60 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-[#F5F5F0] rounded-full -ml-24 -mb-24 blur-2xl opacity-40 pointer-events-none" />
        
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 items-center">
          {/* Column 1: Image container */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="relative group overflow-hidden rounded-[2.5rem] bg-[#F5F5F0] border border-[#E6E6E6] shadow-xl shadow-black/[0.04]">
              <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10 pointer-events-none" />
              <img 
                src={compatibilityImage} 
                alt={i18n.language.startsWith('fr') ? "Compatibilité Multi-appareils" : "Multi-device compatibility illustration"} 
                className="w-full h-auto object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                referrerPolicy="no-referrer"
              />
              <div className="absolute bottom-4 right-4 z-20">
                <button 
                  type="button"
                  onClick={handleDownload}
                  className="flex items-center gap-2 px-4 py-2.5 bg-white/90 backdrop-blur-md hover:bg-white text-[#1A1A19] rounded-2xl text-[10px] font-black uppercase tracking-wider shadow-md transition-all active:scale-95 cursor-pointer"
                  title={i18n.language.startsWith('fr') ? "Télécharger l'infographie de compatibilité" : "Download compatibility graphic"}
                >
                  <Download className="w-3.5 h-3.5 text-[#5A5A40]" />
                  <span>{i18n.language.startsWith('fr') ? "TÉLÉCHARGER" : "DOWNLOAD"}</span>
                </button>
              </div>
            </div>
            <p className="text-[9px] font-bold text-[#8E9299] uppercase tracking-[0.2em] mt-4 text-center">
              <span>{i18n.language.startsWith('fr') ? "Fiche technique de compatibilité universelle" : "Universal compatibility specifications schematic"}</span>
            </p>
          </div>

          {/* Column 2: Text details */}
          <div className="lg:col-span-7 space-y-6 sm:space-y-8">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 bg-[#5A5A40]/10 border border-[#5A5A40]/20 text-[#5A5A40] px-4 py-1.5 rounded-full">
                <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                <span className="text-[9px] font-black uppercase tracking-widest leading-none">
                  {i18n.language.startsWith('fr') ? "ZÉRO CONFIGURATION MATÉRIELLE REQUISE" : "ZERO EXTRA HARDWARE CONFIG REQUIRED"}
                </span>
              </div>
              
              <h3 className="text-3xl sm:text-4xl font-serif font-bold text-[#1A1A19] tracking-tight leading-none mt-2">
                {i18n.language.startsWith('fr') ? (
                  <span>Compatibilité Universelle : Utilisez Votre Propre Matériel</span>
                ) : (
                  <span>Universal Compatibility: Run on Your Existing Hardware</span>
                )}
              </h3>
              
              <p className="text-[#8E9299] font-medium leading-relaxed max-w-2xl text-sm pt-2">
                {i18n.language.startsWith('fr') ? (
                  <span>Pas besoin d'acheter de terminaux coûteux ou spécifiques. Notre application moderne s'adapte instantanément aux ordinateurs, tablettes ou téléphones que vous possédez déjà, et dialogue de manière transparente avec tous vos accessoires standards de point de vente.</span>
                ) : (
                  <span>No need to purchase expensive or locked-in terminals. Our modern web application runs brilliantly on standard computers, laptops, tablets, or smartphones, and plays perfectly with standard point-of-sale accessories.</span>
                )}
              </p>
            </div>

            {/* Feature Bento Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[#FDFDFB] border border-[#E6E6E6] space-y-1">
                <div className="flex items-center gap-2 text-[#5A5A40]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <p className="text-xs font-bold text-[#1A1A19]">
                    {i18n.language.startsWith('fr') ? "Ordinateurs & Mobiles" : "Computers, Tablets & Mobile"}
                  </p>
                </div>
                <p className="text-[11px] text-[#8E9299] leading-normal pl-6">
                  {i18n.language.startsWith('fr') ? "Fonctionne directement depuis votre navigateur moderne sur Windows, Mac, iOS ou Android." : "Runs natively inside any standard modern browser without needing software setup or installs."}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FDFDFB] border border-[#E6E6E6] space-y-1">
                <div className="flex items-center gap-2 text-[#5A5A40]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <p className="text-xs font-bold text-[#1A1A19]">
                    {i18n.language.startsWith('fr') ? "Lecteurs de Codes-barres Standards" : "Any Barcode Scanner gun"}
                  </p>
                </div>
                <p className="text-[11px] text-[#8E9299] leading-normal pl-6">
                  {i18n.language.startsWith('fr') ? "Connectez n'importe quelle douchette de caisse USB ou Bluetooth sans aucun pilote spécifique requis." : "Connect any USB or Bluetooth laser scanner. Works instantly right out of the box."}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FDFDFB] border border-[#E6E6E6] space-y-1">
                <div className="flex items-center gap-2 text-[#5A5A40]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <p className="text-xs font-bold text-[#1A1A19]">
                    {i18n.language.startsWith('fr') ? "Imprimantes Thermiques & Classiques" : "Thermal & Laser Printing"}
                  </p>
                </div>
                <p className="text-[11px] text-[#8E9299] leading-normal pl-6">
                  {i18n.language.startsWith('fr') ? "Compatible avec vos imprimantes de table A4 standards et les imprimantes à rouleau thermique 80mm." : "Output beautifully formatted templates to raw thermal rolls, slip document printers, or A4 sheets."}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FDFDFB] border border-[#E6E6E6] space-y-1">
                <div className="flex items-center gap-2 text-[#5A5A40]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <p className="text-xs font-bold text-[#1A1A19]">
                    {i18n.language.startsWith('fr') ? "Mode Hors-ligne Autonome" : "Resilient Offline Core"}
                  </p>
                </div>
                <p className="text-[11px] text-[#8E9299] leading-normal pl-6">
                  {i18n.language.startsWith('fr') ? "Continuez à vendre même en cas de coupure Internet. L'application stocke et synchronise automatiquement." : "Keep finalizing cash operations securely without internet. Data auto-saves and syncs."}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-2">
              <button 
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center justify-center gap-3 bg-[#5A5A40] text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-[#5A5A40]/10 hover:bg-[#484833] transition-all hover:scale-[1.02] active:scale-95 text-center cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{i18n.language.startsWith('fr') ? "TÉLÉCHARGER LE GUIDE DE COMPATIBILITÉ (PNG)" : "DOWNLOAD COMPATIBILITY SCHEMATICS (PNG)"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Low Stock Alerts */}
      <div className="bg-white p-6 sm:p-10 rounded-[32px] sm:rounded-[40px] border border-[#E6E6E6] shadow-sm relative overflow-hidden">
        <div className="absolute top-0 left-0 w-32 sm:w-48 h-32 sm:h-48 bg-amber-50 rounded-full -ml-16 sm:-ml-24 -mt-16 sm:-mt-24 blur-3xl opacity-30" />
        
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 mb-6 sm:mb-8 relative z-10">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-amber-50 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-inner shadow-amber-200/50">
              <Package className="w-5 h-5 sm:w-6 sm:h-6 text-amber-600" />
            </div>
            <div>
              <h3 className="text-xl sm:text-2xl font-sans font-bold text-[#1A1A19]"><span>{t('dashboard.low_stock_alerts')}</span></h3>
              <p className="text-[9px] sm:text-[10px] text-[#8E9299] font-bold uppercase tracking-widest mt-1"><span>{t('dashboard.items_to_restock')}</span></p>
            </div>
          </div>
          {lowStockProducts.length > 0 && (
            <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.15em] sm:tracking-[0.2em] bg-amber-50 text-amber-600 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl border border-amber-100 shadow-sm animate-pulse w-full sm:w-auto text-center">
              <span>{stats.lowStock} {t('dashboard.critical_products')}</span>
            </span>
          )}
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 relative z-10">
          {lowStockProducts.map((product) => (
            <div 
              key={product.id}
              className="flex items-center gap-4 sm:gap-5 p-4 sm:p-6 rounded-[24px] sm:rounded-3xl bg-[#FDFDFB] border border-[#E6E6E6] hover:border-amber-400 hover:shadow-xl hover:shadow-amber-900/5 transition-all group"
            >
              <div className="w-10 h-10 sm:w-14 sm:h-14 bg-white rounded-xl sm:rounded-2xl flex items-center justify-center text-xl sm:text-2xl shadow-sm border border-[#F5F5F0] group-hover:scale-110 transition-transform shrink-0">
                📦
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm sm:text-base font-bold text-[#1A1A19] truncate pr-4"><span>{product.name}</span></p>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-1 sm:mt-1.5">
                  <span className={cn(
                    "text-[8px] sm:text-[10px] font-black uppercase tracking-widest px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg border whitespace-nowrap",
                    product.stock <= 0 
                      ? "bg-red-50 text-red-600 border-red-100" 
                      : "bg-amber-50 text-amber-600 border-amber-100"
                  )}>
                    <span>{product.stock <= 0 ? t('pos.out_of_stock_abbrev') : `${t('inventory.table.stock')}: ${product.stock}`}</span>
                  </span>
                  <span className="text-[8px] sm:text-[10px] font-bold text-[#8E9299] uppercase tracking-tighter opacity-60 whitespace-nowrap"><span>{t('inventory.form.min_stock_abbrev')}: {product.minStock || 5}</span></span>
                </div>
              </div>
            </div>
          ))}
          {lowStockProducts.length === 0 && (
            <div className="col-span-full py-16 text-center rounded-[40px] border-2 border-dashed border-[#F5F5F0] bg-[#FDFDFB]">
              <div className="w-20 h-20 bg-white rounded-[40px] flex items-center justify-center mx-auto mb-6 shadow-small">
                <Package className="w-10 h-10 text-[#E6E6E6] opacity-30" />
              </div>
              <p className="text-lg font-serif font-bold text-[#1A1A19]">{t('dashboard.all_indicators_green')}</p>
              <p className="text-[10px] text-[#8E9299] font-bold uppercase tracking-widest mt-2">{t('dashboard.stock_optimal')}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
