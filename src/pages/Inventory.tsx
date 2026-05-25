import React, { useState, useEffect, useMemo, useRef } from 'react';
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { uploadImageToImgBB } from '../lib/imgbb';
import { useOrganization } from '../hooks/useOrganization';
import { useAuth } from '../hooks/useAuth';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Plus, Minus, Search, Edit2, Trash2, Package, X, Loader2, Save, Download, Tags, Filter, Scan, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { createPortal } from 'react-dom';
import CategoryManager from '../components/CategoryManager';
import BarcodeScanner from '../components/BarcodeScanner';
import DeleteConfirmationModal from '../components/DeleteConfirmationModal';

import { useTranslation } from 'react-i18next';
import { useSyncQueue } from '../hooks/useSyncQueue';

import { toast } from 'sonner';

export default function Inventory() {
  const { currentOrg, userRole, rolePermissions } = useOrganization();
  const { user } = useAuth();
  const { addToQueue } = useSyncQueue();
  const { t } = useTranslation();
  const canEdit = userRole === 'owner' || rolePermissions?.canEditProducts === true;
  const canDelete = userRole === 'owner' || rolePermissions?.canDeleteProducts === true;
  const canEditPrices = userRole === 'owner' || rolePermissions?.canEditPrices === true;
  const canManageCategories = userRole === 'owner' || rolePermissions?.canManageCategories === true;

  const [products, setProducts] = useState<any[]>([]);
  const [recentAdjustments, setRecentAdjustments] = useState<Record<string, { type: 'up' | 'down'; timestamp: number }>>({});
  const prevStocksRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (products.length === 0) return;

    const newAdjustments: Record<string, { type: 'up' | 'down'; timestamp: number }> = {};
    let changed = false;

    products.forEach((p) => {
      const prevStock = prevStocksRef.current[p.id];
      if (prevStock !== undefined && prevStock !== p.stock) {
        newAdjustments[p.id] = {
          type: p.stock > prevStock ? 'up' : 'down',
          timestamp: Date.now()
        };
        changed = true;

        // Auto-remove adjustment after 1.5s to trigger fade-out
        setTimeout(() => {
          setRecentAdjustments(prev => {
            const next = { ...prev };
            delete next[p.id];
            return next;
          });
        }, 1500);
      }
      prevStocksRef.current[p.id] = p.stock;
    });

    if (changed) {
      setRecentAdjustments(prev => ({ ...prev, ...newAdjustments }));
    }
  }, [products]);
  const [categories, setCategories] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerTarget, setScannerTarget] = useState<'search' | 'form'>('search');
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [productToDelete, setProductToDelete] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const itemsPerPage = 20;

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    buyPrice: 0,
    sellPrice: 0,
    stock: 0,
    minStock: 5,
    categoryId: '',
    category: '', // Label denormalized
    barcode: '',
    imageUrl: ''
  });

  useEffect(() => {
    if (!currentOrg) return;
    const pq = query(collection(db, 'organizations', currentOrg.id, 'products'), where('active', '==', true));
    const cq = collection(db, 'organizations', currentOrg.id, 'categories');

    const unsubProducts = onSnapshot(pq, (snap) => {
      const list: any[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setProducts(list);
    }, (error) => {
      console.error("Products listener error:", error);
    });

    const unsubCategories = onSnapshot(cq, (snap) => {
      setCategories(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsubProducts();
      unsubCategories();
    };
  }, [currentOrg]);

  const handleExportCSV = () => {
    try {
      if (filteredProducts.length === 0) {
        toast.error(t('inventory.no_products_to_export') || 'Aucun produit à exporter');
        return;
      }

      const headers = [
        t('inventory.table.product'),
        t('inventory.table.category'),
        t('inventory.table.barcode'),
        t('inventory.table.stock'),
        t('inventory.form.min_stock'),
        t('inventory.form.buy_price'),
        t('inventory.form.sell_price')
      ];

      const rows = filteredProducts.map(p => [
        p.name,
        p.category || t('inventory.unclassified'),
        p.barcode || '',
        p.stock,
        p.minStock || 5,
        p.buyPrice,
        p.sellPrice
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => {
          const content = String(cell ?? '').replace(/"/g, '""');
          return `"${content}"`;
        }).join(','))
      ].join('\n');

      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `inventory_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      if (document.body.contains(link)) {
        document.body.removeChild(link);
      }
      URL.revokeObjectURL(url);
      
      toast.success(t('inventory.export_success') || 'Inventaire exporté avec succès');
    } catch (error) {
      console.error('Export error:', error);
      toast.error(t('common.error'));
    }
  };

  const handleBarcodeScan = (barcode: string) => {
    if (scannerTarget === 'search') {
      setSearch(barcode);
    } else {
      setFormData(prev => ({ ...prev, barcode }));
    }
    setIsScannerOpen(false);
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(200);
    }
  };

  const filteredProducts = useMemo(() => {
    let result = products.filter(p => {
      const pName = p.name || '';
      const pBarcode = p.barcode || '';
      const matchesSearch = pName.toLowerCase().includes(search.toLowerCase()) || pBarcode.includes(search);
      const matchesCategory = selectedCategory === 'all' || p.categoryId === selectedCategory;
      return matchesSearch && matchesCategory;
    });

    if (sortConfig) {
      result.sort((a, b) => {
        const aValue = a[sortConfig.key];
        const bValue = b[sortConfig.key];
        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [products, search, selectedCategory, sortConfig]);

  const requestSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const paginatedProducts = useMemo(() => {
    return filteredProducts.slice(
      (currentPage - 1) * itemsPerPage,
      currentPage * itemsPerPage
    );
  }, [filteredProducts, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedCategory]);

  const handleOpenModal = (product: any = null) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name,
        buyPrice: product.buyPrice,
        sellPrice: product.sellPrice,
        stock: product.stock,
        minStock: product.minStock || 5,
        categoryId: product.categoryId || '',
        category: product.category || '',
        barcode: product.barcode || '',
        imageUrl: product.imageUrl || ''
      });
    } else {
      setEditingProduct(null);
      setFormData({ name: '', buyPrice: 0, sellPrice: 0, stock: 0, minStock: 5, categoryId: '', category: '', barcode: '', imageUrl: '' });
    }
    setIsModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentOrg) return;

    if (!file.type.startsWith('image/')) {
      alert(t('common.error'));
      return;
    }

    setUploadingImage(true);
    try {
      const url = await uploadImageToImgBB(file);
      setFormData(prev => ({ ...prev, imageUrl: url }));
    } catch (error) {
      console.error("Image upload error:", error);
      alert(t('common.error'));
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCategoryChange = (catId: string) => {
    const cat = categories.find(c => c.id === catId);
    setFormData({ 
      ...formData, 
      categoryId: catId, 
      category: cat ? cat.name : '' 
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrg || !user || !canEdit) return;

    if (!user.emailVerified) {
      const banner = document.getElementById('verification-banner');
      banner?.scrollIntoView({ behavior: 'smooth' });
      alert(t('pos.email_not_verified'));
      return;
    }

    setLoading(true);
    const useOfflineFallback = !navigator.onLine;

    const handleOfflineSubmit = async () => {
      if (editingProduct) {
        await addToQueue('INVENTORY_UPDATE', {
          productId: editingProduct.id,
          formData,
          orgId: currentOrg.id
        });

        // Locally update state so changes display straight away
        setProducts(prev => prev.map(p => p.id === editingProduct.id ? { ...p, ...formData } : p));
        toast.info("Enregistrement de la modification de produit hors-ligne. Synchronisation automatique ultérieure.");
      } else {
        const offId = `off_prod_${Date.now()}`;
        await addToQueue('INVENTORY_ADD', {
          formData,
          orgId: currentOrg.id
        });

        // Locally append state so item displays instantly
        setProducts(prev => [
          {
            id: offId,
            ...formData,
            orgId: currentOrg.id,
            active: true,
            createdAt: new Date().toISOString()
          },
          ...prev
        ]);
        toast.info("Nouveau produit créé hors-ligne ! Il apparaîtra et sera synchronisé dès le retour du réseau.");
      }
      setIsModalOpen(false);
    };

    if (useOfflineFallback) {
      await handleOfflineSubmit();
      setLoading(false);
      return;
    }

    try {
      if (editingProduct) {
        await updateDoc(doc(db, 'organizations', currentOrg.id, 'products', editingProduct.id), {
          ...formData,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'organizations', currentOrg.id, 'products'), {
          ...formData,
          orgId: currentOrg.id,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      setIsModalOpen(false);
    } catch (error: any) {
      const isNetworkError = error?.code === 'unavailable' || 
        error?.message?.toLowerCase().includes('offline') || 
        error?.message?.toLowerCase().includes('network') || 
        error?.message?.toLowerCase().includes('unreachable');

      if (isNetworkError) {
        console.warn("[Inventory] Write failed, falling back to Sync Queue:", error);
        await handleOfflineSubmit();
      } else {
        handleFirestoreError(error, OperationType.WRITE, 'products');
      }
    } finally {
      setLoading(false);
    }
  };

  const updateStock = async (id: string, delta: number) => {
    if (!currentOrg || !canEdit) return;
    const p = products.find(prod => prod.id === id);
    if (!p) return;

    const useOfflineFallback = !navigator.onLine;

    const handleOfflineStock = async () => {
      await addToQueue('STOCK_ADJUST', {
        productId: id,
        delta,
        orgId: currentOrg.id
      });
      // Locally update state instantly
      setProducts(prev => prev.map(prod => prod.id === id ? { ...prod, stock: Math.max(0, (prod.stock || 0) + delta) } : prod));
      toast.info("Ajustement de stock enregistré hors-ligne.");
    };

    if (useOfflineFallback) {
      await handleOfflineStock();
      return;
    }

    try {
      await updateDoc(doc(db, 'organizations', currentOrg.id, 'products', id), {
        stock: Math.max(0, (p.stock || 0) + delta),
        updatedAt: serverTimestamp()
      });
    } catch (error: any) {
      const isNetworkError = error?.code === 'unavailable' || 
        error?.message?.toLowerCase().includes('offline') || 
        error?.message?.toLowerCase().includes('network') || 
        error?.message?.toLowerCase().includes('unreachable');

      if (isNetworkError) {
        console.warn("[Inventory] Stock update failed, falling back to Sync Queue:", error);
        await handleOfflineStock();
      } else {
        console.error(error);
      }
    }
  };

  const handleDelete = async () => {
    if (!currentOrg || !productToDelete || !canDelete) return;
    setLoading(true);

    const useOfflineFallback = !navigator.onLine;

    const handleOfflineDelete = async () => {
      await addToQueue('INVENTORY_DELETE', {
        productId: productToDelete,
        orgId: currentOrg.id
      });
      // Locally update state instantly
      setProducts(prev => prev.map(prod => prod.id === productToDelete ? { ...prod, active: false } : prod));
      setProductToDelete(null);
      toast.info("Suppression de produit enregistrée hors-ligne.");
    };

    if (useOfflineFallback) {
      await handleOfflineDelete();
      setLoading(false);
      return;
    }

    try {
      await updateDoc(doc(db, 'organizations', currentOrg.id, 'products', productToDelete), { active: false });
      setProductToDelete(null);
    } catch (error: any) {
      const isNetworkError = error?.code === 'unavailable' || 
        error?.message?.toLowerCase().includes('offline') || 
        error?.message?.toLowerCase().includes('network') || 
        error?.message?.toLowerCase().includes('unreachable');

      if (isNetworkError) {
        console.warn("[Inventory] Product deletion failed, falling back to Sync Queue:", error);
        await handleOfflineDelete();
      } else {
        handleFirestoreError(error, OperationType.WRITE, 'products');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 sm:gap-6">
        <div>
          <h2 className="text-2xl sm:text-4xl font-sans font-bold text-[#1A1A19]"><span>{t('inventory.title')}</span></h2>
          <p className="text-xs sm:text-base text-[#8E9299] mt-1"><span>{t('inventory.subtitle')}</span></p>
        </div>
        <div className="flex flex-wrap gap-2 sm:gap-3 w-full sm:w-auto">
          {canManageCategories && (
            <button
              onClick={() => setIsCatModalOpen(true)}
              className="flex-1 sm:flex-none px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl sm:rounded-2xl border border-[#E6E6E6] bg-white flex items-center justify-center gap-2 font-bold text-[9px] sm:text-[10px] uppercase tracking-widest hover:bg-[#F5F5F0] transition-all text-[#5A5A40] shadow-sm"
            >
              <Tags className="w-4 h-4" /> <span>{t('inventory.categories')}</span>
            </button>
          )}
          {canEdit && (
            <button
              onClick={() => handleOpenModal()}
              className="flex-1 sm:flex-none bg-[#1A1A19] text-white px-4 sm:px-8 py-3.5 sm:py-4 rounded-xl sm:rounded-2xl flex items-center justify-center gap-2 font-bold text-[9px] sm:text-[10px] uppercase tracking-widest hover:bg-black transition-all shadow-xl shadow-black/10 active:scale-95"
            >
              <Plus className="w-5 h-5" /> <span>{t('inventory.add_product')}</span>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4 sm:space-y-6">
        <div className="flex flex-col md:flex-row gap-3 sm:gap-4 items-center">
          <div className="relative flex-1 w-full group">
            <Search className="absolute left-4 sm:left-5 top-1/2 -translate-y-1/2 text-[#8E9299] w-4 h-4 sm:w-5 sm:h-5 group-focus-within:text-[#5A5A40] transition-colors" />
            <input
              type="text"
              placeholder={t('inventory.search_placeholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 sm:pl-14 pr-12 sm:pr-14 py-3 sm:py-4 rounded-xl sm:rounded-2xl bg-white border border-[#E6E6E6] outline-none focus:border-[#5A5A40] focus:ring-4 focus:ring-[#5A5A40]/5 transition-all shadow-sm text-xs sm:text-sm font-medium"
            />
            <button 
              onClick={() => {
                setScannerTarget('search');
                setIsScannerOpen(true);
              }}
              className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 p-1.5 sm:p-2 bg-[#F5F5F0] rounded-lg sm:rounded-xl text-[#5A5A40] hover:bg-[#E6E6E6] transition-colors"
            >
              <Scan className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
          <div className="relative w-full md:w-64">
            <Filter className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8E9299] w-3 h-3 sm:w-4 sm:h-4" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full pl-10 pr-10 py-3 sm:py-4 rounded-xl sm:rounded-2xl bg-white border border-[#E6E6E6] outline-none appearance-none cursor-pointer text-xs sm:text-sm font-medium focus:border-[#5A5A40] transition-all shadow-sm"
            >
              <option value="all">{t('pos.all_categories')}</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-[#8E9299] w-3 h-3 sm:w-4 sm:h-4 pointer-events-none" />
          </div>
          <div className="flex gap-2 w-full md:w-auto">
            <button 
              onClick={handleExportCSV}
              className="flex-1 md:flex-none p-3.5 sm:p-4 bg-white border border-[#E6E6E6] rounded-xl sm:rounded-2xl text-[#5A5A40] hover:bg-[#F5F5F0] shadow-sm transition-all active:scale-95 flex items-center justify-center"
            >
              <Download className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="bg-white rounded-[24px] sm:rounded-[40px] border border-[#E6E6E6] shadow-2xl shadow-black/5 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F5F5F0] bg-[#FDFDFB]">
                  <th className="hidden lg:table-cell px-8 py-5 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] w-16">#</th>
                  <th className="hidden sm:table-cell px-4 py-5 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] w-20"><span>{t('inventory.table.image')}</span></th>
                  <th 
                    className="px-4 sm:px-6 py-4 sm:py-5 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299] cursor-pointer hover:text-[#5A5A40] transition-colors"
                    onClick={() => requestSort('name')}
                  >
                    <div className="flex items-center gap-2">
                       <span>{t('inventory.table.product')}</span>
                       {sortConfig?.key === 'name' && <span className="text-[8px]">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>}
                    </div>
                  </th>
                  <th 
                    className="hidden lg:table-cell px-6 py-5 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] cursor-pointer hover:text-[#5A5A40] transition-colors"
                    onClick={() => requestSort('category')}
                  >
                    <div className="flex items-center gap-2">
                       <span>{t('inventory.table.category')}</span>
                       {sortConfig?.key === 'category' && <span className="text-[8px]">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>}
                    </div>
                  </th>
                  <th 
                    className="px-4 sm:px-6 py-4 sm:py-5 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299] cursor-pointer hover:text-[#5A5A40] transition-colors"
                    onClick={() => requestSort('stock')}
                  >
                    <div className="flex items-center gap-2">
                      <span>{t('inventory.table.stock')}</span>
                      {sortConfig?.key === 'stock' && <span className="text-[8px]">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>}
                    </div>
                  </th>
                  <th 
                    className="hidden md:table-cell px-6 py-5 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] cursor-pointer hover:text-[#5A5A40] transition-colors"
                    onClick={() => requestSort('sellPrice')}
                  >
                    <div className="flex items-center gap-2">
                      <span>{t('inventory.table.price')}</span>
                      {sortConfig?.key === 'sellPrice' && <span className="text-[8px]">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>}
                    </div>
                  </th>
                  <th className="px-4 sm:px-8 py-4 sm:py-5 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299] text-right"><span>{t('common.actions')}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F5F0]">
                {paginatedProducts.map((p, index) => {
                  const adjustment = recentAdjustments[p.id];
                  const isUp = adjustment && adjustment.type === 'up';
                  const isDown = adjustment && adjustment.type === 'down';

                  return (
                    <tr
                      key={p.id}
                      className={cn(
                        "group hover:bg-[#FDFDFB] transition-all duration-500",
                        isUp && "bg-emerald-500/15 hover:bg-emerald-500/20 shadow-inner",
                        isDown && "bg-red-500/15 hover:bg-red-500/20 shadow-inner"
                      )}
                    >
                      <td className="hidden lg:table-cell px-8 py-5">
                        <span className="text-[10px] font-mono font-bold text-[#8E9299]">
                          {index + 1 + (currentPage - 1) * itemsPerPage}
                        </span>
                      </td>
                      <td className="hidden sm:table-cell px-4 py-5">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-[#F5F5F0] overflow-hidden flex items-center justify-center border border-[#E6E6E6]">
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <Package className="w-5 h-5 sm:w-6 sm:h-6 text-[#8E9299]/30" />
                          )}
                        </div>
                      </td>
                      <td className="px-4 sm:px-6 py-3 sm:py-5">
                        <div className="flex items-center gap-3 sm:gap-4">
                          <div className={cn(
                            "w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center font-sans text-xs sm:text-sm font-bold transition-all shrink-0",
                            "bg-[#F5F5F0] text-[#5A5A40] group-hover:bg-[#5A5A40] group-hover:text-white"
                          )}>
                            {(p.name?.[0] || 'P').toUpperCase()}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-xs sm:text-sm font-bold text-[#1A1A19] group-hover:text-[#5A5A40] transition-colors truncate pr-4"><span>{p.name}</span></span>
                            {p.barcode && <span className="text-[7px] sm:text-[8px] font-mono text-[#8E9299] tracking-tighter truncate"><span>{p.barcode}</span></span>}
                          </div>
                        </div>
                      </td>
                      <td className="hidden lg:table-cell px-6 py-5">
                        <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299] bg-[#F5F5F0] px-2 py-1 rounded-lg">
                          <span>{p.category || t('inventory.unclassified')}</span>
                        </span>
                      </td>
                      <td className="px-4 sm:px-6 py-4 sm:py-5">
                        <div className="flex items-center gap-2 sm:gap-3">
                          <div className={cn(
                            "inline-flex items-center px-2 sm:px-2.5 py-1 rounded-lg text-[8px] sm:text-[9px] font-black uppercase tracking-widest whitespace-nowrap",
                            p.stock <= 0 ? "bg-red-50 text-red-600" : 
                            p.stock <= (p.minStock || 5) ? "bg-amber-50 text-amber-600 animate-pulse" : 
                            "bg-emerald-50 text-emerald-600"
                          )}>
                            <span>{p.stock}</span> <span className="hidden xs:inline ml-1"><span>{t('pos.units')}</span></span>
                          </div>
                          {canEdit && (
                            <div className="hidden sm:flex opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                              <button 
                                onClick={() => updateStock(p.id, -1)}
                                className="p-1 hover:bg-red-50 text-red-400 rounded-lg"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <button 
                                onClick={() => updateStock(p.id, 1)}
                                className="p-1 hover:bg-emerald-50 text-emerald-400 rounded-lg"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="hidden md:table-cell px-6 py-5">
                        <span className="text-[12px] sm:text-sm font-mono font-bold text-[#1A1A19]">
                          {formatCurrency(p.sellPrice, currentOrg?.currency)}
                        </span>
                      </td>
                      <td className="px-4 sm:px-8 py-4 sm:py-5 text-right">
                        <div className="flex gap-1 justify-end">
                          {canEdit && (
                            <button 
                              onClick={() => handleOpenModal(p)} 
                              className="p-1.5 sm:p-2.5 hover:bg-[#F5F5F0] rounded-lg sm:rounded-xl text-[#8E9299] hover:text-[#5A5A40] transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button 
                              onClick={() => setProductToDelete(p.id)} 
                              className="p-1.5 sm:p-2.5 hover:bg-red-50 rounded-lg sm:rounded-xl text-red-400 hover:text-red-600 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          
          {filteredProducts.length === 0 && (
            <div className="py-20 text-center text-[#8E9299]">
              <div className="w-16 h-16 bg-[#F5F5F0] rounded-full flex items-center justify-center mx-auto mb-4">
                <Search className="w-8 h-8 opacity-20" />
              </div>
              <p className="text-sm font-bold text-[#1A1A19]">{t('inventory.no_products')}</p>
              <p className="text-[10px] uppercase tracking-widest mt-1">{t('inventory.try_another')}</p>
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <div className="p-6 border-t border-[#E6E6E6] flex items-center justify-between bg-[#F5F5F0]/20">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">
              {t('common.page')} {currentPage} / {totalPages}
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

      <ProductModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        editingProduct={editingProduct}
        formData={formData}
        setFormData={setFormData}
        handleSubmit={handleSubmit}
        handleImageUpload={handleImageUpload}
        handleCategoryChange={handleCategoryChange}
        categories={categories}
        uploadingImage={uploadingImage}
        loading={loading}
        canEditPrices={canEditPrices}
        setIsScannerOpen={setIsScannerOpen}
        setScannerTarget={setScannerTarget}
        t={t}
      />

      <CategoryManager 
        isOpen={isCatModalOpen} 
        onClose={() => setIsCatModalOpen(false)} 
      />

      <BarcodeScanner 
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScan={handleBarcodeScan}
      />

      <DeleteConfirmationModal
        isOpen={!!productToDelete}
        onClose={() => setProductToDelete(null)}
        onConfirm={handleDelete}
        loading={loading}
        title={t('inventory.delete_product')}
        message={t('inventory.delete_confirm')}
      />
    </div>
  );
}

function ProductModal({ 
  isOpen, 
  onClose, 
  editingProduct, 
  formData, 
  setFormData, 
  handleSubmit, 
  handleImageUpload, 
  handleCategoryChange, 
  categories, 
  uploadingImage, 
  loading, 
  canEditPrices,
  setIsScannerOpen,
  setScannerTarget,
  t 
}: any) {
  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence mode="wait">
      {isOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-2 sm:p-4 bg-[#141414]/40 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="bg-white rounded-[24px] sm:rounded-[40px] w-full max-w-lg overflow-hidden shadow-2xl border border-[#E6E6E6] max-h-[95vh] flex flex-col z-[10001]"
          >
            <div className="bg-[#1A1A19] p-4 sm:p-6 flex justify-between items-center text-white shrink-0">
              <h3 className="text-lg sm:text-xl font-sans font-medium">
                <span>{editingProduct ? t('inventory.edit_product') : t('inventory.new_product')}</span>
              </h3>
              <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 sm:p-8 space-y-4 sm:space-y-6 overflow-y-auto custom-scrollbar">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.form.name')}</span></label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 text-sm"
                    placeholder={t('inventory.form.name_placeholder')}
                  />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.table.category')}</span></label>
                <select
                  value={formData.categoryId}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-medium text-sm"
                >
                  <option value="">{t('inventory.form.select_category')}</option>
                  {categories.map((cat: any) => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.form.buy_price')}</span></label>
                  <input
                    type="number"
                    required
                    disabled={!canEditPrices}
                    value={formData.buyPrice}
                    onChange={(e) => setFormData({ ...formData, buyPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono disabled:opacity-50 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.form.sell_price')}</span></label>
                  <input
                    type="number"
                    required
                    disabled={!canEditPrices}
                    value={formData.sellPrice}
                    onChange={(e) => setFormData({ ...formData, sellPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono disabled:opacity-50 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.form.initial_stock')}</span></label>
                  <input
                    type="number"
                    required
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.form.min_stock')}</span></label>
                  <input
                    type="number"
                    value={formData.minStock}
                    onChange={(e) => setFormData({ ...formData, minStock: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.form.image')}</span></label>
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl sm:rounded-2xl bg-[#F5F5F0] border-2 border-dashed border-[#E6E6E6] flex items-center justify-center overflow-hidden relative group shrink-0">
                    {formData.imageUrl ? (
                      <>
                        <img src={formData.imageUrl} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, imageUrl: '' })}
                          className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
                        >
                          <Trash2 className="w-4 h-4 sm:w-5 sm:h-5" />
                        </button>
                      </>
                    ) : (
                      <Package className="w-6 h-6 sm:w-8 sm:h-8 text-[#8E9299]/30" />
                    )}
                    {uploadingImage && (
                      <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
                        <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 animate-spin text-[#5A5A40]" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <label className="inline-flex items-center px-3 sm:px-4 py-2 border border-[#E6E6E6] rounded-lg sm:rounded-xl text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#5A5A40] cursor-pointer hover:bg-[#F5F5F0] transition-colors">
                      <span>{formData.imageUrl ? t('inventory.form.change_image') : t('inventory.form.select_image')}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                        className="hidden"
                      />
                    </label>
                    <p className="text-[8px] text-[#8E9299] mt-1.5 uppercase tracking-tight"><span>{t('inventory.form.supported_formats')}</span></p>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2"><span>{t('inventory.form.barcode')}</span></label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={formData.barcode}
                    onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                    className="flex-1 px-4 py-2.5 sm:py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono text-sm"
                    placeholder={t('inventory.form.barcode_placeholder')}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setScannerTarget('form');
                      setIsScannerOpen(true);
                    }}
                    className="p-2.5 sm:p-3 bg-[#F5F5F0] rounded-xl text-[#5A5A40] hover:bg-[#E6E6E6]"
                  >
                    <Scan className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="flex gap-3 sm:gap-4 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 px-4 py-3 rounded-xl sm:rounded-2xl border border-[#E6E6E6] font-bold uppercase tracking-widest text-[10px] sm:text-xs h-12 sm:h-14"
                >
                  <span>{t('common.cancel')}</span>
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-4 py-3 rounded-xl sm:rounded-2xl bg-[#5A5A40] text-white font-bold uppercase tracking-widest text-[10px] sm:text-xs flex items-center justify-center gap-2 transition-all hover:bg-[#4A4A30] h-12 sm:h-14"
                >
                  {loading ? <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin" /> : <><Save className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> <span>{t('common.save')}</span></>}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
