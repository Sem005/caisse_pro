import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { useAuth } from '../hooks/useAuth';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Plus, Search, Edit2, Trash2, Package, X, Loader2, Save, Download, Tags, Filter, Scan, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import CategoryManager from '../components/CategoryManager';
import BarcodeScanner from '../components/BarcodeScanner';

export default function Inventory() {
  const { currentOrg, userRole, rolePermissions } = useOrganization();
  const { user } = useAuth();
  const canEdit = rolePermissions?.canEditProducts || userRole === 'owner';
  const canDelete = rolePermissions?.canDeleteProducts || userRole === 'owner';
  const canEditPrices = rolePermissions?.canEditPrices || userRole === 'owner';
  const canManageCategories = rolePermissions?.canManageCategories || userRole === 'owner';

  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerTarget, setScannerTarget] = useState<'search' | 'form'>('search');
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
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
    barcode: ''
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

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) || p.barcode?.includes(search);
    const matchesCategory = selectedCategory === 'all' || p.categoryId === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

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
        barcode: product.barcode || ''
      });
    } else {
      setEditingProduct(null);
      setFormData({ name: '', buyPrice: 0, sellPrice: 0, stock: 0, minStock: 5, categoryId: '', category: '', barcode: '' });
    }
    setIsModalOpen(true);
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
    if (!currentOrg || !user) return;

    if (!user.emailVerified) {
      const banner = document.getElementById('verification-banner');
      banner?.scrollIntoView({ behavior: 'smooth' });
      alert("🔒 Action Interdite : Votre e-mail n'est pas vérifié. \n\nVeuillez vérifier votre boîte mail pour pouvoir ajouter ou modifier des produits.");
      return;
    }

    setLoading(true);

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
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!currentOrg || !confirm("Êtes-vous sûr de vouloir supprimer ce produit ?")) return;
    try {
      await updateDoc(doc(db, 'organizations', currentOrg.id, 'products', id), { active: false });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
        <div>
          <h2 className="text-4xl font-serif font-bold text-[#1A1A19]">Inventaire</h2>
          <p className="text-[#8E9299] mt-1">Gérez votre catalogue et suivez vos stocks en temps réel</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {canManageCategories && (
            <button
              onClick={() => setIsCatModalOpen(true)}
              className="px-6 py-3 rounded-2xl border border-[#E6E6E6] bg-white flex items-center gap-2 font-bold text-[10px] uppercase tracking-widest hover:bg-[#F5F5F0] transition-all text-[#5A5A40] shadow-sm"
            >
              <Tags className="w-4 h-4" /> Catégories
            </button>
          )}
          {canEdit && (
            <button
              onClick={() => handleOpenModal()}
              className="bg-[#1A1A19] text-white px-8 py-4 rounded-2xl flex items-center gap-2 font-bold text-[10px] uppercase tracking-widest hover:bg-black transition-all shadow-xl shadow-black/10 active:scale-95"
            >
              <Plus className="w-5 h-5" /> Nouveau Produit
            </button>
          )}
        </div>
      </div>

      <div className="space-y-6">
        <div className="flex flex-col md:flex-row gap-4 items-center">
          <div className="relative flex-1 w-full group">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-[#8E9299] w-5 h-5 group-focus-within:text-[#5A5A40] transition-colors" />
            <input
              type="text"
              placeholder="Rechercher par nom ou code-barres..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-14 pr-6 py-4 rounded-2xl bg-white border border-[#E6E6E6] outline-none focus:border-[#5A5A40] focus:ring-4 focus:ring-[#5A5A40]/5 transition-all shadow-sm text-sm font-medium"
            />
            <button 
              onClick={() => {
                setScannerTarget('search');
                setIsScannerOpen(true);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-[#F5F5F0] rounded-xl text-[#5A5A40] hover:bg-[#E6E6E6] transition-colors"
            >
              <Scan className="w-5 h-5" />
            </button>
          </div>
          <div className="relative w-full md:w-64">
            <Filter className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8E9299] w-4 h-4" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full pl-10 pr-10 py-4 rounded-2xl bg-white border border-[#E6E6E6] outline-none appearance-none cursor-pointer text-sm font-medium focus:border-[#5A5A40] transition-all shadow-sm"
            >
              <option value="all">Toutes les catégories</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-[#8E9299] w-4 h-4 pointer-events-none" />
          </div>
          <div className="flex gap-2">
            <button className="p-4 bg-white border border-[#E6E6E6] rounded-2xl text-[#5A5A40] hover:bg-[#F5F5F0] shadow-sm transition-all active:scale-95">
              <Download className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="bg-white rounded-[40px] border border-[#E6E6E6] shadow-2xl shadow-black/5 overflow-hidden">
        <div className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            <AnimatePresence mode="popLayout">
              {paginatedProducts.map((p) => (
                <motion.div
                  layout
                  key={p.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white rounded-[32px] border border-[#E6E6E6] p-6 hover:border-[#5A5A40] transition-all group flex flex-col h-full shadow-sm hover:shadow-md"
                >
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-12 h-12 bg-[#F5F5F0] rounded-2xl flex items-center justify-center group-hover:bg-[#5A5A40] group-hover:text-white transition-colors">
                      <Package className="w-6 h-6" />
                    </div>
                    <div className="flex gap-1">
                      {canEdit && (
                        <button 
                          onClick={() => handleOpenModal(p)} 
                          className="p-2 hover:bg-[#F5F5F0] rounded-xl text-[#8E9299] hover:text-[#1A1A1A] transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      )}
                      {canDelete && (
                        <button 
                          onClick={() => handleDelete(p.id)} 
                          className="p-2 hover:bg-red-50 rounded-xl text-red-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex-1">
                    <div className="mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299] bg-[#F5F5F0] px-2 py-1 rounded-lg">
                        {p.category || 'Non classé'}
                      </span>
                    </div>
                    <h4 className="text-lg font-serif font-bold text-[#1A1A19] group-hover:text-[#5A5A40] transition-colors line-clamp-2">
                      {p.name}
                    </h4>
                    {p.barcode && (
                      <p className="text-[10px] font-mono text-[#8E9299] mt-1">Ref: {p.barcode}</p>
                    )}
                  </div>

                  <div className="mt-6 pt-6 border-t border-[#F5F5F0] space-y-4">
                    <div className="flex justify-between items-end">
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-widest text-[#8E9299] mb-1">Prix de vente</p>
                        <p className="text-xl font-mono font-bold text-[#1A1A19]">
                          {formatCurrency(p.sellPrice, currentOrg?.currency)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[9px] font-bold uppercase tracking-widest text-[#8E9299] mb-1">Achat</p>
                        <p className="text-sm font-mono text-[#8E9299]">
                          {formatCurrency(p.buyPrice, currentOrg?.currency)}
                        </p>
                      </div>
                    </div>

                    <div className={cn(
                      "flex items-center justify-between p-3 rounded-2xl",
                      p.stock <= (p.minStock || 5) ? "bg-red-50" : "bg-emerald-50"
                    )}>
                      <div className="flex items-center gap-2">
                        <div className={cn(
                          "w-2 h-2 rounded-full",
                          p.stock <= (p.minStock || 5) ? "bg-red-500 animate-pulse" : "bg-emerald-500"
                        )} />
                        <span className={cn(
                          "text-[10px] font-bold uppercase tracking-widest",
                          p.stock <= (p.minStock || 5) ? "text-red-600" : "text-emerald-700"
                        )}>
                          Stock: {p.stock}
                        </span>
                      </div>
                      {p.stock <= (p.minStock || 5) && (
                        <span className="text-[8px] font-bold text-red-400 uppercase tracking-tighter">Alerte</span>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          
          {filteredProducts.length === 0 && (
            <div className="py-20 text-center text-[#8E9299]">
              <div className="w-16 h-16 bg-[#F5F5F0] rounded-full flex items-center justify-center mx-auto mb-4">
                <Search className="w-8 h-8 opacity-20" />
              </div>
              <p className="text-sm font-bold text-[#1A1A19]">Aucun produit trouvé</p>
              <p className="text-[10px] uppercase tracking-widest mt-1">Essayez d'ajuster votre recherche ou filtre</p>
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <div className="p-6 border-t border-[#E6E6E6] flex items-center justify-between bg-[#F5F5F0]/20">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">
              Page {currentPage} sur {totalPages}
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

    {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141414]/40 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-[40px] w-full max-w-lg overflow-hidden shadow-2xl border border-[#E6E6E6]"
            >
              <div className="bg-[#1A1A19] p-6 flex justify-between items-center text-white">
                <h3 className="text-xl font-serif font-medium">
                  {editingProduct ? 'Modifier le produit' : 'Nouveau produit'}
                </h3>
                <button onClick={() => setIsModalOpen(false)}><X /></button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-6">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-[#8E9299] mb-2">Nom du produit</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20"
                    placeholder="Ex: Savon de Marseille"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-[#8E9299] mb-2">Catégorie</label>
                  <select
                    value={formData.categoryId}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-medium"
                  >
                    <option value="">Sélectionner une catégorie</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-[#8E9299] mb-2">Prix d'achat</label>
                    <input
                      type="number"
                      required
                      disabled={!canEditPrices}
                      value={formData.buyPrice}
                      onChange={(e) => setFormData({ ...formData, buyPrice: parseFloat(e.target.value) })}
                      className="w-full px-4 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-[#8E9299] mb-2">Prix de vente</label>
                    <input
                      type="number"
                      required
                      disabled={!canEditPrices}
                      value={formData.sellPrice}
                      onChange={(e) => setFormData({ ...formData, sellPrice: parseFloat(e.target.value) })}
                      className="w-full px-4 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono disabled:opacity-50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-[#8E9299] mb-2">Stock initial</label>
                    <input
                      type="number"
                      required
                      value={formData.stock}
                      onChange={(e) => setFormData({ ...formData, stock: parseFloat(e.target.value) })}
                      className="w-full px-4 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-[#8E9299] mb-2">Alerte stock bas</label>
                    <input
                      type="number"
                      value={formData.minStock}
                      onChange={(e) => setFormData({ ...formData, minStock: parseFloat(e.target.value) })}
                      className="w-full px-4 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-[#8E9299] mb-2">Code-barres / SKU</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={formData.barcode}
                      onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                      className="flex-1 px-4 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono"
                      placeholder="Scanner ou saisir..."
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setScannerTarget('form');
                        setIsScannerOpen(true);
                      }}
                      className="p-3 bg-[#F5F5F0] rounded-xl text-[#5A5A40] hover:bg-[#E6E6E6]"
                    >
                      <Scan className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="flex gap-4 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 px-6 py-4 rounded-2xl border border-[#E6E6E6] font-bold uppercase tracking-widest text-xs"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 px-6 py-4 rounded-2xl bg-[#5A5A40] text-white font-bold uppercase tracking-widest text-xs flex items-center justify-center gap-2 transition-all hover:bg-[#4A4A30]"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Save className="w-4 h-4" /> Enregistrer</>}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <CategoryManager 
        isOpen={isCatModalOpen} 
        onClose={() => setIsCatModalOpen(false)} 
      />

      <BarcodeScanner 
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScan={handleBarcodeScan}
      />
    </div>
  );
}
