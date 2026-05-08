import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, serverTimestamp, runTransaction } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { useAuth } from '../hooks/useAuth';
import { formatCurrency, cn } from '../lib/utils';
import { Search, Plus, Minus, ShoppingCart, Trash2, CreditCard, Wallet, User as UserIcon, Loader2, CheckCircle2, Scan } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import BarcodeScanner from '../components/BarcodeScanner';

export default function POS() {
  const { currentOrg } = useOrganization();
  const { user } = useAuth();
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [cart, setCart] = useState<any[]>([]);
  const [paymentMode, setPaymentMode] = useState<'cash' | 'mobile_money' | 'credit'>('cash');
  const [customerName, setCustomerName] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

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

  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) || p.barcode?.includes(search);
      const matchesCategory = selectedCategory === 'all' || p.categoryId === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [products, search, selectedCategory]);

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

  const addToCart = useCallback((product: any) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          alert("Stock insuffisant !");
          return prev;
        }
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      if (product.stock <= 0) {
        alert("Produit en rupture de stock !");
        return prev;
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  }, []);

  const handleBarcodeScan = (barcode: string) => {
    const product = products.find(p => p.barcode === barcode);
    if (product) {
      addToCart(product);
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(200);
      }
    } else {
      alert("Produit avec code '" + barcode + "' non trouvé.");
    }
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = Math.max(0, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }).filter(item => item.quantity > 0));
  };

  const total = cart.reduce((sum, item) => sum + (item.sellPrice * item.quantity), 0);

  const handleSubmit = async () => {
    if (cart.length === 0 || !currentOrg || !user) return;
    setLoading(true);

    try {
      await runTransaction(db, async (transaction) => {
        const saleRef = doc(collection(db, 'organizations', currentOrg.id, 'sales'));
        
        const saleRows = cart.map(item => {
          const prodRef = doc(db, 'organizations', currentOrg.id, 'products', item.id);
          // Update stock logic
          transaction.update(prodRef, {
            stock: item.stock - item.quantity,
            updatedAt: serverTimestamp()
          });

          return {
            productId: item.id,
            name: item.name,
            quantity: item.quantity,
            price: item.sellPrice,
            subtotal: item.sellPrice * item.quantity,
            orgId: currentOrg.id,
          };
        });

        transaction.set(saleRef, {
          total,
          itemsCount: cart.length,
          paymentMode,
          cashierId: user.uid,
          cashierName: user.displayName || 'Vendeur',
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
            customerName: customerName || 'Client Inconnu',
            totalAmount: total,
            paidAmount: 0,
            status: 'pending',
            orgId: currentOrg.id,
            updatedAt: serverTimestamp()
          });
        }
      });

      setCart([]);
      setCustomerName('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 2000);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'sales');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 h-full">
      {/* Products Selection */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8E9299] w-5 h-5" />
            <input
              type="text"
              placeholder="Rechercher un produit..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-12 pr-4 py-4 rounded-2xl bg-white border border-[#E6E6E6] focus:border-[#5A5A40] outline-none transition-all shadow-sm"
            />
          </div>
          <button
            onClick={() => setIsScannerOpen(true)}
            className="px-6 py-4 bg-white border border-[#E6E6E6] rounded-2xl text-[#5A5A40] hover:bg-[#F5F5F0] transition-all shadow-sm shrink-0"
          >
            <Scan className="w-6 h-6" />
          </button>
        </div>

        <div className="flex gap-2 mb-6 overflow-x-auto pb-2 custom-scrollbar shrink-0 no-scrollbar">
          <button
            onClick={() => setSelectedCategory('all')}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest whitespace-nowrap transition-all",
              selectedCategory === 'all' ? "bg-[#5A5A40] text-white" : "bg-white border border-[#E6E6E6] text-[#8E9299]"
            )}
          >
            Tous
          </button>
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest whitespace-nowrap transition-all",
                selectedCategory === cat.id ? "bg-[#5A5A40] text-white" : "bg-white border border-[#E6E6E6] text-[#8E9299]"
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>
        <div className="flex-1 overflow-hidden flex flex-col bg-white border border-[#E6E6E6] rounded-[32px] shadow-sm">
          <div className="overflow-x-auto h-full no-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-white border-b border-[#E6E6E6]">
                <tr>
                  <th className="px-6 py-4 text-[10px] font-bold text-[#8E9299] uppercase tracking-[0.2em]">Produit</th>
                  <th className="px-6 py-4 text-[10px] font-bold text-[#8E9299] uppercase tracking-[0.2em]">Stock</th>
                  <th className="px-6 py-4 text-[10px] font-bold text-[#8E9299] uppercase tracking-[0.2em]">Prix</th>
                  <th className="px-6 py-4 text-right text-[10px] font-bold text-[#8E9299] uppercase tracking-[0.2em]">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F5F0]">
                <AnimatePresence mode="popLayout">
                  {paginatedProducts.map((product) => (
                    <motion.tr
                      layout
                      key={product.id}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      className="group hover:bg-[#F5F5F0]/50 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-[#F5F5F0] flex items-center justify-center font-bold text-xs text-[#5A5A40]">
                            {product.name[0]}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-[#1A1A19] group-hover:text-[#5A5A40] transition-colors">{product.name}</p>
                            <p className="text-[10px] font-mono text-[#8E9299]">{product.barcode || '---'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className={cn(
                            "w-1.5 h-1.5 rounded-full",
                            product.stock <= 0 ? "bg-red-500" : product.stock <= 5 ? "bg-amber-500 animate-pulse" : "bg-emerald-500"
                          )} />
                          <span className={cn(
                            "text-xs font-mono font-bold",
                            product.stock <= 5 ? "text-amber-600" : "text-[#8E9299]"
                          )}>
                            {product.stock}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm font-mono font-bold text-[#1A1A19]">
                          {formatCurrency(product.sellPrice, currentOrg?.currency)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => addToCart(product)}
                          className="p-2 rounded-xl border border-[#E6E6E6] text-[#5A5A40] hover:bg-[#1A1A19] hover:text-white hover:border-transparent transition-all"
                        >
                          <Plus className="w-5 h-5" />
                        </button>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
          
          {totalPages > 1 && (
            <div className="p-4 border-t border-[#E6E6E6] flex items-center justify-between bg-[#F5F5F0]/30 rounded-3xl mb-8 mx-4">
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">
                Page {currentPage} / {totalPages}
              </div>
              <div className="flex gap-2">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(prev => prev - 1)}
                  className="px-4 py-2 rounded-xl border border-[#E6E6E6] text-[10px] font-bold uppercase tracking-widest bg-white disabled:opacity-30 transition-all hover:bg-[#F5F5F0]"
                >
                  Précédent
                </button>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(prev => prev + 1)}
                  className="px-4 py-2 rounded-xl border border-[#E6E6E6] text-[10px] font-bold uppercase tracking-widest bg-white disabled:opacity-30 transition-all hover:bg-[#F5F5F0]"
                >
                  Suivant
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cart / Checkout */}
      <div className="w-full lg:w-96 flex flex-col bg-white rounded-[40px] border border-[#E6E6E6] shadow-xl overflow-hidden shrink-0">
        <div className="p-6 bg-[#1A1A19] text-white">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/10 rounded-xl">
                <ShoppingCart className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-serif font-medium leading-none">Panier</h3>
                <p className="text-[10px] text-white/40 uppercase tracking-widest mt-1 font-bold">Transaction en cours</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {cart.length > 0 && (
                <button 
                  onClick={() => setCart([])}
                  className="text-[10px] font-bold uppercase tracking-widest text-red-400 hover:text-red-300 transition-colors pr-2 border-r border-white/10"
                >
                  Vider
                </button>
              )}
              <span className="bg-[#5A5A40] px-3 py-1 rounded-full text-[10px] font-mono font-bold">{cart.length}</span>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
          <AnimatePresence initial={false}>
            {cart.map((item) => (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, x: -10 }}
                className="group p-3 rounded-2xl bg-[#F5F5F0]/50 border border-transparent hover:border-[#E6E6E6] hover:bg-white transition-all"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center border border-[#E6E6E6] shrink-0 font-serif font-bold text-[#5A5A40]">
                    {item.name[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start mb-1">
                      <p className="text-sm font-bold text-[#1A1A1A] truncate pr-2">{item.name}</p>
                      <button 
                        onClick={() => updateQuantity(item.id, -item.quantity)}
                        className="text-[#8E9299] hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <p className="text-xs font-mono font-bold text-[#5A5A40]">
                        {formatCurrency(item.sellPrice * item.quantity, currentOrg?.currency)}
                      </p>
                      <div className="flex items-center bg-white rounded-lg border border-[#E6E6E6] shadow-sm">
                        <button 
                          onClick={() => updateQuantity(item.id, -1)} 
                          className="p-1 px-2 hover:bg-[#F5F5F0] rounded-l-lg transition-colors text-[#8E9299] hover:text-[#1A1A1A]"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center text-[11px] font-mono font-bold border-x border-[#E6E6E6]">
                          {item.quantity}
                        </span>
                        <button 
                          onClick={() => updateQuantity(item.id, 1)} 
                          className="p-1 px-2 hover:bg-[#F5F5F0] rounded-r-lg transition-colors text-[#8E9299] hover:text-[#1A1A1A]"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {cart.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-[#8E9299] py-12 px-6 text-center">
              <div className="w-16 h-16 bg-[#F5F5F0] rounded-[32px] flex items-center justify-center mb-4">
                <ShoppingCart className="w-8 h-8 opacity-20" />
              </div>
              <p className="text-sm font-bold text-[#1A1A1A]">Le panier est vide</p>
              <p className="text-[10px] text-[#8E9299] uppercase tracking-widest mt-1">Sélectionnez des produits à gauche</p>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-[#E6E6E6] bg-white space-y-5">
          <div className="space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">Mode de paiement</p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'cash', label: 'Cash', icon: Wallet },
                { id: 'mobile_money', label: 'Mobile', icon: CreditCard },
                { id: 'credit', label: 'Crédit', icon: UserIcon },
              ].map((mode) => (
                <button
                  key={mode.id}
                  onClick={() => setPaymentMode(mode.id as any)}
                  className={cn(
                    "flex flex-col items-center gap-1.5 p-3 rounded-2xl border text-[10px] uppercase font-bold tracking-widest transition-all",
                    paymentMode === mode.id 
                      ? "bg-[#5A5A40] border-[#5A5A40] text-white shadow-[0_4px_12px_rgba(90,90,64,0.2)]" 
                      : "bg-white border-[#E6E6E6] text-[#8E9299] hover:border-[#5A5A40] hover:text-[#5A5A40]"
                  )}
                >
                  <mode.icon className={cn("w-4 h-4", paymentMode === mode.id ? "text-white" : "text-[#5A5A40]")} />
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          {(paymentMode === 'credit' || cart.length > 0) && (
            <div className="relative">
              <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
              <input
                type="text"
                placeholder={paymentMode === 'credit' ? "Client obligatoire..." : "Client optionnel..."}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-[#E6E6E6] text-sm font-medium focus:border-[#5A5A40] outline-none bg-[#F5F5F0]/30 transition-all"
              />
            </div>
          )}

          <div className="space-y-2 py-4 border-y border-[#E6E6E6] border-dashed">
            <div className="flex justify-between items-center text-[10px] text-[#8E9299] font-bold uppercase tracking-widest">
              <span>Sous-total</span>
              <span className="font-mono">{formatCurrency(total, currentOrg?.currency)}</span>
            </div>
            <div className="flex justify-between items-center pt-1">
              <span className="text-[#1A1A1A] font-bold uppercase tracking-[0.2em] text-[10px]">Net à payer</span>
              <span className="text-3xl font-mono font-bold text-[#1A1A19] tracking-tighter">
                {formatCurrency(total, currentOrg?.currency)}
              </span>
            </div>
          </div>

          <button
            disabled={loading || cart.length === 0 || (paymentMode === 'credit' && !customerName)}
            onClick={handleSubmit}
            className={cn(
              "w-full py-4 rounded-2xl font-bold uppercase tracking-widest text-sm flex items-center justify-center gap-3 transition-all",
              success 
                ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/20" 
                : "bg-[#1A1A19] hover:bg-black text-white disabled:bg-[#E6E6E6] disabled:text-[#8E9299] shadow-lg active:scale-[0.98]"
            )}
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 
             success ? <CheckCircle2 className="w-5 h-5 animate-in zoom-in" /> : 
             <>Valider la vente</>}
          </button>
        </div>
      </div>

      <BarcodeScanner 
        isOpen={isScannerOpen} 
        onClose={() => setIsScannerOpen(false)} 
        onScan={handleBarcodeScan}
      />
    </div>
  );
}
