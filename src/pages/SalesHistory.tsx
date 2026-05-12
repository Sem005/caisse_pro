import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, where, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Search, CreditCard, ChevronDown, ListFilter, Download, ShoppingBag, User, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function SalesHistory() {
  const { currentOrg } = useOrganization();
  const [sales, setSales] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month' | 'year'>('all');
  const [cashierFilter, setCashierFilter] = useState<string>('all');
  const [expandedSale, setExpandedSale] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const itemsPerPage = 20;

  useEffect(() => {
    if (!currentOrg) return;

    const membersRef = collection(db, 'organizations', currentOrg.id, 'members');
    return onSnapshot(membersRef, (snap) => {
      const list: any[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setMembers(list);
    });
  }, [currentOrg]);

  useEffect(() => {
    if (!currentOrg) return;

    let q = query(
      collection(db, 'organizations', currentOrg.id, 'sales'),
      orderBy('createdAt', 'desc'),
    );

    const now = new Date();
    if (dateFilter === 'today') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      q = query(q, where('createdAt', '>=', start));
    } else if (dateFilter === 'week') {
      const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      q = query(q, where('createdAt', '>=', start));
    } else if (dateFilter === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      q = query(q, where('createdAt', '>=', start));
    } else if (dateFilter === 'year') {
      const start = new Date(now.getFullYear(), 0, 1);
      q = query(q, where('createdAt', '>=', start));
    } else {
      q = query(q, limit(200));
    }

    return onSnapshot(q, (snap) => {
      const list: any[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setSales(list);
    });
  }, [currentOrg, dateFilter]);

  const filteredSales = useMemo(() => {
    let result = sales.filter(s => {
      const matchesSearch = s.id.toLowerCase().includes(search.toLowerCase()) || 
        (s.customerName && s.customerName.toLowerCase().includes(search.toLowerCase()));
      
      const matchesCashier = cashierFilter === 'all' || s.cashierId === cashierFilter;
      
      return matchesSearch && matchesCashier;
    });

    if (sortConfig) {
      result.sort((a, b) => {
        let aValue = a[sortConfig.key];
        let bValue = b[sortConfig.key];
        
        // Handle nested fields or special formatting
        if (sortConfig.key === 'createdAt') {
          aValue = aValue?.toMillis?.() || new Date(aValue).getTime();
          bValue = bValue?.toMillis?.() || new Date(bValue).getTime();
        }

        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [sales, search, sortConfig]);

  const requestSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const totalPages = Math.ceil(filteredSales.length / itemsPerPage);
  const paginatedSales = useMemo(() => {
    return filteredSales.slice(
      (currentPage - 1) * itemsPerPage,
      currentPage * itemsPerPage
    );
  }, [filteredSales, currentPage]);

  const totalSales = filteredSales.reduce((acc, sale) => acc + (sale.total || 0), 0);
  const transactionCount = filteredSales.length;
  const averageSale = transactionCount > 0 ? totalSales / transactionCount : 0;

  useEffect(() => {
    setCurrentPage(1);
  }, [search, dateFilter, cashierFilter]);

  const handleExportCSV = () => {
    const salesToExport = selectedIds.size > 0 
      ? sales.filter(s => selectedIds.has(s.id))
      : filteredSales;

    if (salesToExport.length === 0) return;

    const headers = ['ID', 'Date', 'Client', 'Total', 'Mode de paiement', 'Caissier'];
    const rows = salesToExport.map(sale => [
      sale.id,
      formatDate(sale.createdAt),
      sale.customerName || 'Vente directe',
      sale.total,
      sale.paymentMode,
      sale.cashierName
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `ventes_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredSales.length && filteredSales.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredSales.map(s => s.id)));
    }
  };

  const toggleSelect = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-serif font-medium">Historique des Ventes</h2>
        <p className="text-[#8E9299]">Consultez et gérez vos transactions passées</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['all', 'today', 'week', 'month', 'year'] as const).map((filter) => (
          <button
            key={filter}
            onClick={() => setDateFilter(filter)}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
              dateFilter === filter
                ? "bg-[#5A5A40] text-white shadow-md"
                : "bg-white text-[#8E9299] border border-[#E6E6E6] hover:bg-[#F5F5F0]"
            )}
          >
            {filter === 'all' ? 'Toutes' :
             filter === 'today' ? "Aujourd'hui" :
             filter === 'week' ? 'Cette semaine' :
             filter === 'month' ? 'Ce mois' : 'Cette année'}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-[32px] border border-[#E6E6E6] shadow-sm overflow-hidden">
        <div className="p-6 border-b border-[#E6E6E6] flex flex-col sm:flex-row gap-4 justify-between items-center">
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8E9299] w-4 h-4" />
            <input
              type="text"
              placeholder="Rechercher par client ou ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-1 focus:ring-[#5A5A40] transition-all text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2 items-center w-full sm:w-auto">
            <div className="relative shrink-0">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8E9299] w-3.5 h-3.5" />
              <select
                value={cashierFilter}
                onChange={(e) => setCashierFilter(e.target.value)}
                className="pl-9 pr-8 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-1 focus:ring-[#5A5A40] text-xs font-bold uppercase tracking-widest text-[#5A5A40] appearance-none cursor-pointer"
              >
                <option value="all">Tous les caissiers</option>
                {members.map(m => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E9299] w-3.5 h-3.5 pointer-events-none" />
            </div>
            <button className="p-3 rounded-xl bg-[#F5F5F0] text-[#8E9299] hover:text-[#1A1A1A] transition-all">
              <ListFilter className="w-5 h-5" />
            </button>
            <button 
              onClick={handleExportCSV}
              className="flex items-center gap-2 bg-[#5A5A40] px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest text-white hover:bg-[#4A4A30] transition-all shadow-sm"
            >
              <Download className="w-4 h-4" /> 
              {selectedIds.size > 0 ? `Exporter (${selectedIds.size})` : 'Exporter CSV'}
            </button>
          </div>
        </div>

        <div className="bg-[#F5F5F0]/50 px-6 py-4 border-b border-[#E6E6E6] flex items-center gap-4">
          <div className="w-12 shrink-0 flex items-center justify-center border-r border-[#E6E6E6]">
             <span className="text-[10px] font-black uppercase text-[#8E9299]">#</span>
          </div>
          <div className="flex-1 flex items-center gap-8 pl-4">
            <div className="flex items-center gap-3 shrink-0">
              <input 
                type="checkbox" 
                checked={selectedIds.size === filteredSales.length && filteredSales.length > 0}
                onChange={toggleSelectAll}
                className="w-4 h-4 rounded border-[#E6E6E6] text-[#5A5A40] focus:ring-[#5A5A40]"
              />
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">
                {selectedIds.size} sélectionné(s)
              </span>
            </div>
            
            <div className="flex-1 flex items-center gap-12">
               <button 
                onClick={() => requestSort('customerName')}
                className="text-[10px] font-black uppercase tracking-widest text-[#8E9299] hover:text-[#5A5A40] transition-colors"
               >
                 Client {sortConfig?.key === 'customerName' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
               </button>
               <button 
                onClick={() => requestSort('createdAt')}
                className="text-[10px] font-black uppercase tracking-widest text-[#8E9299] hover:text-[#5A5A40] transition-colors"
               >
                 Date {sortConfig?.key === 'createdAt' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
               </button>
               <button 
                onClick={() => requestSort('total')}
                className="text-[10px] font-black uppercase tracking-widest text-[#8E9299] hover:text-[#5A5A40] transition-colors ml-auto pr-20"
               >
                 Total {sortConfig?.key === 'total' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
               </button>
            </div>
          </div>
        </div>

        <div className="divide-y divide-[#E6E6E6]">
          {paginatedSales.map((sale, index) => (
            <div key={sale.id} className={cn(
              "group border-b border-[#E6E6E6] transition-colors relative",
              sale.paymentMode === 'credit' ? "bg-red-50/30 hover:bg-red-50/50" : "hover:bg-[#F5F5F0]/20"
            )}>
              {sale.paymentMode === 'credit' && (
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-red-500/50" />
              )}
              <div className="flex items-center min-w-0">
                <div className={cn(
                  "w-12 shrink-0 self-stretch flex items-center justify-center border-r border-[#E6E6E6]",
                  sale.paymentMode === 'credit' ? "bg-red-50/50" : "bg-[#FDFDFB]/50"
                )}>
                  <span className="text-[10px] font-mono font-bold text-[#8E9299]">
                    {index + 1 + (currentPage - 1) * itemsPerPage}
                  </span>
                </div>
                <div className="pl-4 sm:pl-6 shrink-0">
                  <input 
                    type="checkbox" 
                    checked={selectedIds.has(sale.id)}
                    onChange={(e) => {}}
                    onClick={(e) => toggleSelect(sale.id, e)}
                    className="w-4 h-4 rounded border-[#E6E6E6] text-[#5A5A40] focus:ring-[#5A5A40]"
                  />
                </div>
                <button
                  onClick={() => setExpandedSale(expandedSale === sale.id ? null : sale.id)}
                  className="flex-1 flex items-center gap-3 sm:gap-4 px-4 sm:px-6 py-5 transition-all text-left min-w-0"
                >
                  <div className={cn(
                    "w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0",
                    sale.paymentMode === 'credit' ? "bg-red-100 text-red-600" : "bg-[#F5F5F0] text-[#5A5A40]"
                  )}>
                    {sale.paymentMode === 'credit' ? <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5" /> : <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[#1A1A1A] text-sm sm:text-base truncate max-w-[120px] sm:max-w-none">{sale.customerName || 'Vente directe'}</span>
                      <span className={cn(
                        "px-2 py-0.5 rounded-full text-[8px] font-bold uppercase tracking-widest flex items-center gap-1",
                        sale.paymentMode === 'credit' ? "bg-red-500 text-white shadow-sm" : "bg-emerald-50 text-emerald-600"
                      )}>
                        {sale.paymentMode === 'credit' && <AlertCircle className="w-2.5 h-2.5" />}
                        {sale.paymentMode}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#8E9299] font-mono mt-0.5 truncate shrink-0">ID: {sale.id.slice(0, 8)} • {formatDate(sale.createdAt)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-bold text-[#1A1A1A] text-sm sm:text-base">{formatCurrency(sale.total, currentOrg?.currency)}</p>
                    <p className="hidden xs:block text-[10px] text-[#8E9299] font-medium tracking-wider uppercase">Par {sale.cashierName?.split(' ')[0]}</p>
                  </div>
                  <ChevronDown className={cn("w-4 h-4 sm:w-5 sm:h-5 text-[#8E9199] transition-transform ml-2 uppercase", expandedSale === sale.id && "rotate-180")} />
                </button>
              </div>

              <AnimatePresence>
                {expandedSale === sale.id && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden bg-[#FDFDFB]"
                  >
                    <div className="px-6 sm:px-20 py-8 space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-16">
                        <div className="space-y-4">
                          <h5 className="text-[10px] uppercase font-bold tracking-[0.2em] text-[#8E9299] border-b border-[#F5F5F0] pb-2">Articles de la transaction</h5>
                          <div className="space-y-3">
                             {sale.items && sale.items.length > 0 ? (
                               sale.items.map((item: any, idx: number) => (
                                 <div key={idx} className="flex justify-between items-center text-sm group/item">
                                   <div className="flex flex-col">
                                      <span className="text-[#1A1A1A] font-bold">{item.quantity}x {item.name}</span>
                                      <span className="text-[10px] text-[#8E9299] font-mono">{formatCurrency(item.sellPrice || item.price, currentOrg?.currency)} / unité</span>
                                   </div>
                                   <span className="font-mono font-bold text-[#5A5A40]">{formatCurrency((item.sellPrice || item.price) * item.quantity, currentOrg?.currency)}</span>
                                 </div>
                               ))
                             ) : (
                               <p className="text-sm italic text-[#8E9299] bg-[#F5F5F0] p-4 rounded-xl text-center">Aucun article trouvé pour cette vente</p>
                             )}
                          </div>
                        </div>
                        <div className="bg-white p-6 rounded-[24px] border border-[#E6E6E6] shadow-sm h-fit">
                          <h5 className="text-[10px] uppercase font-bold tracking-[0.2em] text-[#8E9299] mb-4">Résumé financier</h5>
                          <div className="space-y-3 text-sm">
                            <div className="flex justify-between items-center">
                              <span className="text-[#8E9299] font-medium">Mode de paiement</span>
                              <span className="font-bold text-[#1A1A19] capitalize bg-[#F5F5F0] px-3 py-1 rounded-lg text-[11px] font-mono">{sale.paymentMode}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-[#8E9299] font-medium">Encaissé par</span>
                              <span className="font-bold text-[#1A1A19]">{sale.cashierName}</span>
                            </div>
                            <div className="pt-4 mt-2 border-t border-[#F5F5F0] flex justify-between items-end">
                              <span className="text-[#1A1A19] font-bold uppercase tracking-widest text-[10px]">Net total</span>
                              <span className="font-mono text-xl font-bold text-[#1A1A19] leading-none">{formatCurrency(sale.total, currentOrg?.currency)}</span>
                            </div>
                          </div>
                          <button className="w-full mt-8 py-3 rounded-xl bg-[#1A1A19] text-white text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black transition-all shadow-lg active:scale-[0.98]">
                            Imprimer le ticket
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
          {paginatedSales.length === 0 && (
            <div className="py-20 text-center text-[#8E9299] italic">
              Aucune vente trouvée
            </div>
          )}
        </div>

        {filteredSales.length > 0 && (
          <div className="bg-[#1A1A19] text-white p-6 sm:p-10 grid grid-cols-1 xs:grid-cols-2 md:grid-cols-3 gap-6 sm:gap-10 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-full opacity-5 pointer-events-none">
              <div className="absolute top-[-10%] right-[-5%] w-64 h-64 rounded-full bg-white blur-3xl opacity-50" />
              <div className="absolute bottom-[-10%] left-[-5%] w-48 h-48 rounded-full bg-white blur-3xl opacity-30" />
            </div>

            <div className="relative z-10 space-y-1">
              <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-[#8E9299]">Total des Ventes</p>
              <p className="text-2xl sm:text-3xl font-mono font-bold text-white tracking-tighter">
                {formatCurrency(totalSales, currentOrg?.currency)}
              </p>
            </div>
            
            <div className="relative z-10 space-y-1 xs:border-l xs:border-white/10 xs:pl-6 md:pl-10">
              <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-[#8E9299]">Transactions</p>
              <p className="text-2xl sm:text-3xl font-mono font-bold text-white tracking-tighter">
                {transactionCount}
              </p>
            </div>

            <div className="relative z-10 space-y-1 xs:col-span-2 md:col-span-1 md:border-l md:border-white/10 xs:border-t xs:border-white/10 xs:pt-6 md:border-t-0 md:pt-0 md:pl-10">
              <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-[#8E9299]">Moyenne / Vente</p>
              <p className="text-2xl sm:text-3xl font-mono font-bold text-white tracking-tighter">
                {formatCurrency(averageSale, currentOrg?.currency)}
              </p>
            </div>
          </div>
        )}

        {totalPages > 1 && (
          <div className="p-6 border-t border-[#E6E6E6] flex items-center justify-between bg-[#F5F5F0]/20">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">
              Affichage de {(currentPage - 1) * itemsPerPage + 1} à {Math.min(currentPage * itemsPerPage, filteredSales.length)} sur {filteredSales.length} ventes
            </div>
            <div className="flex gap-2">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => prev - 1)}
                className="px-4 py-2 rounded-xl border border-[#E6E6E6] text-[10px] font-bold uppercase tracking-widest bg-white disabled:opacity-50 transition-all hover:bg-[#F5F5F0]"
              >
                Précédent
              </button>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => prev + 1)}
                className="px-4 py-2 rounded-xl border border-[#E6E6E6] text-[10px] font-bold uppercase tracking-widest bg-white disabled:opacity-50 transition-all hover:bg-[#F5F5F0]"
              >
                Suivant
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
