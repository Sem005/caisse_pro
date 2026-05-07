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
  const [expandedSale, setExpandedSale] = useState<string | null>(null);

  useEffect(() => {
    if (!currentOrg) return;
    const q = query(
      collection(db, 'organizations', currentOrg.id, 'sales'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    return onSnapshot(q, (snap) => {
      const list: any[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setSales(list);
    });
  }, [currentOrg]);

  const filteredSales = sales.filter(s => 
    s.id.toLowerCase().includes(search.toLowerCase()) || 
    (s.customerName && s.customerName.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-serif font-medium">Historique des Ventes</h2>
        <p className="text-[#8E9299]">Consultez et gérez vos transactions passées</p>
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
            <button className="flex items-center gap-2 bg-[#F5F5F0] px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest text-[#5A5A40]">
              <Download className="w-4 h-4" /> Exporter PDF
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#E6E6E6]">
          {filteredSales.map((sale) => (
            <div key={sale.id} className="group">
              <button
                onClick={() => setExpandedSale(expandedSale === sale.id ? null : sale.id)}
                className="w-full flex items-center gap-4 px-6 py-5 hover:bg-[#F5F5F0]/30 transition-all text-left"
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
                  <p className="text-[10px] text-[#8E9299] font-mono mt-1">ID: {sale.id} • {formatDate(sale.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-bold text-[#1A1A1A]">{formatCurrency(sale.total, currentOrg?.currency)}</p>
                  <p className="text-[10px] text-[#8E9299] font-medium tracking-wider uppercase">Par {sale.cashierName}</p>
                </div>
                <ChevronDown className={cn("w-5 h-5 text-[#8E9199] transition-transform", expandedSale === sale.id && "rotate-180")} />
              </button>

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
                          {/* Note: Fetching subcollection here would be more efficient with a separate component */}
                          <div className="space-y-2">
                             <p className="text-sm italic text-[#8E9299]">Détail des articles non chargé...</p>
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
                              <span className="font-mono">{formatCurrency(sale.total)}</span>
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
          {filteredSales.length === 0 && (
            <div className="py-20 text-center text-[#8E9299] italic">
              Aucune vente trouvée
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
