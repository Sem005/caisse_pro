import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, where, onSnapshot, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Search, CreditCard, ChevronDown, ListFilter, Download, ShoppingBag, User, AlertCircle, TrendingUp, Share2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import { useTranslation } from 'react-i18next';

import { toast } from 'sonner';

export default function SalesHistory() {
  const { currentOrg } = useOrganization();
  const { t } = useTranslation();
  const [sales, setSales] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month' | 'year'>('all');
  const [cashierFilter, setCashierFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [expandedSale, setExpandedSale] = useState<string | null>(null);
  const [saleItems, setSaleItems] = useState<Record<string, any[]>>({});
  const [loadingItems, setLoadingItems] = useState<Record<string, boolean>>({});

  const toggleExpand = async (saleId: string) => {
    if (expandedSale === saleId) {
      setExpandedSale(null);
      return;
    }

    setExpandedSale(saleId);

    // Fetch items if not already fetched
    if (!saleItems[saleId] && currentOrg) {
      setLoadingItems(prev => ({ ...prev, [saleId]: true }));
      try {
        const itemsRef = collection(db, 'organizations', currentOrg.id, 'sales', saleId, 'items');
        const snap = await getDocs(itemsRef);
        const items = snap.docs.map(doc => doc.data());
        setSaleItems(prev => ({ ...prev, [saleId]: items }));
      } catch (error) {
        console.error("Error fetching sale items:", error);
      } finally {
        setLoadingItems(prev => ({ ...prev, [saleId]: false }));
      }
    }
  };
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
      const matchesSearch = s.id.toLowerCase().includes(search.toLowerCase());
      
      const matchesCustomer = !customerSearch.trim() || 
        (s.customerName && s.customerName.toLowerCase().includes(customerSearch.toLowerCase()));
      
      const matchesCashier = cashierFilter === 'all' || s.cashierId === cashierFilter;
      const matchesPayment = paymentFilter === 'all' || s.paymentMode === paymentFilter;
      
      return matchesSearch && matchesCustomer && matchesCashier && matchesPayment;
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
  }, [sales, search, customerSearch, sortConfig, cashierFilter, paymentFilter]);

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
  }, [search, customerSearch, dateFilter, cashierFilter, paymentFilter]);

  const handleExportCSV = () => {
    try {
      const salesToExport = selectedIds.size > 0 
        ? sales.filter(s => selectedIds.has(s.id))
        : filteredSales;

      if (salesToExport.length === 0) {
        toast.error(t('sales.no_sales_to_export') || 'Aucune vente à exporter');
        return;
      }

      const headers = [
        t('common.id'), 
        t('common.date'), 
        t('sales.customer'), 
        t('sales.total'), 
        t('pos.payment_method'), 
        t('settings.role_cashier')
      ];
      const rows = salesToExport.map(sale => [
        sale.id,
        formatDate(sale.createdAt),
        sale.customerName || t('pos.direct_sale') || 'Vente directe',
        sale.total,
        sale.paymentMode,
        sale.cashierName || ''
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => {
          const content = String(cell ?? '').replace(/"/g, '""');
          return `"${content}"`;
        }).join(','))
      ].join('\n');

      // Add UTF-8 BOM for Excel compatibility
      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `sales_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      if (document.body.contains(link)) {
        document.body.removeChild(link);
      }
      URL.revokeObjectURL(url);
      
      toast.success(t('sales.export_success') || 'Exportation réussie');
    } catch (error) {
      console.error('Export error:', error);
      toast.error(t('sales.export_error') || 'Erreur lors de l\'exportation');
    }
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

  const handlePrintReceipt = (sale: any) => {
    const printWindow = window.open('', '_blank', 'width=300,height=600');
    if (!printWindow) return;

    const items = saleItems[sale.id] || sale.items || [];

    const receiptContent = `
      <html>
        <head>
          <title>Receipt ${sale.id}</title>
          <style>
            @page { margin: 0; }
            body { 
              font-family: 'Courier New', Courier, monospace; 
              font-size: 12px; 
              line-height: 1.2; 
              padding: 20px;
              width: 80mm;
              margin: auto;
            }
            .header { text-align: center; margin-bottom: 20px; }
            .org-name { font-weight: bold; font-size: 16px; margin-bottom: 5px; }
            .details { margin-bottom: 20px; }
            .items { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
            .items th { text-align: left; border-bottom: 1px dashed #000; padding-bottom: 5px; }
            .items td { padding: 5px 0; }
            .item-total { text-align: right; }
            .total-section { border-top: 1px dashed #000; padding-top: 10px; margin-top: 10px; }
            .total-row { display: flex; justify-content: space-between; font-weight: bold; font-size: 14px; }
            .footer { text-align: center; margin-top: 30px; font-size: 10px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="org-name">${currentOrg?.name || 'Caisse Pro'}</div>
            <div>${currentOrg?.address || ''}</div>
            <div>${currentOrg?.phone || ''}</div>
          </div>
          
          <div class="details">
            <div>Ref: ${sale.id.slice(0, 8)}</div>
            <div>Date: ${formatDate(sale.createdAt)}</div>
            <div>Caissier: ${sale.cashierName}</div>
            <div>Client: ${sale.customerName || t('pos.direct_sale')}</div>
          </div>
          
          <table class="items">
            <thead>
              <tr>
                <th>Item</th>
                <th style="text-align: center;">Qty</th>
                <th style="text-align: right;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${items && items.length > 0 ? items.map((item: any) => `
                <tr>
                  <td>${item.name}</td>
                  <td style="text-align: center;">${item.quantity}</td>
                  <td style="text-align: right;">${formatCurrency((item.sellPrice || item.price) * item.quantity, currentOrg?.currency)}</td>
                </tr>
              `).join('') : '<tr><td colspan="3" style="text-align:center">No items</td></tr>'}
            </tbody>
          </table>
          
          <div class="total-section">
            <div class="total-row">
              <span>TOTAL</span>
              <span>${formatCurrency(sale.total, currentOrg?.currency)}</span>
            </div>
            <div style="font-size: 10px; margin-top: 5px;">
              Paiement: ${sale.paymentMode === 'credit' ? t('pos.credit') : (sale.paymentMode === 'mobile_money' ? t('pos.mobile_money') : t('pos.cash'))}
            </div>
          </div>
          
          <div class="footer">
            <p>Merci de votre visite !</p>
            <p>Généré via Caisse Pro</p>
          </div>
          
          <script>
            window.onload = function() {
              window.print();
              setTimeout(() => { window.close(); }, 500);
            }
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(receiptContent);
    printWindow.document.close();
  };

  const handleShareSale = async (sale: any) => {
    try {
      const items = saleItems[sale.id] || sale.items || [];
      const paymentStr = sale.paymentMode === 'credit' 
        ? (t('pos.credit') || 'Crédit') 
        : (sale.paymentMode === 'mobile_money' ? (t('pos.mobile_money') || 'Mobile Money') : (t('pos.cash') || 'Espèces'));

      const itemsText = items && items.length > 0 
        ? items.map((item: any) => `- ${item.quantity}x ${item.name} (${formatCurrency(item.sellPrice || item.price, currentOrg?.currency)})`).join('\n')
        : 'Aucun article';

      const shareText = `🧾 *FACTURE - ${currentOrg?.name || 'Caisse Pro'}*\n` +
        `-----------------------------\n` +
        `Réf : ${sale.id.slice(0, 8)}\n` +
        `Date : ${formatDate(sale.createdAt)}\n` +
        `Caissier : ${sale.cashierName || 'N/A'}\n` +
        `Client : ${sale.customerName || t('pos.direct_sale') || 'Vente directe'}\n` +
        `-----------------------------\n` +
        `*Produits :*\n${itemsText}\n` +
        `-----------------------------\n` +
        `*TOTAL : ${formatCurrency(sale.total, currentOrg?.currency)}*\n` +
        `Moyen de paiement : ${paymentStr}\n` +
        `-----------------------------\n` +
        `Généré via Caisse Pro`;

      if (navigator.share) {
        await navigator.share({
          title: `Facture #${sale.id.slice(0, 8)}`,
          text: shareText,
        });
        toast.success(t('sales.share_success') || 'Facture partagée avec succès !');
      } else {
        // Fallback to copy to clipboard
        await navigator.clipboard.writeText(shareText);
        toast.success(t('sales.copied_to_clipboard') || 'Détails de la facture copiés dans le presse-papiers !');
      }
    } catch (error: any) {
      if (error?.name !== 'AbortError') {
        console.error('Error sharing sale:', error);
        toast.error('Erreur lors du partage ou de la copie des détails.');
      }
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h2 className="text-2xl sm:text-4xl font-sans font-bold text-[#1A1A19] tracking-tight"><span>{t('sales.title')}</span></h2>
        <p className="text-xs sm:text-base text-[#8E9299] font-medium leading-relaxed mt-1"><span>{t('sales.subtitle')}</span></p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['all', 'today', 'week', 'month', 'year'] as const).map((filter) => (
          <button
            key={filter}
            onClick={() => setDateFilter(filter)}
            className={cn(
              "px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[9px] sm:text-xs font-bold uppercase tracking-widest transition-all",
              dateFilter === filter
                ? "bg-[#5A5A40] text-white shadow-md"
                : "bg-white text-[#8E9299] border border-[#E6E6E6] hover:bg-[#F5F5F0]"
            )}
          >
            {filter === 'all' ? t('sales.filters.all') :
             filter === 'today' ? t('sales.filters.today') :
             filter === 'week' ? t('sales.filters.week') :
             filter === 'month' ? t('sales.filters.month') : t('sales.filters.year')}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-[24px] sm:rounded-[32px] border border-[#E6E6E6] shadow-sm overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-[#E6E6E6] flex flex-col lg:flex-row gap-4 justify-between items-center">
          <div className="flex flex-col sm:flex-row gap-3 w-full lg:flex-1 lg:max-w-2xl">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8E9299] w-4 h-4" />
              <input
                type="text"
                placeholder={t('sales.search_placeholder')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-1 focus:ring-[#5A5A40] transition-all text-xs sm:text-sm"
              />
            </div>
            <div className="relative flex-1">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8E9299] w-4 h-4" />
              <input
                type="text"
                placeholder={t('sales.search_customer_placeholder')}
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-1 focus:ring-[#5A5A40] transition-all text-xs sm:text-sm"
              />
            </div>
          </div>
          <div className="flex flex-wrap sm:flex-nowrap gap-2 items-center w-full lg:w-auto">
            <div className="relative flex-1 sm:flex-none">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8E9299] w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <select
                value={cashierFilter}
                onChange={(e) => setCashierFilter(e.target.value)}
                className="w-full sm:w-auto pl-8 sm:pl-9 pr-8 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-1 focus:ring-[#5A5A40] text-[9px] sm:text-xs font-bold uppercase tracking-widest text-[#5A5A40] appearance-none cursor-pointer"
              >
                <option value="all">{t('sales.all_cashiers')}</option>
                {members.map(m => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E9299] w-3 h-3 sm:w-3.5 sm:h-3.5 pointer-events-none" />
            </div>
            <button 
              onClick={() => setShowFilters(!showFilters)}
              className={cn(
                "flex-none p-2.5 sm:p-3 rounded-xl transition-all",
                showFilters ? "bg-[#5A5A40] text-white shadow-md" : "bg-[#F5F5F0] text-[#8E9299] hover:text-[#1A1A1A]"
              )}
            >
              <ListFilter className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <button 
              onClick={handleExportCSV}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[#5A5A40] px-4 py-2.5 sm:py-3 rounded-xl text-[9px] sm:text-xs font-bold uppercase tracking-widest text-white hover:bg-[#4A4A30] transition-all shadow-sm"
            >
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> 
              <span className="truncate">{selectedIds.size > 0 ? `${t('sales.export')} (${selectedIds.size})` : t('sales.export_csv')}</span>
            </button>
          </div>
        </div>

        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-b border-[#E6E6E6] bg-[#FDFDFB]"
            >
              <div className="p-4 sm:p-6 flex flex-wrap gap-4 items-center">
                <div className="space-y-1.5 flex-1 min-w-[200px]">
                  <p className="text-[9px] font-black uppercase tracking-widest text-[#8E9299] ml-1">{t('pos.payment_method')}</p>
                  <div className="flex flex-wrap gap-2">
                    {(['all', 'cash', 'mobile_money', 'credit'] as const).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => setPaymentFilter(mode)}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-[9px] font-bold uppercase tracking-widest transition-all border",
                          paymentFilter === mode
                            ? "bg-[#5A5A40] text-white border-[#5A5A40] shadow-sm"
                            : "bg-white text-[#8E9299] border-[#E6E6E6] hover:bg-[#F5F5F0]"
                        )}
                      >
                        {mode === 'all' ? t('sales.filters.all') :
                         mode === 'cash' ? t('pos.cash') :
                         mode === 'mobile_money' ? t('pos.mobile_money') : t('pos.credit')}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="hidden md:flex bg-[#F5F5F0]/50 px-6 py-4 border-b border-[#E6E6E6] items-center gap-4">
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
                {t('sales.selected_count', { count: selectedIds.size })}
              </span>
            </div>
            
            <div className="flex-1 flex items-center gap-12">
               <button 
                onClick={() => requestSort('customerName')}
                className="text-[10px] font-black uppercase tracking-widest text-[#8E9299] hover:text-[#5A5A40] transition-colors"
               >
                 {t('sales.customer')} {sortConfig?.key === 'customerName' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
               </button>
               <button 
                onClick={() => requestSort('createdAt')}
                className="text-[10px] font-black uppercase tracking-widest text-[#8E9299] hover:text-[#5A5A40] transition-colors"
               >
                 {t('common.date')} {sortConfig?.key === 'createdAt' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
               </button>
               <button 
                onClick={() => requestSort('total')}
                className="text-[10px] font-black uppercase tracking-widest text-[#8E9299] hover:text-[#5A5A40] transition-colors ml-auto pr-20"
               >
                 {t('common.total')} {sortConfig?.key === 'total' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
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
                  "hidden sm:flex w-12 shrink-0 self-stretch items-center justify-center border-r border-[#E6E6E6]",
                  sale.paymentMode === 'credit' ? "bg-red-50/50" : "bg-[#FDFDFB]/50"
                )}>
                  <span className="text-[10px] font-mono font-bold text-[#8E9299]">
                    {index + 1 + (currentPage - 1) * itemsPerPage}
                  </span>
                </div>
                <div className="pl-4 sm:pl-6 shrink-0 flex items-center">
                  <input 
                    type="checkbox" 
                    checked={selectedIds.has(sale.id)}
                    onChange={(e) => {}}
                    onClick={(e) => toggleSelect(sale.id, e)}
                    className="w-4 h-4 rounded border-[#E6E6E6] text-[#5A5A40] focus:ring-[#5A5A40]"
                  />
                </div>
                <button
                  onClick={() => toggleExpand(sale.id)}
                  className="flex-1 flex items-center gap-3 sm:gap-4 px-3 sm:px-6 py-4 sm:py-5 transition-all text-left min-w-0"
                >
                  <div className={cn(
                    "w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0",
                    sale.paymentMode === 'credit' ? "bg-red-100 text-red-600" : "bg-[#F5F5F0] text-[#5A5A40]"
                  )}>
                    {sale.paymentMode === 'credit' ? <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5" /> : <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                      <span className="font-bold text-[#1A1A1A] text-xs sm:text-base truncate max-w-[100px] xs:max-w-none">{sale.customerName || t('pos.direct_sale')}</span>
                      <span className={cn(
                        "px-1.5 sm:px-2 py-0.5 rounded-full text-[7px] sm:text-[8px] font-bold uppercase tracking-widest flex items-center gap-1 whitespace-nowrap",
                        sale.paymentMode === 'credit' ? "bg-red-500 text-white shadow-sm" : 
                        sale.paymentMode === 'mobile_money' ? "bg-blue-500 text-white shadow-sm" :
                        "bg-emerald-50 text-emerald-600"
                      )}>
                        {sale.paymentMode === 'credit' && <AlertCircle className="w-2.5 h-2.5" />}
                        {sale.paymentMode === 'credit' ? t('pos.credit') : (sale.paymentMode === 'mobile_money' ? t('pos.mobile_money') : t('pos.cash'))}
                      </span>
                    </div>
                    <p className="text-[7px] sm:text-[8px] text-[#8E9299] font-mono mt-0.5 truncate shrink-0">{t('pos.ref')}: {sale.id.slice(0, 8)} • {formatDate(sale.createdAt)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-bold text-[#1A1A1A] text-xs sm:text-base">{formatCurrency(sale.total, currentOrg?.currency)}</p>
                    <p className="hidden xs:block text-[8px] sm:text-[10px] text-[#8E9299] font-medium tracking-wider uppercase">{t('sales.by')} {sale.cashierName?.split(' ')[0]}</p>
                  </div>
                  <ChevronDown className={cn("w-3.5 h-3.5 sm:w-5 sm:h-5 text-[#8E9199] transition-transform ml-1 sm:ml-2 uppercase", expandedSale === sale.id && "rotate-180")} />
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
                          <h5 className="text-[10px] uppercase font-bold tracking-[0.2em] text-[#8E9299] border-b border-[#F5F5F0] pb-2">{t('sales.transaction_items')}</h5>
                          <div className="space-y-3">
                             {loadingItems[sale.id] ? (
                               <div className="flex items-center justify-center py-8">
                                 <motion.div 
                                   animate={{ rotate: 360 }}
                                   transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                                   className="w-6 h-6 border-2 border-[#5A5A40] border-t-transparent rounded-full"
                                 />
                               </div>
                             ) : (saleItems[sale.id] || sale.items) && (saleItems[sale.id] || sale.items).length > 0 ? (
                               (saleItems[sale.id] || sale.items).map((item: any, idx: number) => (
                                 <div key={idx} className="flex justify-between items-center text-sm group/item">
                                   <div className="flex flex-col">
                                      <span className="text-[#1A1A1A] font-bold">{item.quantity}x {item.name}</span>
                                      <span className="text-[10px] text-[#8E9299] font-mono">{formatCurrency(item.sellPrice || item.price, currentOrg?.currency)} / {t('pos.units')}</span>
                                   </div>
                                   <span className="font-mono font-bold text-[#5A5A40]">{formatCurrency((item.sellPrice || item.price) * item.quantity, currentOrg?.currency)}</span>
                                 </div>
                               ))
                             ) : (
                               <p className="text-sm italic text-[#8E9299] bg-[#F5F5F0] p-4 rounded-xl text-center">{t('sales.no_items')}</p>
                             )}
                          </div>
                        </div>
                        <div className="bg-white p-6 rounded-[24px] border border-[#E6E6E6] shadow-sm h-fit">
                          <h5 className="text-[10px] uppercase font-bold tracking-[0.2em] text-[#8E9299] mb-4">{t('sales.financial_summary')}</h5>
                          <div className="space-y-3 text-sm">
                            <div className="flex justify-between items-center">
                              <span className="text-[#8E9299] font-medium">{t('pos.payment_method')}</span>
                              <span className="font-bold text-[#1A1A19] capitalize bg-[#F5F5F0] px-3 py-1 rounded-lg text-[11px] font-mono">{sale.paymentMode === 'credit' ? t('pos.credit') : (sale.paymentMode === 'mobile_money' ? t('pos.mobile_money') : t('pos.cash'))}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-[#8E9299] font-medium">{t('sales.collected_by')}</span>
                              <span className="font-bold text-[#1A1A19]">{sale.cashierName}</span>
                            </div>
                            <div className="pt-4 mt-2 border-t border-[#F5F5F0] flex justify-between items-end">
                              <span className="text-[#1A1A19] font-bold uppercase tracking-widest text-[10px]">{t('sales.net_total')}</span>
                              <span className="font-mono text-xl font-bold text-[#1A1A19] leading-none">{formatCurrency(sale.total, currentOrg?.currency)}</span>
                            </div>
                          </div>
                          <div className="flex gap-2 mt-8">
                            <button 
                              onClick={() => handlePrintReceipt(sale)}
                              className="flex-1 py-3 rounded-xl bg-[#1A1A19] text-white text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black transition-all shadow-lg active:scale-[0.98] flex items-center justify-center gap-1"
                            >
                              {t('sales.print_receipt')}
                            </button>
                            <button 
                              onClick={() => handleShareSale(sale)}
                              className="px-4 py-3 rounded-xl bg-[#F5F5F0] text-[#5A5A40] border border-[#E6E6E6] hover:bg-[#EAEAE0] transition-all flex items-center justify-center gap-1 active:scale-[0.98]"
                              title={t('sales.share_details') || "Partager les détails"}
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              <span className="text-[10px] font-bold uppercase tracking-widest sm:inline hidden">{t('sales.share') || "Partager"}</span>
                            </button>
                          </div>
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
              {t('sales.no_sales_found')}
            </div>
          )}
        </div>

        {filteredSales.length > 0 && (
          <div className="bg-[#1A1A19] text-white p-5 sm:p-12 relative overflow-hidden rounded-[24px] sm:rounded-none mx-4 mb-4 sm:mx-0 sm:mb-0">
            <div className="absolute top-0 right-0 w-64 h-64 bg-[#5A5A40] rounded-full blur-[100px] opacity-20 -mr-32 -mt-32" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-[#5A5A40] rounded-full blur-[80px] opacity-10 -ml-24 -mb-24" />
            
            <div className="grid grid-cols-3 gap-3 sm:gap-12 relative z-10 items-start">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-1">
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                    <TrendingUp className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-400" />
                  </div>
                  <p className="text-[6px] sm:text-[10px] font-black uppercase tracking-tight sm:tracking-[0.2em] text-[#8E9299] truncate">{t('sales.total_sales')}</p>
                </div>
                <p className="text-sm sm:text-4xl font-mono font-bold text-white tracking-tighter leading-none truncate">
                  {formatCurrency(totalSales, currentOrg?.currency)}
                </p>
              </div>
              
              <div className="space-y-1 border-l border-white/5 pl-3 sm:pl-12 min-w-0">
                <div className="flex items-center gap-1.5 mb-1">
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-400" />
                  </div>
                  <p className="text-[6px] sm:text-[10px] font-black uppercase tracking-tight sm:tracking-[0.2em] text-[#8E9299] truncate">{t('dashboard.stats.sales_count')}</p>
                </div>
                <p className="text-sm sm:text-4xl font-mono font-bold text-white tracking-tighter leading-none">
                  {transactionCount}
                </p>
              </div>

              <div className="space-y-1 border-l border-white/5 pl-3 sm:pl-12 min-w-0">
                <div className="flex items-center gap-1.5 mb-1">
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                    <CreditCard className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-purple-400" />
                  </div>
                  <p className="text-[6px] sm:text-[10px] font-black uppercase tracking-tight sm:tracking-[0.2em] text-[#8E9299] truncate">{t('sales.average_sale')}</p>
                </div>
                <p className="text-sm sm:text-4xl font-mono font-bold text-white tracking-tighter leading-none truncate">
                  {formatCurrency(averageSale, currentOrg?.currency)}
                </p>
              </div>
            </div>
          </div>
        )}

        {totalPages > 1 && (
          <div className="p-6 border-t border-[#E6E6E6] flex items-center justify-between bg-[#F5F5F0]/20">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">
              {t('sales.pagination_info', { 
                start: (currentPage - 1) * itemsPerPage + 1,
                end: Math.min(currentPage * itemsPerPage, filteredSales.length),
                total: filteredSales.length 
              })}
            </div>
            <div className="flex gap-2">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => prev - 1)}
                className="px-4 py-2 rounded-xl border border-[#E6E6E6] text-[10px] font-bold uppercase tracking-widest bg-white disabled:opacity-50 transition-all hover:bg-[#F5F5F0]"
              >
                {t('common.previous')}
              </button>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => prev + 1)}
                className="px-4 py-2 rounded-xl border border-[#E6E6E6] text-[10px] font-bold uppercase tracking-widest bg-white disabled:opacity-50 transition-all hover:bg-[#F5F5F0]"
              >
                {t('common.next')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
