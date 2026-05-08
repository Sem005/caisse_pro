import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Search, CreditCard, ChevronDown, ListFilter, Download, ShoppingBag } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function SalesHistory() {
  const { currentOrg } = useOrganization();
  const [sales, setSales] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month' | 'year'>('all');
  const [expandedSale, setExpandedSale] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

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

  const filteredSales = sales.filter(s => 
    s.id.toLowerCase().includes(search.toLowerCase()) || 
    (s.customerName && s.customerName.toLowerCase().includes(search.toLowerCase()))
  );

  const totalPages = Math.ceil(filteredSales.length / itemsPerPage);
  const paginatedSales = filteredSales.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, dateFilter]);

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
          <div className="flex gap-2">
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

        <div className="bg-[#F5F5F0]/50 px-6 py-2 border-b border-[#E6E6E6] flex items-center gap-4">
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

        <div className="divide-y divide-[#E6E6E6]">
          {paginatedSales.map((sale) => (
            <div key={sale.id} className="group border-b border-[#E6E6E6]">
              <div className="flex items-center">
                <div className="pl-6">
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
                  className="flex-1 flex items-center gap-4 px-6 py-5 hover:bg-[#F5F5F0]/30 transition-all text-left"
                >
                  <div className="w-10 h-10 bg-[#F5F5F0] rounded-xl flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-5 h-5 text-[#5A5A40]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#1A1A1A]">{sale.customerName || 'Vente directe'}</span>
                      <span className={cn(
                        "px-2 py-0.5 rounded-full text-[8px] font-bold uppercase tracking-widest",
                        sale.paymentMode === 'credit' ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"
                      )}>
                        {sale.paymentMode}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#8E9299] font-mono mt-1">ID: {sale.id.slice(0, 8)}... • {formatDate(sale.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold text-[#1A1A1A]">{formatCurrency(sale.total, currentOrg?.currency)}</p>
                    <p className="text-[10px] text-[#8E9299] font-medium tracking-wider uppercase">Par {sale.cashierName}</p>
                  </div>
                  <ChevronDown className={cn("w-5 h-5 text-[#8E9199] transition-transform ml-4", expandedSale === sale.id && "rotate-180")} />
                </button>
              </div>

              <AnimatePresence>
                {expandedSale === sale.id && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden bg-[#F5F5F0]/20"
                  >
                    <div className="px-20 py-6 space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div>
                          <h5 className="text-[10px] uppercase font-bold tracking-widest text-[#8E9299] mb-4">Articles</h5>
                          <div className="space-y-2">
                             {sale.items && sale.items.length > 0 ? (
                               sale.items.map((item: any, idx: number) => (
                                 <div key={idx} className="flex justify-between text-sm">
                                   <span className="text-[#1A1A1A]">{item.quantity}x {item.name}</span>
                                   <span className="font-mono font-medium">{formatCurrency(item.sellPrice * item.quantity, currentOrg?.currency)}</span>
                                 </div>
                               ))
                             ) : (
                               <p className="text-sm italic text-[#8E9299]">Détail des articles non chargé...</p>
                             )}
                          </div>
                        </div>
                        <div className="bg-white p-6 rounded-2xl border border-[#E6E6E6] h-fit">
                          <h5 className="text-[10px] uppercase font-bold tracking-widest text-[#8E9299] mb-4">Résumé</h5>
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-[#8E9299]">Mode de paiement</span>
                              <span className="font-medium capitalize">{sale.paymentMode}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#8E9299]">Caissier</span>
                              <span className="font-medium">{sale.cashierName}</span>
                            </div>
                            <div className="pt-2 border-t border-[#E6E6E6] flex justify-between font-bold">
                              <span>Total</span>
                              <span className="font-mono">{formatCurrency(sale.total, currentOrg?.currency)}</span>
                            </div>
                          </div>
                          <button className="w-full mt-6 py-2 rounded-xl bg-[#5A5A40] text-white text-[10px] font-bold uppercase tracking-widest hover:bg-[#4A4A30] transition-all">
                            Imprimer le reçu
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
