import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Plus, Search, Edit2, Trash2, Package, X, Loader2, Save, Download } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function Inventory() {
  const { currentOrg } = useOrganization();
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    buyPrice: 0,
    sellPrice: 0,
    stock: 0,
    minStock: 5,
    category: '',
    barcode: ''
  });

  useEffect(() => {
    if (!currentOrg) return;
    const q = query(collection(db, 'organizations', currentOrg.id, 'products'), where('active', '==', true));
    return onSnapshot(q, (snap) => {
      const list: any[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setProducts(list);
    });
  }, [currentOrg]);

  const filteredProducts = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  const handleOpenModal = (product: any = null) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name,
        buyPrice: product.buyPrice,
        sellPrice: product.sellPrice,
        stock: product.stock,
        minStock: product.minStock || 5,
        category: product.category || '',
        barcode: product.barcode || ''
      });
    } else {
      setEditingProduct(null);
      setFormData({ name: '', buyPrice: 0, sellPrice: 0, stock: 0, minStock: 5, category: '', barcode: '' });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrg) return;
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
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-serif font-medium">Gestion du Stock</h2>
          <p className="text-[#8E9299]">Gérez votre catalogue de produits et inventaire</p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="bg-[#5A5A40] text-white px-6 py-3 rounded-full flex items-center gap-2 font-medium hover:bg-[#4A4A30] transition-all"
        >
          <Plus className="w-5 h-5" /> Ajouter un produit
        </button>
      </div>

      <div className="bg-white rounded-[32px] border border-[#E6E6E6] shadow-sm overflow-hidden">
        <div className="p-6 border-b border-[#E6E6E6] flex flex-col sm:flex-row gap-4 justify-between items-center text-sm">
          <div className="relative w-full sm:w-96 font-medium">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8E9299] w-4 h-4" />
            <input
              type="text"
              placeholder="Rechercher par nom..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-1 focus:ring-[#5A5A40] transition-all"
            />
          </div>
          <div className="flex gap-4 items-center">
            <span className="text-[#8E9299]">{filteredProducts.length} produits</span>
            <button className="flex items-center gap-2 text-[#5A5A40] font-bold uppercase tracking-widest text-[10px]">
              <Download className="w-3 h-3" /> Exporter
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-[#F5F5F0]/50 border-b border-[#E6E6E6]">
                <th className="px-6 py-4 text-left font-serif font-medium italic text-[#8E9299]">Produit</th>
                <th className="px-6 py-4 text-left font-serif font-medium italic text-[#8E9299]">Catégorie</th>
                <th className="px-6 py-4 text-left font-serif font-medium italic text-[#8E9299]">Prix d'achat</th>
                <th className="px-6 py-4 text-left font-serif font-medium italic text-[#8E9299]">Prix de vente</th>
                <th className="px-6 py-4 text-left font-serif font-medium italic text-[#8E9299]">Stock</th>
                <th className="px-6 py-4 text-right font-serif font-medium italic text-[#8E9299]">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((p) => (
                <tr key={p.id} className="border-bottom border-[#E6E6E6] hover:bg-[#F5F5F0]/30 transition-all group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-[#F5F5F0] rounded-lg flex items-center justify-center">
                        <Package className="w-4 h-4 text-[#8E9299]" />
                      </div>
                      <span className="font-semibold text-[#1A1A1A]">{p.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-[#8E9299]">{p.category || 'Non classé'}</td>
                  <td className="px-6 py-4 font-mono">{formatCurrency(p.buyPrice, currentOrg?.currency)}</td>
                  <td className="px-6 py-4 font-mono font-bold">{formatCurrency(p.sellPrice, currentOrg?.currency)}</td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "px-3 py-1 rounded-full text-xs font-mono font-bold",
                      p.stock <= (p.minStock || 5) ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"
                    )}>
                      {p.stock}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right space-x-2">
                    <button onClick={() => handleOpenModal(p)} className="p-2 hover:bg-[#F5F5F0] rounded-lg text-[#8E9299] hover:text-[#1A1A1A]">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(p.id)} className="p-2 hover:bg-red-50 rounded-lg text-red-400 hover:text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-[#8E9299] mb-2">Prix d'achat</label>
                    <input
                      type="number"
                      required
                      value={formData.buyPrice}
                      onChange={(e) => setFormData({ ...formData, buyPrice: parseFloat(e.target.value) })}
                      className="w-full px-4 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-[#8E9299] mb-2">Prix de vente</label>
                    <input
                      type="number"
                      required
                      value={formData.sellPrice}
                      onChange={(e) => setFormData({ ...formData, sellPrice: parseFloat(e.target.value) })}
                      className="w-full px-4 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20 font-mono"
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
    </div>
  );
}
