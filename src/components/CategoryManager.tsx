import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, addDoc, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { X, Plus, Trash2, Edit2, Loader2, Tags } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function CategoryManager({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) {
  const { currentOrg } = useOrganization();
  const [categories, setCategories] = useState<any[]>([]);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!currentOrg) return;
    const q = collection(db, 'organizations', currentOrg.id, 'categories');
    return onSnapshot(q, (snap) => {
      setCategories(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
  }, [currentOrg]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrg || !newName.trim()) return;
    setLoading(true);

    try {
      if (editingId) {
        await updateDoc(doc(db, 'organizations', currentOrg.id, 'categories', editingId), {
          name: newName.trim()
        });
        setEditingId(null);
      } else {
        await addDoc(collection(db, 'organizations', currentOrg.id, 'categories'), {
          name: newName.trim(),
          orgId: currentOrg.id,
          createdAt: serverTimestamp()
        });
      }
      setNewName('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'categories');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!currentOrg || !confirm("Supprimer cette catégorie ?")) return;
    try {
      await deleteDoc(doc(db, 'organizations', currentOrg.id, 'categories', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'categories');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="bg-white rounded-[40px] w-full max-w-md overflow-hidden shadow-2xl border border-[#E6E6E6]"
          >
            <div className="bg-[#1A1A19] p-6 flex justify-between items-center text-white">
              <h3 className="text-xl font-serif font-medium flex items-center gap-2">
                <Tags className="w-5 h-5" /> Gérer les catégories
              </h3>
              <button onClick={onClose}><X /></button>
            </div>

            <div className="p-8 space-y-6">
              <form onSubmit={handleSubmit} className="flex gap-2">
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="flex-1 px-4 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#5A5A40]/20"
                  placeholder="Nouvelle catégorie..."
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-3 bg-[#5A5A40] text-white rounded-xl hover:bg-[#4A4A30] transition-all disabled:opacity-50"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : editingId ? <Save className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                </button>
              </form>

              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                {categories.map((cat) => (
                  <div key={cat.id} className="flex items-center justify-between p-3 rounded-xl bg-[#F5F5F0]/50 border border-[#E6E6E6]">
                    <span className="font-medium">{cat.name}</span>
                    <div className="flex gap-1">
                      <button
                        onClick={() => {
                          setEditingId(cat.id);
                          setNewName(cat.name);
                        }}
                        className="p-2 text-[#8E9299] hover:text-[#5A5A40]"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(cat.id)}
                        className="p-2 text-red-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function Save({ className }: { className?: string }) {
  return (
    <svg 
      className={className} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round"
    >
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
      <polyline points="17 21 17 13 7 13 7 21" />
      <polyline points="7 3 7 8 15 8" />
    </svg>
  );
}
