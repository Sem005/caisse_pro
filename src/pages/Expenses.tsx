import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, onSnapshot, addDoc, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { formatCurrency, cn } from '../lib/utils';
import { Plus, Trash2, X, Loader2, Save, Wallet, Briefcase, Calendar, CheckCircle2, Building2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import DeleteConfirmationModal from '../components/DeleteConfirmationModal';

import { useNotifications } from '../hooks/useNotifications';

export default function Expenses() {
  const { currentOrg, userRole } = useOrganization();
  const { sendNotification } = useNotifications();
  const isOwner = userRole === 'owner';

  const [activeTab, setActiveTab] = useState<'salaries' | 'fixed'>('salaries');
  const [expenses, setExpenses] = useState<any[]>([]);
  const [salaries, setSalaries] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [itemToDelete, setItemToDelete] = useState<{ id: string, category: 'expenses' | 'salaries' } | null>(null);
  const [loading, setLoading] = useState(false);

  // Form states
  const [expenseForm, setExpenseForm] = useState({
    name: '',
    amount: 0,
    category: 'Loyer'
  });

  const [salaryForm, setSalaryForm] = useState({
    memberName: '',
    amount: 0,
    position: '',
    status: 'pending' as 'pending' | 'paid',
    month: new Date().toISOString().slice(0, 7) // YYYY-MM
  });

  useEffect(() => {
    if (!currentOrg) return;

    const unsubExpenses = onSnapshot(collection(db, 'organizations', currentOrg.id, 'expenses'), (snap) => {
      setExpenses(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const unsubSalaries = onSnapshot(collection(db, 'organizations', currentOrg.id, 'salaries'), (snap) => {
      setSalaries(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsubExpenses();
      unsubSalaries();
    };
  }, [currentOrg]);

  // Statistics
  const stats = useMemo(() => {
    const currentMonth = new Date().toISOString().slice(0, 7);
    const monthlySalaries = salaries.filter(s => s.month === currentMonth);
    const salaryMass = monthlySalaries.reduce((sum, s) => sum + (s.amount || 0), 0);
    const paidCount = monthlySalaries.filter(s => s.status === 'paid').length;
    const totalCount = monthlySalaries.length;
    const fixedCharges = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);

    return { salaryMass, fixedCharges, paidCount, totalCount };
  }, [salaries, expenses]);

  const handleSubmitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrg) return;
    setLoading(true);

    try {
      if (editingItem) {
        await updateDoc(doc(db, 'organizations', currentOrg.id, 'expenses', editingItem.id), {
          ...expenseForm,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'organizations', currentOrg.id, 'expenses'), {
          ...expenseForm,
          orgId: currentOrg.id,
          createdAt: serverTimestamp()
        });
      }
      setIsModalOpen(false);
      setEditingItem(null);
      setExpenseForm({ name: '', amount: 0, category: 'Loyer' });
    } catch (error) {
      handleFirestoreError(error, editingItem ? OperationType.UPDATE : OperationType.CREATE, 'expenses');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrg) return;
    setLoading(true);

    try {
      if (editingItem) {
        await updateDoc(doc(db, 'organizations', currentOrg.id, 'salaries', editingItem.id), {
          ...salaryForm,
          updatedAt: serverTimestamp()
        });
        if (salaryForm.status === 'paid' && editingItem.status !== 'paid') {
          await sendNotification({
            title: 'Salaire Payé',
            message: `Le salaire de ${salaryForm.memberName} pour le mois de ${salaryForm.month} a été marqué comme payé.`,
            type: 'success',
            actionUrl: 'expenses'
          });
        }
      } else {
        await addDoc(collection(db, 'organizations', currentOrg.id, 'salaries'), {
          ...salaryForm,
          orgId: currentOrg.id,
          createdAt: serverTimestamp()
        });
        if (salaryForm.status === 'paid') {
          await sendNotification({
            title: 'Nouveau Salaire Payé',
            message: `Un paiement de salaire a été enregistré pour ${salaryForm.memberName}.`,
            type: 'success',
            actionUrl: 'expenses'
          });
        }
      }
      setIsModalOpen(false);
      setEditingItem(null);
      setSalaryForm({ memberName: '', amount: 0, position: '', status: 'pending', month: new Date().toISOString().slice(0, 7) });
    } catch (error) {
      handleFirestoreError(error, editingItem ? OperationType.UPDATE : OperationType.CREATE, 'salaries');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!currentOrg || !itemToDelete) return;
    setLoading(true);
    try {
      await deleteDoc(doc(db, 'organizations', currentOrg.id, itemToDelete.category, itemToDelete.id));
      setItemToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, itemToDelete.category);
    } finally {
      setLoading(false);
    }
  };

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const getAvatarColor = (name: string) => {
    const colors = ['bg-blue-500', 'bg-orange-500', 'bg-teal-500', 'bg-purple-500', 'bg-pink-500'];
    const index = name.length % colors.length;
    return colors[index];
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div>
        <h1 className="text-[32px] font-bold text-[#1A1A19] tracking-tight">Salaires & Charges</h1>
        <p className="text-[#8E9299] text-sm">Gestion des salaires des employés et des charges fixes</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-8 rounded-[2rem] border border-[#F5F5F0] shadow-sm relative overflow-hidden h-full">
          <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 mb-6">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="text-2xl font-bold text-[#1A1A19] mb-1">
            {formatCurrency(stats.salaryMass, currentOrg?.currency || 'XOF')}
          </div>
          <div className="text-[11px] font-medium text-[#8E9299] uppercase tracking-wider">Masse salariale mensuelle</div>
        </div>

        <div className="bg-white p-8 rounded-[2rem] border border-[#F5F5F0] shadow-sm relative overflow-hidden h-full">
          <div className="w-10 h-10 rounded-xl bg-pink-50 flex items-center justify-center text-pink-600 mb-6">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="text-2xl font-bold text-[#1A1A19] mb-1">
            {formatCurrency(stats.fixedCharges, currentOrg?.currency || 'XOF')}
          </div>
          <div className="text-[11px] font-medium text-[#8E9299] uppercase tracking-wider">Charges fixes mensuelles</div>
        </div>

        <div className="bg-white p-8 rounded-[2rem] border border-[#F5F5F0] shadow-sm relative overflow-hidden h-full">
          <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-600 mb-6">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="text-2xl font-bold text-[#1A1A19] mb-1">
            {stats.paidCount}/{stats.totalCount}
          </div>
          <div className="text-[11px] font-medium text-[#8E9299] uppercase tracking-wider">Salaires payés ce mois</div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="bg-white rounded-[2.5rem] border border-[#F5F5F0] shadow-sm overflow-hidden">
        <div className="p-8 border-bottom border-[#F5F5F0] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex bg-[#F5F5F0] p-1.5 rounded-2xl w-fit">
            <button
              onClick={() => setActiveTab('salaries')}
              className={cn(
                "px-6 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all",
                activeTab === 'salaries' ? "bg-white text-[#1A1A19] shadow-sm" : "text-[#8E9299] hover:text-[#5A5A40]"
              )}
            >
              Salaires des employés
            </button>
            <button
              onClick={() => setActiveTab('fixed')}
              className={cn(
                "px-6 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all",
                activeTab === 'fixed' ? "bg-white text-[#1A1A19] shadow-sm" : "text-[#8E9299] hover:text-[#5A5A40]"
              )}
            >
              Charges Fixes
            </button>
          </div>

          <button
            onClick={() => {
              setEditingItem(null);
              setIsModalOpen(true);
            }}
            className="flex items-center justify-center gap-2 px-6 py-3 bg-[#1A1A19] text-white rounded-xl font-bold uppercase tracking-widest text-[9px] hover:bg-[#5A5A40] transition-all shadow-sm active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            Nouveau {activeTab === 'salaries' ? 'Employé' : 'Charge'}
          </button>
        </div>

        <div className="overflow-x-auto no-scrollbar">
          {activeTab === 'salaries' ? (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-[#F5F5F0]">
                  <th className="px-8 py-5 text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">Employé</th>
                  <th className="px-8 py-5 text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">Poste</th>
                  <th className="px-8 py-5 text-[10px] font-bold uppercase tracking-widest text-[#8E9299] text-right">Salaire</th>
                  <th className="px-8 py-5 text-[10px] font-bold uppercase tracking-widest text-[#8E9299] text-center">Statut {new Date().toLocaleDateString('fr-FR', { month: 'long' }).toUpperCase()}</th>
                  <th className="px-8 py-5 text-[10px] font-bold uppercase tracking-widest text-[#8E9299] text-center">Progression</th>
                  <th className="px-8 py-5 text-[10px] font-bold uppercase tracking-widest text-[#8E9299] text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {salaries.map(salary => (
                  <tr key={salary.id} className="border-b border-[#F5F5F0]/50 hover:bg-[#F5F5F0]/20 transition-colors group">
                    <td className="px-8 py-5">
                      <div className="flex items-center gap-4">
                        <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-white text-xs font-bold", getAvatarColor(salary.memberName))}>
                          {getInitials(salary.memberName)}
                        </div>
                        <span className="font-semibold text-[#1A1A19]">{salary.memberName}</span>
                      </div>
                    </td>
                    <td className="px-8 py-5 text-sm text-[#8E9299]">{salary.position || 'Employé'}</td>
                    <td className="px-8 py-5 text-right font-bold text-[#1A1A19]">
                      {formatCurrency(salary.amount, currentOrg?.currency || 'XOF')}
                    </td>
                    <td className="px-8 py-5 text-center">
                      <span className={cn(
                        "px-4 py-1.5 rounded-full text-[9px] font-bold uppercase tracking-widest",
                        salary.status === 'paid' ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"
                      )}>
                        {salary.status === 'paid' ? 'Payé' : 'En attente'}
                      </span>
                    </td>
                    <td className="px-8 py-5">
                      <div className="w-32 mx-auto h-2 bg-[#F5F5F0] rounded-full overflow-hidden">
                        <div 
                          className={cn(
                            "h-full transition-all duration-1000",
                            salary.status === 'paid' ? "w-full bg-gradient-to-r from-blue-500 to-teal-400" : "w-0"
                          )}
                        />
                      </div>
                    </td>
                    <td className="px-8 py-5 text-right">
                      <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => {
                            setEditingItem(salary);
                            setSalaryForm({ 
                              memberName: salary.memberName, 
                              amount: salary.amount, 
                              position: salary.position || '',
                              status: salary.status, 
                              month: salary.month 
                            });
                            setIsModalOpen(true);
                          }}
                          className="p-2 text-[#8E9299] hover:text-[#1A1A19] hover:bg-[#F5F5F0] rounded-xl transition-all"
                        >
                          <Save className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => setItemToDelete({ id: salary.id, category: 'salaries' })}
                          className="p-2 text-[#8E9299] hover:text-[#D14D45] hover:bg-[#F5F5F0] rounded-xl transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-[#F5F5F0]">
                  <th className="px-8 py-5 text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">Désignation</th>
                  <th className="px-8 py-5 text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">Catégorie</th>
                  <th className="px-8 py-5 text-[10px] font-bold uppercase tracking-widest text-[#8E9299] text-right">Montant</th>
                  <th className="px-8 py-5 text-[10px] font-bold uppercase tracking-widest text-[#8E9299] text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map(expense => (
                  <tr key={expense.id} className="border-b border-[#F5F5F0]/50 hover:bg-[#F5F5F0]/20 transition-colors group">
                    <td className="px-8 py-5 font-semibold text-[#1A1A19]">{expense.name}</td>
                    <td className="px-8 py-5 text-sm text-[#8E9299]">{expense.category}</td>
                    <td className="px-8 py-5 text-right font-bold text-[#1A1A19]">
                      {formatCurrency(expense.amount, currentOrg?.currency || 'XOF')}
                    </td>
                    <td className="px-8 py-5 text-right">
                      <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => {
                            setEditingItem(expense);
                            setExpenseForm({ name: expense.name, amount: expense.amount, category: expense.category || 'Loyer' });
                            setIsModalOpen(true);
                          }}
                          className="p-2 text-[#8E9299] hover:text-[#1A1A19] hover:bg-[#F5F5F0] rounded-xl transition-all"
                        >
                          <Save className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => setItemToDelete({ id: expense.id, category: 'expenses' })}
                          className="p-2 text-[#8E9299] hover:text-[#D14D45] hover:bg-[#F5F5F0] rounded-xl transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {((activeTab === 'salaries' && salaries.length === 0) || (activeTab === 'fixed' && expenses.length === 0)) && (
            <div className="py-24 flex flex-col items-center justify-center text-center">
              <div className="w-20 h-20 rounded-full bg-[#F5F5F0] flex items-center justify-center mb-6">
                <Briefcase className="w-8 h-8 text-[#8E9299]/30" />
              </div>
              <h3 className="text-xl font-bold text-[#1A1A19] mb-2">Aucune donnée enregistrée</h3>
              <p className="text-[#8E9299] text-sm max-w-xs">Commencez par ajouter un élément via le bouton "Nouveau" ci-dessus.</p>
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-[#1A1A19]/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-lg rounded-[2.5rem] p-10 overflow-hidden shadow-2xl"
            >
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h2 className="text-2xl font-bold text-[#1A1A19]">
                    {editingItem ? 'Modifier' : 'Ajouter'} {activeTab === 'salaries' ? 'un employé' : 'une charge'}
                  </h2>
                  <p className="text-[#8E9299] text-xs mt-1 tracking-tight uppercase font-bold tracking-widest">Détails de l'enregistrement</p>
                </div>
                <button 
                  onClick={() => setIsModalOpen(false)}
                  className="p-3 hover:bg-[#F5F5F0] rounded-2xl text-[#8E9299] transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={activeTab === 'fixed' ? handleSubmitExpense : handleSubmitSalary} className="space-y-6">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-2">{activeTab === 'salaries' ? 'Nom et Prénom' : 'Intitulé de la charge'}</label>
                  <input
                    required
                    type="text"
                    value={activeTab === 'fixed' ? expenseForm.name : salaryForm.memberName}
                    onChange={(e) => activeTab === 'fixed' 
                      ? setExpenseForm({ ...expenseForm, name: e.target.value })
                      : setSalaryForm({ ...salaryForm, memberName: e.target.value })
                    }
                    className="w-full px-5 py-4 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#1A1A19]/10 text-sm font-medium"
                    placeholder={activeTab === 'salaries' ? "Ex: Sophie Martin" : "Ex: Loyer Boutique"}
                  />
                </div>

                {activeTab === 'salaries' && (
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-2">Poste occupé</label>
                    <input
                      required
                      type="text"
                      value={salaryForm.position}
                      onChange={(e) => setSalaryForm({ ...salaryForm, position: e.target.value })}
                      className="w-full px-5 py-4 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#1A1A19]/10 text-sm font-medium"
                      placeholder="Ex: Responsable Ventes"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-2">Montant mensuel ({currentOrg?.currency || 'XOF'})</label>
                  <input
                    required
                    type="number"
                    value={activeTab === 'fixed' ? expenseForm.amount : salaryForm.amount}
                    onChange={(e) => activeTab === 'fixed'
                      ? setExpenseForm({ ...expenseForm, amount: Number(e.target.value) })
                      : setSalaryForm({ ...salaryForm, amount: Number(e.target.value) })
                    }
                    className="w-full px-5 py-4 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#1A1A19]/10 text-sm font-medium"
                    placeholder="0"
                  />
                </div>

                {activeTab === 'salaries' ? (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-2">Période</label>
                      <input
                        type="month"
                        value={salaryForm.month}
                        onChange={(e) => setSalaryForm({ ...salaryForm, month: e.target.value })}
                        className="w-full px-5 py-4 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#1A1A19]/10 text-sm font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-2">Statut</label>
                      <select
                        value={salaryForm.status}
                        onChange={(e) => setSalaryForm({ ...salaryForm, status: e.target.value as 'pending' | 'paid' })}
                        className="w-full px-5 py-4 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#1A1A19]/10 text-sm font-medium appearance-none"
                      >
                        <option value="pending">En attente</option>
                        <option value="paid">Payé</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-2">Catégorie</label>
                    <select
                      value={expenseForm.category}
                      onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                      className="w-full px-5 py-4 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#1A1A19]/10 text-sm font-medium appearance-none"
                    >
                      <option value="Loyer">Loyer</option>
                      <option value="Electricité">Electricité</option>
                      <option value="Eau">Eau</option>
                      <option value="Internet">Internet</option>
                      <option value="Transport">Transport</option>
                      <option value="Autre">Autre</option>
                    </select>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-4 flex items-center justify-center gap-2 px-8 py-4 bg-[#1A1A19] text-white rounded-xl font-bold uppercase tracking-widest text-[10px] hover:bg-[#5A5A40] transition-all disabled:opacity-50 active:scale-95 shadow-lg"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {editingItem ? 'Mettre à jour' : 'Enregistrer'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <DeleteConfirmationModal
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        onConfirm={handleDelete}
        loading={loading}
        title={`Supprimer ${itemToDelete?.category === 'salaries' ? 'l\'employé' : 'la charge'}`}
        message="Êtes-vous sûr de vouloir supprimer cet élément ? Cette action supprimera définitivement l'enregistrement de votre base de données."
      />
    </div>
  );
}

