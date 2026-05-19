import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { collection, query, onSnapshot, addDoc, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { X, Plus, Trash2, Edit2, Loader2, Tags } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import DeleteConfirmationModal from './DeleteConfirmationModal';
import { useTranslation } from 'react-i18next';

export default function CategoryManager({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) {
  const { currentOrg } = useOrganization();
  const { t } = useTranslation();
  const [categories, setCategories] = useState<any[]>([]);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [catToDelete, setCatToDelete] = useState<string | null>(null);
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

  const handleDelete = async () => {
    if (!currentOrg || !catToDelete) return;
    setLoading(true);
    try {
      await deleteDoc(doc(db, 'organizations', currentOrg.id, 'categories', catToDelete));
      setCatToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'categories');
    } finally {
      setLoading(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence mode="wait">
      {isOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="bg-white rounded-[40px] w-full max-w-md overflow-hidden shadow-2xl border border-[#E6E6E6] z-[10001]"
          >
            <div className="bg-[#1A1A19] p-8 flex justify-between items-center text-white relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16 blur-2xl" />
              <div className="relative z-10">
                <h3 className="text-2xl font-serif font-bold flex items-center gap-3">
                  <Tags className="w-6 h-6 text-[#5A5A40]" /> <span>{t('inventory.manage_categories')}</span>
                </h3>
                <p className="text-[10px] text-white/40 uppercase tracking-[0.2em] mt-1 font-bold"><span>{t('settings.public_profile')}</span></p>
              </div>
              <button 
                onClick={onClose}
                className="relative z-10 p-2 hover:bg-white/10 rounded-full transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-8 sm:p-10 space-y-8">
              <form onSubmit={handleSubmit} className="flex gap-3">
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="flex-1 px-6 py-4 rounded-2xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40] focus:bg-white outline-none transition-all text-sm font-medium"
                  placeholder={t('inventory.form.category_name_placeholder', { defaultValue: 'Nom de la catégorie...' })}
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-4 bg-[#1A1A19] text-white rounded-2xl hover:bg-black transition-all disabled:opacity-50 shadow-xl shadow-black/10 active:scale-95 flex items-center justify-center min-w-[64px]"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : editingId ? <Save className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                </button>
              </form>

              <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                {categories.length === 0 ? (
                  <div className="py-12 text-center bg-[#FDFDFB] rounded-3xl border-2 border-dashed border-[#E6E6E6]">
                    <Tags className="w-12 h-12 text-[#E6E6E6] mx-auto mb-4 opacity-20" />
                    <p className="text-sm font-bold text-[#1A1A19]"><span>{t('dashboard.no_recent_activity')}</span></p>
                    <p className="text-[10px] text-[#8E9299] uppercase tracking-widest mt-1"><span>{t('inventory.create_first_category', { defaultValue: 'Créez votre première catégorie ci-dessus' })}</span></p>
                  </div>
                ) : (
                  categories.map((cat) => (
                    <motion.div 
                      layout
                      key={cat.id} 
                      className="flex items-center justify-between p-4 rounded-2xl bg-white border border-[#E6E6E6] shadow-sm hover:border-[#5A5A40] transition-all group"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-[#F5F5F0] flex items-center justify-center text-[#5A5A40] font-bold text-xs uppercase">
                          <span>{cat.name[0]}</span>
                        </div>
                        <span className="font-bold text-[#1A1A19] group-hover:text-[#5A5A40] transition-all truncate"><span>{cat.name}</span></span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(cat.id);
                            setNewName(cat.name);
                          }}
                          className="p-2.5 text-[#8E9299] hover:text-[#5A5A40] hover:bg-[#F5F5F0] rounded-xl transition-all"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCatToDelete(cat.id)}
                          className="p-2.5 text-[#8E9299] hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}

      <DeleteConfirmationModal
        isOpen={!!catToDelete}
        onClose={() => setCatToDelete(null)}
        onConfirm={handleDelete}
        loading={loading}
        title={t('modals.delete.title_category')}
        message={t('modals.delete.message_generic')}
      />
    </AnimatePresence>,
    document.body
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
