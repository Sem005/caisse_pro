import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, serverTimestamp, runTransaction } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { useAuth } from '../hooks/useAuth';
import { formatCurrency, cn } from '../lib/utils';
import { Search, Plus, Minus, ShoppingCart, Trash2, CreditCard, Wallet, User as UserIcon, Loader2, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function POS() {
  const { currentOrg } = useOrganization();
  const { user } = useAuth();
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<any[]>([]);
  const [paymentMode, setPaymentMode] = useState<'cash' | 'mobile_money' | 'credit'>('cash');
  const [customerName, setCustomerName] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!currentOrg) return;
    const q = query(collection(db, 'organizations', currentOrg.id, 'products'), where('active', '==', true));
    return onSnapshot(q, (snap) => {
      const list: any[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setProducts(list);
    });
  }, [currentOrg]);

  const filteredProducts = useMemo(() => {
    return products.filter(p => 
      p.name.toLowerCase().includes(search.toLowerCase()) || 
      p.barcode?.includes(search)
    );
  }, [products, search]);

  const addToCart = (product: any) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...product, quantity: 1 }];
    });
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
        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8E9299] w-5 h-5" />
          <input
            type="text"
            placeholder="Rechercher un produit..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-12 pr-4 py-4 rounded-2xl bg-white border border-[#E6E6E6] focus:border-[#5A5A40] outline-none transition-all shadow-sm"
          />
        </div>

        <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 pb-8">
            {filteredProducts.map((product) => (
              <motion.button
                key={product.id}
                whileTap={{ scale: 0.98 }}
                onClick={() => addToCart(product)}
                className="bg-white p-4 rounded-3xl border border-[#E6E6E6] text-left hover:border-[#5A5A40] transition-all group flex flex-col h-full"
              >
                <div className="flex-1">
                  <h4 className="font-semibold text-[#1A1A1A] line-clamp-2 mb-1 group-hover:text-[#5A5A40]">{product.name}</h4>
                  <p className="text-xs text-[#8E9299] font-mono">Stock: {product.stock}</p>
                </div>
                <div className="mt-4 flex justify-between items-end">
                  <span className="text-lg font-mono font-bold">{formatCurrency(product.sellPrice)}</span>
                  <div className="w-8 h-8 bg-[#F5F5F0] rounded-full flex items-center justify-center group-hover:bg-[#5A5A40] group-hover:text-white transition-all">
                    <Plus className="w-5 h-5" />
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      {/* Cart / Checkout */}
      <div className="w-full lg:w-96 flex flex-col bg-white rounded-[40px] border border-[#E6E6E6] shadow-xl overflow-hidden shrink-0">
        <div className="p-6 bg-[#1A1A19] text-white">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-lg font-serif font-medium flex items-center gap-2">
              <ShoppingCart className="w-5 h-5" /> Panier
            </h3>
            <span className="bg-white/10 px-2 py-1 rounded-md text-xs font-mono">{cart.length} articles</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <AnimatePresence initial={false}>
            {cart.map((item) => (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.5 }}
                className="flex items-center gap-3"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#1A1A1A] truncate">{item.name}</p>
                  <p className="text-xs text-[#8E9299] font-mono">{formatCurrency(item.sellPrice)}</p>
                </div>
                <div className="flex items-center bg-[#F5F5F0] rounded-full p-1">
                  <button onClick={() => updateQuantity(item.id, -1)} className="p-1 hover:bg-white rounded-full transition-all">
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-8 text-center text-xs font-mono font-bold">{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.id, 1)} className="p-1 hover:bg-white rounded-full transition-all">
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
                <button onClick={() => updateQuantity(item.id, -item.quantity)} className="text-red-400 hover:text-red-600 p-1">
                  <Trash2 className="w-4 h-4" />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
          {cart.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-[#8E9299] py-12">
              <ShoppingCart className="w-12 h-12 mb-4 opacity-20" />
              <p className="text-sm font-medium italic">Le panier est vide</p>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-[#E6E6E6] bg-[#F5F5F0]/50 space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'cash', label: 'Espèces', icon: Wallet },
              { id: 'mobile_money', label: 'Mobile', icon: CreditCard },
              { id: 'credit', label: 'Crédit', icon: UserIcon },
            ].map((mode) => (
              <button
                key={mode.id}
                onClick={() => setPaymentMode(mode.id as any)}
                className={cn(
                  "flex flex-col items-center gap-1 p-2 rounded-xl border text-[10px] uppercase font-bold tracking-tighter transition-all",
                  paymentMode === mode.id ? "bg-[#5A5A40] border-[#5A5A40] text-white" : "bg-white border-[#E6E6E6] text-[#8E9299]"
                )}
              >
                <mode.icon className="w-4 h-4" />
                {mode.label}
              </button>
            ))}
          </div>

          {(paymentMode === 'credit' || cart.length > 0) && (
            <input
              type="text"
              placeholder={paymentMode === 'credit' ? "Nom du client (obligatoire)" : "Nom du client (optionnel)"}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-[#E6E6E6] text-sm focus:border-[#5A5A40] outline-none bg-white"
            />
          )}

          <div className="flex justify-between items-center py-2">
            <span className="text-[#8E9299] font-medium uppercase tracking-widest text-xs">Total</span>
            <span className="text-2xl font-mono font-bold text-[#1A1A1A]">{formatCurrency(total)}</span>
          </div>

          <button
            disabled={loading || cart.length === 0 || (paymentMode === 'credit' && !customerName)}
            onClick={handleSubmit}
            className={cn(
              "w-full py-4 rounded-2xl font-bold uppercase tracking-widest text-sm flex items-center justify-center gap-3 transition-all",
              success ? "bg-emerald-500 text-white" : "bg-[#5A5A40] hover:bg-[#4A4A30] text-white disabled:bg-[#E6E6E6] disabled:text-[#8E9299]"
            )}
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 
             success ? <CheckCircle2 className="w-5 h-5" /> : 
             <>Valider la vente</>}
          </button>
        </div>
      </div>
    </div>
  );
}
