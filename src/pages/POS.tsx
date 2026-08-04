import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, serverTimestamp, runTransaction } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { useAuth } from '../hooks/useAuth';
import { formatCurrency, cn } from '../lib/utils';
import { Search, Plus, Minus, ShoppingCart, Trash2, CreditCard, Wallet, User as UserIcon, Loader2, CheckCircle2, Scan, ArrowUpRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import BarcodeScanner from '../components/BarcodeScanner';

import { useNotifications } from '../hooks/useNotifications';
import { useSyncQueue } from '../hooks/useSyncQueue';
import { toast } from 'sonner';

import { useTranslation } from 'react-i18next';
import { playAddToCartSound, playSaleSuccessSound } from '../lib/sounds';

export default function POS() {
  const { currentOrg, userRole } = useOrganization();
  const { user } = useAuth();
  const { sendNotification } = useNotifications();
  const { addToQueue } = useSyncQueue();
  const { t } = useTranslation();
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [cart, setCart] = useState<any[]>([]);
  const [isCartLoaded, setIsCartLoaded] = useState(false);
  const [paymentMode, setPaymentMode] = useState<'cash' | 'mobile_money' | 'credit'>('cash');
  const [customerName, setCustomerName] = useState('');
  const [loading, setLoading] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [success, setSuccess] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [showFab, setShowFab] = useState(true);
  const checkoutRef = React.useRef<HTMLDivElement>(null);
  const itemsPerPage = 20;

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowFab(!entry.isIntersecting);
      },
      { threshold: 0.1 }
    );

    if (checkoutRef.current) {
      observer.observe(checkoutRef.current);
    }

    return () => observer.disconnect();
  }, [cart.length]);

  useEffect(() => {
    if (!currentOrg) return;
    const pq = query(collection(db, 'organizations', currentOrg.id, 'products'), where('active', '==', true));
    const cq = collection(db, 'organizations', currentOrg.id, 'categories');

    const unsubProducts = onSnapshot(pq, (snap) => {
      const list: any[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setProducts(list);
    }, (error) => {
      console.warn("Products listener notice:", error?.message || error);
    });

    const unsubCategories = onSnapshot(cq, (snap) => {
      setCategories(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsubProducts();
      unsubCategories();
    };
  }, [currentOrg]);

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

  // Load cart from localStorage
  useEffect(() => {
    if (!currentOrg) return;
    const savedCart = localStorage.getItem(`cart-store-${currentOrg.id}`);
    if (savedCart) {
      try {
        setCart(JSON.parse(savedCart));
      } catch (e) {
        console.error("Error loading saved cart:", e);
      }
    }
    setIsCartLoaded(true);
  }, [currentOrg]);

  // Save cart to localStorage
  useEffect(() => {
    if (!currentOrg || !isCartLoaded) return;
    localStorage.setItem(`cart-store-${currentOrg.id}`, JSON.stringify(cart));
    // Reset confirmation if cart changes
    setIsConfirming(false);
  }, [cart, currentOrg, isCartLoaded]);

  // Reset confirmation if payment mode or customer changes
  useEffect(() => {
    setIsConfirming(false);
  }, [paymentMode, customerName]);

  const clearCart = useCallback(() => {
    if (window.confirm(t('pos.clear_cart_confirm'))) {
      setCart([]);
      if (currentOrg) {
        localStorage.removeItem(`cart-store-${currentOrg.id}`);
      }
    }
  }, [currentOrg, t]);

  const addToCart = useCallback((product: any) => {
    let success = false;
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          alert(t('pos.insufficient_stock'));
          return prev;
        }
        success = true;
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      if (product.stock <= 0) {
        alert(t('pos.out_of_stock'));
        return prev;
      }
      success = true;
      return [...prev, { ...product, quantity: 1 }];
    });
    
    if (success) {
      playAddToCartSound();
    }
  }, [t]);

  const handleBarcodeScan = (barcode: string) => {
    const product = products.find(p => p.barcode === barcode);
    if (product) {
      addToCart(product);
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(200);
      }
    } else {
      alert(t('pos.barcode_not_found', { barcode }));
    }
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = Math.max(0, item.quantity + delta);
        if (delta > 0 && newQty > item.quantity) {
          playAddToCartSound();
        }
        return { ...item, quantity: newQty };
      }
      return item;
    }).filter(item => item.quantity > 0));
  };

  const total = cart.reduce((sum, item) => sum + (item.sellPrice * item.quantity), 0);

  const handleSubmit = async () => {
    if (cart.length === 0 || !currentOrg || !user) return;
    
    // Validation 1: Email verification
    if (!user.emailVerified) {
      const banner = document.getElementById('verification-banner');
      banner?.scrollIntoView({ behavior: 'smooth' });
      alert(t('pos.email_not_verified'));
      return;
    }

    // Validation 2: Credit payment requirements
    if (paymentMode === 'credit' && !customerName.trim()) {
      alert(t('pos.customer_name_required_for_credit'));
      return;
    }

    // Validation 3: Confirmation transition
    if (!isConfirming) {
      setIsConfirming(true);
      return;
    }

    setLoading(true);
    setIsConfirming(false);

    try {
      const lowStockItems: { name: string, stock: number }[] = [];
      const useOfflineFallback = !navigator.onLine;

      const triggerOfflineCheckout = async () => {
        const payload = {
          cart,
          total,
          paymentMode,
          customerName,
          cashierId: user.uid,
          cashierName: user.displayName || t('team.roles.cashier.title'),
          orgId: currentOrg.id
        };

        await addToQueue('SALE_CHECKOUT', payload);

        // Subtract locally from current react state of products so inventory remains visually correct
        setProducts(prevProducts => prevProducts.map(p => {
          const cartItem = cart.find(item => item.id === p.id);
          if (cartItem) {
            const newStock = Math.max(0, (p.stock || 0) - cartItem.quantity);
            if (newStock <= (p.minStock || 0)) {
              lowStockItems.push({ name: p.name, stock: newStock });
            }
            return { ...p, stock: newStock };
          }
          return p;
        }));

        toast.info("Vente enregistrée hors-ligne ! Elle sera synchronisée automatiquement une fois connecté.", {
          duration: 5000,
        });

        // Trigger notifications locally (fallback)
        for (const item of lowStockItems) {
          await sendNotification({
            title: t('pos.low_stock_title'),
            message: t('pos.low_stock_message', { name: item.name, stock: item.stock }),
            type: 'warning',
            actionUrl: 'inventory'
          });
        }

        // Clean cart & clear
        setCart([]);
        if (currentOrg) {
          localStorage.removeItem(`cart-store-${currentOrg.id}`);
        }
        setCustomerName('');
        setSuccess(true);
        playSaleSuccessSound();
        setTimeout(() => setSuccess(false), 2000);
      };

      if (useOfflineFallback) {
        await triggerOfflineCheckout();
        setLoading(false);
        return;
      }

      try {
        await runTransaction(db, async (transaction) => {
          // Validation 4: Stock validation inside transaction (Read before write)
          const productUpdates: { ref: any, id: string, currentStock: number, newStock: number, quantity: number, name: string, minStock: number }[] = [];
          
          for (const item of cart) {
            const prodRef = doc(db, 'organizations', currentOrg.id, 'products', item.id);
            const prodDoc = await transaction.get(prodRef);
            
            if (!prodDoc.exists()) {
              throw new Error(t('common.error'));
            }
            
            const data = prodDoc.data();
            const currentStock = data.stock || 0;
            const minStock = data.minStock || 0;

            if (currentStock < item.quantity) {
              throw new Error(`${t('pos.insufficient_stock')} (${item.name})`);
            }
            
            const newStock = currentStock - item.quantity;
            productUpdates.push({
              ref: prodRef,
              id: item.id,
              currentStock,
              newStock,
              quantity: item.quantity,
              name: item.name,
              minStock
            });

            if (newStock <= minStock) {
              lowStockItems.push({ name: item.name, stock: newStock });
            }
          }

          const saleRef = doc(collection(db, 'organizations', currentOrg.id, 'sales'));
          
          // Execute stock updates and record audit stock_movements
          productUpdates.forEach(update => {
            transaction.update(update.ref, {
              stock: update.newStock,
              updatedAt: serverTimestamp()
            });

            const moveRef = doc(collection(db, 'organizations', currentOrg.id, 'stock_movements'));
            transaction.set(moveRef, {
              orgId: currentOrg.id,
              productId: update.id,
              productName: update.name,
              quantityDelta: -update.quantity,
              stockBefore: update.currentStock,
              stockAfter: update.newStock,
              type: 'VENTE_AUTO',
              userId: user.uid,
              userEmail: user.email || '',
              userName: user.displayName || t('team.roles.cashier.title'),
              userRole: userRole || 'CASHIER',
              reason: `Vente POS Ticket #${saleRef.id.slice(0, 8)}`,
              saleId: saleRef.id,
              createdAt: serverTimestamp()
            });
          });

          const saleRows = cart.map(item => ({
            productId: item.id,
            name: item.name,
            quantity: item.quantity,
            price: item.sellPrice,
            subtotal: item.sellPrice * item.quantity,
            orgId: currentOrg.id,
          }));

          transaction.set(saleRef, {
            total,
            itemsCount: cart.length,
            paymentMode,
            cashierId: user.uid,
            cashierName: user.displayName || t('team.roles.cashier.title'),
            orgId: currentOrg.id,
            customerName: customerName || null,
            isCredit: paymentMode === 'credit',
            createdAt: serverTimestamp(),
          });

          // Add sale items
          saleRows.forEach(row => {
            const itemRef = doc(collection(db, 'organizations', currentOrg.id, 'sales', saleRef.id, 'items'));
            transaction.set(itemRef, { ...row, saleId: saleRef.id });
          });

          if (paymentMode === 'credit') {
            const creditRef = doc(collection(db, 'organizations', currentOrg.id, 'credits'));
            transaction.set(creditRef, {
              saleId: saleRef.id,
              customerName: customerName || t('modals.delete.customer'),
              totalAmount: total,
              paidAmount: 0,
              status: 'pending',
              orgId: currentOrg.id,
              updatedAt: serverTimestamp()
            });
          }
        });

        // Send low stock notifications
        for (const item of lowStockItems) {
          await sendNotification({
            title: t('pos.low_stock_title'),
            message: t('pos.low_stock_message', { name: item.name, stock: item.stock }),
            type: 'warning',
            actionUrl: 'inventory'
          });
        }

        // Send sale success notification for owners
        await sendNotification({
          title: t('pos.new_sale_title'),
          message: t('pos.new_sale_message', { 
            total: formatCurrency(total, currentOrg.currency), 
            cashier: user.displayName || t('settings.role_cashier')
          }),
          type: 'success',
          actionUrl: 'sales'
        });

        // Cart reduction (cleanup) only happens after successful transaction
        setCart([]);
        if (currentOrg) {
          localStorage.removeItem(`cart-store-${currentOrg.id}`);
        }
        setCustomerName('');
        setSuccess(true);
        playSaleSuccessSound();
        setTimeout(() => setSuccess(false), 2000);
      } catch (txnError: any) {
        const isNetworkError = txnError?.code === 'unavailable' || 
          txnError?.message?.toLowerCase().includes('offline') || 
          txnError?.message?.toLowerCase().includes('network') || 
          txnError?.message?.toLowerCase().includes('unreachable') ||
          txnError?.message?.toLowerCase().includes('could not reach') || 
          txnError?.message?.toLowerCase().includes('timeout');

        if (isNetworkError) {
          console.warn("[POS] Firestore online transaction failed, fallback to Sync Queue:", txnError);
          await triggerOfflineCheckout();
        } else {
          throw txnError;
        }
      }
    } catch (error: any) {
      if (error instanceof Error && (error.message.includes('Stock') || error.message.includes('n\'existe plus'))) {
        alert(error.message);
      } else {
        handleFirestoreError(error, OperationType.WRITE, 'sales');
      }
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="flex flex-col lg:flex-row gap-4 sm:gap-8 h-full relative">
      {/* Products Selection */}
        <div className="flex-1 flex flex-col min-w-0 transition-all duration-500">
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mb-4 sm:mb-6 px-1">
            <div className="relative flex-1 group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8E9299] w-4 h-4 sm:w-5 sm:h-5 group-focus-within:text-[#5A5A40] transition-colors" />
              <input
                type="text"
                placeholder={t('pos.search_placeholder')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 sm:pl-12 pr-4 py-3 sm:py-4 rounded-xl sm:rounded-2xl bg-white border border-[#E6E6E6] focus:border-[#5A5A40] focus:ring-4 focus:ring-[#5A5A40]/5 outline-none transition-all shadow-sm text-[12px] sm:text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setIsScannerOpen(true)}
                className="flex-1 sm:flex-none px-4 sm:px-6 py-3 sm:py-4 bg-white border border-[#E6E6E6] rounded-xl sm:rounded-2xl text-[#5A5A40] hover:bg-[#F5F5F0] transition-all shadow-sm flex items-center justify-center gap-2 font-bold text-[9px] sm:text-[10px] uppercase tracking-widest active:scale-95"
              >
                <Scan className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="hidden xs:inline sm:hidden lg:inline"><span>{t('pos.scan')}</span></span>
              </button>
              <button
                onClick={() => {
                  const cartElement = document.getElementById('mobile-cart');
                  if (cartElement) {
                    cartElement.scrollIntoView({ behavior: 'smooth' });
                  } else {
                    alert(t('pos.empty_cart'));
                  }
                }}
                className="lg:hidden flex-1 sm:flex-none px-4 sm:px-6 py-3 sm:py-4 bg-[#1A1A19] text-white rounded-xl sm:rounded-2xl flex items-center justify-center gap-2 font-bold text-[9px] sm:text-[10px] uppercase tracking-widest shadow-xl relative active:scale-95"
              >
                <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5" />
                <span>{t('pos.cart')}</span>
                {cart.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 sm:w-5 sm:h-5 bg-[#5A5A40] text-white text-[8px] sm:text-[10px] rounded-full flex items-center justify-center animate-bounce">
                    <span>{cart.reduce((s, i) => s + i.quantity, 0)}</span>
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="min-w-0">
            <div className="bg-white rounded-[24px] sm:rounded-[40px] border border-[#E6E6E6] shadow-xl overflow-hidden flex flex-col">
              {/* Categories Integrated into Table Header Area */}
              <div className="px-4 sm:px-6 pt-4 sm:pt-6 pb-1 sm:pb-2 border-b border-[#F5F5F0] bg-[#FDFDFB]">
                <div className="flex gap-2 overflow-x-auto pb-3 sm:pb-4 custom-scrollbar no-scrollbar">
                  <button
                    onClick={() => setSelectedCategory('all')}
                    className={cn(
                      "px-4 sm:px-6 py-2 sm:py-3 rounded-xl sm:rounded-2xl text-[9px] sm:text-[10px] font-black uppercase tracking-[0.15em] sm:tracking-[0.2em] whitespace-nowrap transition-all shadow-sm border",
                      selectedCategory === 'all' 
                        ? "bg-[#1A1A19] border-[#1A1A19] text-white shadow-lg" 
                        : "bg-white border-[#E6E6E6] text-[#8E9299] hover:border-[#1A1A19] hover:text-[#1A1A19]"
                    )}
                  >
                    <span>{t('pos.all_categories')}</span>
                  </button>
                  {categories.map(cat => (
                    <button
                      key={cat.id}
                      onClick={() => setSelectedCategory(cat.id)}
                      className={cn(
                        "px-4 sm:px-6 py-2 sm:py-3 rounded-xl sm:rounded-2xl text-[9px] sm:text-[10px] font-black uppercase tracking-[0.15em] sm:tracking-[0.2em] whitespace-nowrap transition-all shadow-sm border",
                        selectedCategory === cat.id 
                          ? "bg-[#1A1A19] border-[#1A1A19] text-white shadow-lg" 
                          : "bg-white border-[#E6E6E6] text-[#8E9299] hover:border-[#1A1A19] hover:text-[#1A1A19]"
                      )}
                    >
                      <span>{cat.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-separate border-spacing-0 table-auto">
                  <thead>
                    <tr className="bg-[#FDFDFB]">
                  <th className="hidden lg:table-cell pl-6 pr-2 py-4 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299]/70 w-10 text-center border-b border-[#F5F5F0]">#</th>
                  <th className="hidden sm:table-cell px-2 py-4 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299]/70 w-14 border-b border-[#F5F5F0]"><span>{t('inventory.table.image', { defaultValue: 'Image' })}</span></th>
                  <th 
                    className="px-4 py-3 sm:py-4 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299] cursor-pointer hover:text-[#5A5A40] transition-colors border-b border-[#F5F5F0]"
                    onClick={() => requestSort('name')}
                  >
                    <div className="flex items-center gap-1">
                       <span>{t('inventory.table.product')}</span>
                       {sortConfig?.key === 'name' ? (
                         <span className="text-emerald-500 font-bold">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>
                       ) : <ArrowUpRight className="w-2 sm:w-2.5 h-2 sm:h-2.5 opacity-20" />}
                    </div>
                  </th>
                  <th 
                    className="hidden md:table-cell px-4 py-4 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299] cursor-pointer hover:text-[#5A5A40] transition-colors border-b border-[#F5F5F0]"
                    onClick={() => requestSort('stock')}
                  >
                    <div className="flex items-center gap-1">
                      <span>{t('inventory.table.stock')}</span>
                      {sortConfig?.key === 'stock' ? (
                        <span className="text-emerald-500 font-bold">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>
                      ) : <ArrowUpRight className="w-2.5 h-2.5 opacity-20" />}
                    </div>
                  </th>
                  <th 
                    className="px-4 py-3 sm:py-4 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299] cursor-pointer hover:text-[#5A5A40] transition-colors border-b border-[#F5F5F0]"
                    onClick={() => requestSort('sellPrice')}
                  >
                    <div className="flex items-center gap-1">
                      <span>{t('inventory.table.price')}</span>
                      {sortConfig?.key === 'sellPrice' ? (
                        <span className="text-emerald-500 font-bold">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>
                      ) : <ArrowUpRight className="w-2 sm:w-2.5 h-2 sm:h-2.5 opacity-20" />}
                    </div>
                  </th>
                  <th className="pl-4 pr-4 sm:pr-6 py-3 sm:py-4 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299]/70 text-right w-20 sm:w-32 border-b border-[#F5F5F0]"><span>{t('common.actions')}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F5F0]">
                {paginatedProducts.map((product, index) => {
                  const cartItem = cart.find(item => item.id === product.id);
                  return (
                    <tr
                      key={product.id}
                      className={cn(
                        "group transition-all border-l-4 border-transparent",
                        product.stock <= 0 ? "opacity-60 cursor-not-allowed" : "cursor-pointer hover:bg-[#F5F5F0]/50 hover:border-l-[#5A5A40]",
                        cartItem ? "bg-emerald-50/20 border-l-emerald-500" : ""
                      )}
                      onClick={() => product.stock > 0 && addToCart(product)}
                    >
                        <td className="hidden lg:table-cell pl-6 pr-2 py-4 text-center relative">
                          {cartItem && (
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.4)]" />
                          )}
                          <span className="text-[10px] font-mono font-bold text-[#8E9299]">
                            {String(index + 1 + (currentPage - 1) * itemsPerPage).padStart(2, '0')}
                          </span>
                        </td>
                        <td className="hidden sm:table-cell px-2 py-4">
                          <div className={cn(
                            "w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center font-serif text-[10px] sm:text-sm font-bold transition-all relative border overflow-hidden",
                            product.stock <= 0 
                              ? "bg-[#F5F5F0] border-transparent text-[#8E9299]" 
                              : cartItem 
                              ? "bg-emerald-500 border-emerald-500 text-white shadow-lg shadow-emerald-500/20" 
                              : "bg-[#FDFDFB] border-[#F5F5F0] text-[#5A5A40] group-hover:border-[#5A5A40]/30 group-hover:bg-white"
                          )}>
                            {product.imageUrl ? (
                              <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <span>{(product.name?.[0] || 'P').toUpperCase()}</span>
                            )}
                            {cartItem && (
                              <div className="absolute -top-1 -right-1 w-4 h-4 sm:w-5 sm:h-5 bg-[#1A1A19] text-white text-[8px] sm:text-[9px] rounded-full flex items-center justify-center border border-white font-mono font-black shadow-lg">
                                {cartItem.quantity}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 sm:py-4">
                          <div className="flex flex-col">
                            <span className="text-[10px] sm:text-xs font-bold text-[#1A1A19] group-hover:text-[#5A5A40] transition-colors line-clamp-1">
                              {product.name}
                            </span>
                            {product.barcode && (
                              <span className="text-[7px] sm:text-[8px] font-mono text-[#8E9299] mt-0.5 tracking-wider">
                                {product.barcode}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="hidden md:table-cell px-4 py-4">
                          <div className={cn(
                            "inline-flex items-center px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg text-[7px] sm:text-[8px] font-black uppercase tracking-widest border",
                            product.stock <= 0 
                              ? "bg-red-50 border-red-100 text-red-600" 
                              : product.stock <= 5 
                              ? "bg-amber-50 border-amber-100 text-amber-600 animate-pulse" 
                              : "bg-emerald-50 border-emerald-100 text-emerald-600"
                          )}>
                            <div className={cn(
                              "w-1 h-1 rounded-full mr-1.5",
                              product.stock <= 0 ? "bg-red-500" : product.stock <= 5 ? "bg-amber-500" : "bg-emerald-500"
                            )} />
                            <span>{product.stock <= 0 ? t('pos.on_order') : `${product.stock} ${t('pos.units')}`}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 sm:py-4">
                          <span className="text-[10px] sm:text-xs font-mono font-bold text-[#1A1A19] tabular-nums">
                            {formatCurrency(product.sellPrice, currentOrg?.currency)}
                          </span>
                        </td>
                        <td className="pl-2 sm:pl-4 pr-4 sm:pr-6 py-3 sm:py-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5 sm:gap-2">
                            {cartItem && (
                              <div className="flex items-center bg-white border border-[#E6E6E6] rounded-lg sm:rounded-xl p-0.5 shadow-sm" onClick={e => e.stopPropagation()}>
                                <button 
                                  onClick={(e) => { e.stopPropagation(); updateQuantity(product.id, -1); }}
                                  className="w-5 h-5 sm:w-7 sm:h-7 flex items-center justify-center hover:bg-[#F5F5F0] text-[#1A1A19] transition-all rounded-md sm:rounded-lg"
                                >
                                  <Minus className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                </button>
                                <span className="px-1.5 sm:px-2 text-[8px] sm:text-[10px] font-mono font-black text-[#1A1A19]">{cartItem.quantity}</span>
                                <button 
                                  onClick={(e) => { e.stopPropagation(); addToCart(product); }}
                                  className="w-5 h-5 sm:w-7 sm:h-7 flex items-center justify-center hover:bg-[#F5F5F0] text-[#1A1A19] transition-all rounded-md sm:rounded-lg"
                                >
                                  <Plus className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                </button>
                              </div>
                            )}
                            <button
                              disabled={product.stock <= 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                addToCart(product);
                              }}
                              className={cn(
                                "w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center transition-all shadow-lg active:scale-90 shrink-0",
                                product.stock <= 0 
                                  ? "bg-[#F5F5F0] text-[#8E9299] cursor-not-allowed shadow-none" 
                                  : cartItem 
                                  ? "bg-emerald-500 text-white shadow-emerald-500/20" 
                                  : "bg-[#1A1A19] text-white shadow-black/10 hover:bg-black"
                              )}
                            >
                              <Plus className="w-3 h-3 sm:w-4 sm:h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>

          {filteredProducts.length === 0 && (
            <div className="py-12 sm:py-20 text-center text-[#8E9299]">
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white rounded-full border-2 border-dashed border-[#E6E6E6] flex items-center justify-center mx-auto mb-4">
                <ShoppingCart className="w-8 h-8 sm:w-10 sm:h-10 opacity-20" />
              </div>
              <p className="text-[12px] sm:text-sm font-bold text-[#1A1A19]">{t('inventory.no_products')}</p>
              <p className="text-[8px] sm:text-[10px] uppercase tracking-widest mt-1">{t('inventory.try_another')}</p>
            </div>
          )}

            {totalPages > 1 && (
              <div className="mt-4 sm:mt-8 flex items-center justify-between bg-white p-3 sm:p-4 rounded-xl sm:rounded-[24px] border border-[#E6E6E6] shadow-sm">
                <span className="text-[8px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299] pl-2">
                  <span>{t('common.page')} {currentPage} / {totalPages}</span>
                </span>
                <div className="flex gap-2">
                  <button
                    disabled={currentPage === 1}
                    onClick={(e) => { e.stopPropagation(); setCurrentPage(prev => prev - 1); }}
                    className="px-4 sm:px-6 py-2 sm:py-2.5 rounded-lg sm:rounded-xl border border-[#E6E6E6] text-[8px] sm:text-[10px] font-bold uppercase tracking-widest bg-white disabled:opacity-30 transition-all hover:bg-[#F5F5F0]"
                  >
                    <span>{t('common.previous')}</span>
                  </button>
                  <button
                    disabled={currentPage === totalPages}
                    onClick={(e) => { e.stopPropagation(); setCurrentPage(prev => prev + 1); }}
                    className="px-4 sm:px-6 py-2 sm:py-2.5 rounded-lg sm:rounded-xl border border-[#E6E6E6] text-[8px] sm:text-[10px] font-bold uppercase tracking-widest bg-white disabled:opacity-30 transition-all hover:bg-[#F5F5F0]"
                  >
                    <span>{t('common.next')}</span>
                  </button>
                </div>
              </div>
            )}
        </div>
      </div>

      {/* Cart / Checkout */}
      <div 
        id="mobile-cart" 
        className={cn(
          "transition-all duration-500 ease-in-out overflow-hidden flex flex-col bg-white lg:shadow-xl lg:sticky lg:top-0 h-[80vh] lg:h-full lg:min-h-0 scroll-mt-20 shrink-0",
          cart.length === 0 
            ? "lg:w-[80px] w-0 opacity-0 lg:opacity-100 border-none lg:border-l lg:bg-[#FDFDFB]" 
            : "lg:w-[400px] w-full border border-[#E6E6E6] rounded-[32px] sm:rounded-[40px] shadow-2xl"
        )}
      >
        {cart.length === 0 ? (
          <div className="hidden lg:flex flex-col items-center py-12 h-full">
            <div className="bg-[#1A1A19] w-12 h-12 rounded-[20px] flex items-center justify-center text-white shadow-xl shadow-black/10 mb-12">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div className="flex-1 flex items-center justify-center">
              <p 
                className="text-[10px] font-black uppercase tracking-[0.5em] text-[#8E9299] opacity-30 select-none whitespace-nowrap"
                style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}
              >
                {t('pos.empty_cart')}
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="p-6 sm:p-8 bg-[#1A1A19] text-white relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16 blur-2xl" />
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 sm:gap-3">
                    <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
                    <h3 className="text-lg sm:text-xl font-serif font-bold"><span>{t('pos.cart')}</span></h3>
                  </div>
                  <div className="flex items-center gap-1 sm:gap-2">
                    <button 
                      onClick={clearCart}
                      className="p-1.5 sm:p-2 hover:bg-white/10 rounded-lg text-white/40 hover:text-red-400 transition-all"
                      title={t('pos.clear_cart')}
                    >
                      <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                    </button>
                    <span className="px-2 sm:px-3 py-0.5 sm:py-1 bg-white/10 rounded-full text-[8px] sm:text-[10px] font-mono font-bold tracking-tighter uppercase">
                      <span>{cart.length} {t('sales.items')}</span>
                    </span>
                  </div>
                </div>
                <p className="text-[8px] sm:text-[10px] text-white/40 font-bold uppercase tracking-[0.2em]"><span>{t('pos.secure_transaction')}</span></p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 sm:space-y-4 custom-scrollbar bg-[#FDFDFB]">
              <AnimatePresence initial={false}>
                {cart.map((item) => (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.95, x: -20 }}
                    className="group p-4 sm:p-5 rounded-[24px] sm:rounded-3xl bg-white border border-[#E6E6E6] shadow-sm hover:shadow-md transition-all"
                  >
                    <div className="flex items-start gap-3 sm:gap-4">
                      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-[#F5F5F0] overflow-hidden flex items-center justify-center shrink-0 border border-[#E6E6E6]">
                        {item.imageUrl ? (
                          <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <span className="font-serif font-bold text-[#5A5A40] text-base sm:text-lg">{(item.name?.[0] || 'P').toUpperCase()}</span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start mb-1 sm:mb-2">
                          <p className="text-xs sm:text-sm font-bold text-[#1A1A1A] truncate pr-4">{item.name}</p>
                          <button 
                            onClick={() => updateQuantity(item.id, -item.quantity)}
                            className="p-1 text-red-200 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                          >
                            <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between">
                          <p className="text-xs sm:text-[13px] font-mono font-bold text-[#5A5A40]">
                            {formatCurrency(item.sellPrice * item.quantity, currentOrg?.currency)}
                          </p>
                          <div className="flex items-center bg-[#F5F5F0] rounded-xl p-1 gap-1">
                            <button 
                              onClick={() => updateQuantity(item.id, -1)} 
                              className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center bg-white rounded-lg shadow-sm hover:bg-[#E6E6E6] text-[#1A1A19] transition-all active:scale-90"
                            >
                              <Minus className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                            </button>
                            <span className="w-6 sm:w-8 text-center text-[10px] sm:text-xs font-mono font-bold">
                              {item.quantity}
                            </span>
                            <button 
                              onClick={() => updateQuantity(item.id, 1)} 
                              className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center bg-white rounded-lg shadow-sm hover:bg-[#E6E6E6] text-[#1A1A19] transition-all active:scale-90"
                            >
                              <Plus className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            <div className="p-6 sm:p-8 border-t border-[#E6E6E6] bg-white space-y-4 sm:space-y-6 shadow-[0_-10px_40px_rgba(0,0,0,0.02)]">
              <div className="space-y-3 sm:space-y-4">
                <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.2em] text-[#8E9299]"><span>{t('pos.payment_method')}</span></p>
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  {[
                    { id: 'cash', label: t('pos.cash'), icon: Wallet },
                    { id: 'mobile_money', label: t('pos.mobile_money'), icon: CreditCard },
                    { id: 'credit', label: t('pos.credit'), icon: UserIcon },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      onClick={() => setPaymentMode(mode.id as any)}
                      className={cn(
                        "flex flex-col items-center gap-1.5 sm:gap-2 p-2 sm:p-4 rounded-2xl sm:rounded-3xl border transition-all active:scale-95",
                        paymentMode === mode.id 
                          ? "bg-[#1A1A19] border-[#1A1A19] text-white shadow-xl shadow-black/10" 
                          : "bg-[#FDFDFB] border-[#E6E6E6] text-[#8E9299] hover:border-[#1A1A19] hover:text-[#1A1A19]"
                      )}
                    >
                      <mode.icon className={cn("w-4 h-4 sm:w-5 sm:h-5", paymentMode === mode.id ? "text-white" : "text-[#5A5A40]")} />
                      <span className="text-[8px] sm:text-[10px] uppercase font-bold tracking-widest"><span>{mode.label}</span></span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#8E9299]" />
                <input
                  type="text"
                  placeholder={paymentMode === 'credit' ? t('pos.customer_required') : t('pos.customer_optional')}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full pl-10 sm:pl-12 pr-4 py-3 sm:py-4 rounded-xl sm:rounded-2xl border border-[#E6E6E6] text-[12px] sm:text-sm font-medium focus:border-[#5A5A40] focus:bg-white outline-none bg-[#F5F5F0]/30 transition-all shadow-sm"
                />
              </div>

              <div className="space-y-2 sm:space-y-3 pt-4 sm:pt-6 border-t border-[#F5F5F0]" ref={checkoutRef}>
                <div className="flex justify-between items-center text-[9px] sm:text-[11px] text-[#8E9299] font-bold uppercase tracking-[0.2em]">
                  <span>{t('pos.total_sum')}</span>
                  <span className="font-mono text-xs sm:text-sm"><span>{formatCurrency(total, currentOrg?.currency)}</span></span>
                </div>
                <div className="flex justify-between items-center bg-[#F5F5F0]/50 p-3 sm:p-4 rounded-xl sm:rounded-2xl">
                  <span className="text-[#1A1A1A] font-bold uppercase tracking-[0.2em] text-[8px] sm:text-[10px]"><span>{t('pos.net_to_receive')}</span></span>
                  <span className="text-2xl sm:text-3xl font-mono font-bold text-[#1A1A19] tracking-tighter">
                    <span>{formatCurrency(total, currentOrg?.currency)}</span>
                  </span>
                </div>
              </div>

              <button
                disabled={loading || cart.length === 0 || (paymentMode === 'credit' && !customerName)}
                onClick={handleSubmit}
                className={cn(
                  "w-full py-4 sm:py-5 rounded-xl sm:rounded-[24px] font-bold uppercase tracking-[0.2em] text-[10px] sm:text-[11px] flex items-center justify-center gap-3 sm:gap-4 transition-all shadow-2xl relative overflow-hidden active:scale-[0.98]",
                  success 
                    ? "bg-emerald-500 text-white shadow-emerald-500/20" 
                    : isConfirming
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/30 ring-4 ring-emerald-500/20"
                    : "bg-[#1A1A19] hover:bg-black text-white disabled:bg-[#F5F5F0] disabled:text-[#8E9299] disabled:shadow-none"
                )}
              >
                {loading ? (
                  <span key="spin" className="flex items-center gap-2"><Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /></span>
                ) : success ? (
                  <span key="succ" className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 animate-in zoom-in" /></span>
                ) : isConfirming ? (
                  <span key="conf" className="flex items-center gap-2"><span>{t('pos.checkout_confirm')}</span> <CheckCircle2 className="w-3 h-3 sm:w-4 sm:h-4" /></span>
                ) : (
                  <span key="init" className="flex items-center gap-2"><span>{t('pos.checkout')}</span> <ArrowUpRight className="w-3 h-3 sm:w-4 sm:h-4" /></span>
                )}
              </button>
            </div>
          </>
        )}
      </div>

      <BarcodeScanner 
        isOpen={isScannerOpen} 
        onClose={() => setIsScannerOpen(false)} 
        onScan={handleBarcodeScan}
      />

      {/* Persistent View Cart FAB (Mobile/Tablet) */}
      <AnimatePresence>
        {cart.length > 0 && showFab && (
          <motion.button
            initial={{ y: 100, opacity: 0, x: '-50%' }}
            animate={{ y: 0, opacity: 1, x: '-50%' }}
            exit={{ y: 100, opacity: 0, x: '-50%' }}
            onClick={() => {
              const cartElement = document.getElementById('mobile-cart');
              cartElement?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="fixed bottom-20 left-1/2 z-[60] lg:hidden flex items-center gap-3 bg-[#1A1A19] text-white px-5 py-3 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.4)] border border-white/10 hover:scale-105 active:scale-95 transition-transform backdrop-blur-md"
          >
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center border border-white/10">
                  <ShoppingCart className="w-5 h-5 text-emerald-400" />
                </div>
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-emerald-500 text-white text-[9px] font-black rounded-full flex items-center justify-center border-2 border-[#1A1A19] shadow-lg">
                  {cart.reduce((s, i) => s + i.quantity, 0)}
                </span>
              </div>
              <div className="flex flex-col items-start leading-tight">
                <span className="text-[8px] font-black uppercase tracking-[0.2em] text-white/40 truncate w-20">{t('pos.checkout')}</span>
                <span className="text-base font-mono font-bold tracking-tighter text-emerald-50">
                  {formatCurrency(total, currentOrg?.currency)}
                </span>
              </div>
            </div>
            <div className="h-6 w-px bg-white/10 mx-1" />
            <div className="flex items-center gap-1.5 pr-1 font-black uppercase tracking-[0.2em] text-[10px]">
              <span>{t('common.confirm')}</span> <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
            </div>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
