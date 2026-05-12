import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { uploadImageToImgBB } from '../lib/imgbb';
import { useOrganization } from '../hooks/useOrganization';
import { useAuth } from '../hooks/useAuth';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Plus, Minus, Search, Edit2, Trash2, Package, X, Loader2, Save, Download, Tags, Filter, Scan, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import CategoryManager from '../components/CategoryManager';
import BarcodeScanner from '../components/BarcodeScanner';
import DeleteConfirmationModal from '../components/DeleteConfirmationModal';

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
      const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) || p.barcode?.includes(search);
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
      alert("Veuillez sélectionner une image valide.");
      return;
    }

    setUploadingImage(true);
    try {
      const url = await uploadImageToImgBB(file);
      setFormData(prev => ({ ...prev, imageUrl: url }));
    } catch (error) {
      console.error("Image upload error:", error);
      alert("Erreur lors de l'envoi de l'image. Vérifiez votre clé API ImgBB.");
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

  const updateStock = async (id: string, delta: number) => {
    if (!currentOrg) return;
    const p = products.find(prod => prod.id === id);
    if (!p) return;
    try {
      await updateDoc(doc(db, 'organizations', currentOrg.id, 'products', id), {
        stock: Math.max(0, (p.stock || 0) + delta),
        updatedAt: serverTimestamp()
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async () => {
    if (!currentOrg || !productToDelete) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, 'organizations', currentOrg.id, 'products', productToDelete), { active: false });
      setProductToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    } finally {
      setLoading(false);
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
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F5F5F0] bg-[#FDFDFB]">
                  <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] w-16">#</th>
                  <th className="px-4 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] w-20">Image</th>
                  <th 
                    className="px-6 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] cursor-pointer hover:text-[#5A5A40] transition-colors"
                    onClick={() => requestSort('name')}
                  >
                    <div className="flex items-center gap-2">
                       Produit
                       {sortConfig?.key === 'name' && <span className="text-[8px]">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>}
                    </div>
                  </th>
                  <th 
                    className="px-6 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] cursor-pointer hover:text-[#5A5A40] transition-colors"
                    onClick={() => requestSort('category')}
                  >
                    <div className="flex items-center gap-2">
                      Catégorie
                      {sortConfig?.key === 'category' && <span className="text-[8px]">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>}
                    </div>
                  </th>
                  <th 
                    className="px-6 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] cursor-pointer hover:text-[#5A5A40] transition-colors"
                    onClick={() => requestSort('stock')}
                  >
                    <div className="flex items-center gap-2">
                      Stock
                      {sortConfig?.key === 'stock' && <span className="text-[8px]">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>}
                    </div>
                  </th>
                  <th 
                    className="px-6 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] cursor-pointer hover:text-[#5A5A40] transition-colors"
                    onClick={() => requestSort('sellPrice')}
                  >
                    <div className="flex items-center gap-2">
                      Prix Vente
                      {sortConfig?.key === 'sellPrice' && <span className="text-[8px]">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>}
                    </div>
                  </th>
                  <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F5F0]">
                <AnimatePresence mode="popLayout">
                  {paginatedProducts.map((p, index) => (
                    <motion.tr
                      layout
                      key={p.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="group hover:bg-[#FDFDFB] transition-all"
                    >
                      <td className="px-8 py-5">
                        <span className="text-[10px] font-mono font-bold text-[#8E9299]">
                          {index + 1 + (currentPage - 1) * itemsPerPage}
                        </span>
                      </td>
                      <td className="px-4 py-5">
                        <div className="w-12 h-12 rounded-xl bg-[#F5F5F0] overflow-hidden flex items-center justify-center border border-[#E6E6E6]">
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <Package className="w-6 h-6 text-[#8E9299]/30" />
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-4">
                          <div className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center font-serif text-sm font-bold transition-all shrink-0",
                            "bg-[#F5F5F0] text-[#5A5A40] group-hover:bg-[#5A5A40] group-hover:text-white"
                          )}>
                            {p.name[0]}
                          </div>
                          <div className="flex flex-col">
                            <span className="text-sm font-bold text-[#1A1A19] group-hover:text-[#5A5A40] transition-colors">{p.name}</span>
                            {p.barcode && <span className="text-[9px] font-mono text-[#8E9299]">Ref: {p.barcode}</span>}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299] bg-[#F5F5F0] px-2 py-1 rounded-lg">
                          {p.category || 'Non classé'}
                        </span>
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "inline-flex items-center px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest",
                            p.stock <= 0 ? "bg-red-50 text-red-600" : 
                            p.stock <= (p.minStock || 5) ? "bg-amber-50 text-amber-600 animate-pulse" : 
                            "bg-emerald-50 text-emerald-600"
                          )}>
                            {p.stock} U
                          </div>
                          <div className="flex opacity-0 group-hover:opacity-100 transition-opacity">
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
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        <span className="text-sm font-mono font-bold text-[#1A1A19]">
                          {formatCurrency(p.sellPrice, currentOrg?.currency)}
                        </span>
                      </td>
                      <td className="px-8 py-5 text-right">
                        <div className="flex gap-1 justify-end">
                          {canEdit && (
                            <button 
                              onClick={() => handleOpenModal(p)} 
                              className="p-2.5 hover:bg-[#F5F5F0] rounded-xl text-[#8E9299] hover:text-[#5A5A40] transition-colors"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button 
                              onClick={() => setProductToDelete(p.id)} 
                              className="p-2.5 hover:bg-red-50 rounded-xl text-red-400 hover:text-red-600 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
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
                      onChange={(e) => setFormData({ ...formData, buyPrice: parseFloat(e.target.value) || 0 })}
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
                      onChange={(e) => setFormData({ ...formData, sellPrice: parseFloat(e.target.value) || 0 })}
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
                      onChange={(e) => setFormData({ ...formData, stock: parseFloat(e.target.value) || 0 })}
                      className="w-full px-4 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-[#8E9299] mb-2">Alerte stock bas</label>
                    <input
                      type="number"
                      value={formData.minStock}
                      onChange={(e) => setFormData({ ...formData, minStock: parseFloat(e.target.value) || 0 })}
                      className="w-full px-4 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-[#8E9299] mb-2">Image du produit (Optionnel)</label>
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 rounded-2xl bg-[#F5F5F0] border-2 border-dashed border-[#E6E6E6] flex items-center justify-center overflow-hidden relative group">
                      {formData.imageUrl ? (
                        <>
                          <img src={formData.imageUrl} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          <button
                            type="button"
                            onClick={() => setFormData({ ...formData, imageUrl: '' })}
                            className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </>
                      ) : (
                        <Package className="w-8 h-8 text-[#8E9299]/30" />
                      )}
                      {uploadingImage && (
                        <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
                          <Loader2 className="w-6 h-6 animate-spin text-[#5A5A40]" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1">
                      <label className="inline-flex items-center px-4 py-2 border border-[#E6E6E6] rounded-xl text-[10px] font-bold uppercase tracking-widest text-[#5A5A40] cursor-pointer hover:bg-[#F5F5F0] transition-colors">
                        {formData.imageUrl ? 'Changer l\'image' : 'Choisir une image'}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          disabled={uploadingImage}
                          className="hidden"
                        />
                      </label>
                      <p className="text-[9px] text-[#8E9299] mt-2 uppercase tracking-tight">Format supporté: JPG, PNG, WebP</p>
                    </div>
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

      <DeleteConfirmationModal
        isOpen={!!productToDelete}
        onClose={() => setProductToDelete(null)}
        onConfirm={handleDelete}
        loading={loading}
        title="Supprimer le produit"
        message="Êtes-vous sûr de vouloir supprimer ce produit ? Cette action est irréversible et le produit ne sera plus visible dans votre inventaire."
      />
    </div>
  );
}
