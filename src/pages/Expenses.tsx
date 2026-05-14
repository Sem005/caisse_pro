import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, onSnapshot, addDoc, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { formatCurrency, cn } from '../lib/utils';
import { Plus, Trash2, X, Loader2, Save, Wallet, Briefcase, Calendar, CheckCircle2, Building2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import DeleteConfirmationModal from '../components/DeleteConfirmationModal';

import { useNotifications } from '../hooks/useNotifications';

import { useTranslation } from 'react-i18next';

export default function Expenses() {
  const { currentOrg, userRole } = useOrganization();
  const { sendNotification } = useNotifications();
  const { t } = useTranslation();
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
            title: t('expenses.payment_notif_title'),
            message: t('expenses.payment_notif_message', { name: salaryForm.memberName, month: salaryForm.month }),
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
            title: t('expenses.new_payment_notif_title'),
            message: t('expenses.new_payment_notif_message', { name: salaryForm.memberName }),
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
        <h1 className="text-[32px] font-bold text-[#1A1A19] tracking-tight">{t('expenses.title')}</h1>
        <p className="text-[#8E9299] text-sm">{t('expenses.subtitle')}</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        <div className="bg-white p-6 sm:p-8 rounded-[2rem] border border-[#F5F5F0] shadow-sm relative overflow-hidden h-full">
          <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 mb-4 sm:mb-6">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-[#1A1A19] mb-1">
            {formatCurrency(stats.salaryMass, currentOrg?.currency || 'XOF')}
          </div>
          <div className="text-[10px] sm:text-[11px] font-medium text-[#8E9299] uppercase tracking-wider">{t('expenses.monthly_salary_mass')}</div>
        </div>

        <div className="bg-white p-6 sm:p-8 rounded-[2rem] border border-[#F5F5F0] shadow-sm relative overflow-hidden h-full">
          <div className="w-10 h-10 rounded-xl bg-pink-50 flex items-center justify-center text-pink-600 mb-4 sm:mb-6">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-[#1A1A19] mb-1">
            {formatCurrency(stats.fixedCharges, currentOrg?.currency || 'XOF')}
          </div>
          <div className="text-[10px] sm:text-[11px] font-medium text-[#8E9299] uppercase tracking-wider">{t('expenses.monthly_fixed_charges')}</div>
        </div>

        <div className="bg-white p-6 sm:p-8 rounded-[2rem] border border-[#F5F5F0] shadow-sm relative overflow-hidden h-full">
          <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-600 mb-4 sm:mb-6">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-[#1A1A19] mb-1">
            {stats.paidCount}/{stats.totalCount}
          </div>
          <div className="text-[10px] sm:text-[11px] font-medium text-[#8E9299] uppercase tracking-wider">{t('expenses.salaries_paid_this_month')}</div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="bg-white rounded-[2.5rem] border border-[#F5F5F0] shadow-sm overflow-hidden">
        <div className="p-4 sm:p-8 border-bottom border-[#F5F5F0] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex bg-[#F5F5F0] p-1 rounded-xl sm:p-1.5 sm:rounded-2xl w-full sm:w-fit">
            <button
              onClick={() => setActiveTab('salaries')}
              className={cn(
                "flex-1 sm:flex-none px-4 sm:px-6 py-2 sm:py-2.5 rounded-lg sm:rounded-xl text-[9px] sm:text-[10px] font-bold uppercase tracking-widest transition-all",
                activeTab === 'salaries' ? "bg-white text-[#1A1A19] shadow-sm" : "text-[#8E9299] hover:text-[#5A5A40]"
              )}
            >
              {t('expenses.tabs.salaries')}
            </button>
            <button
              onClick={() => setActiveTab('fixed')}
              className={cn(
                "flex-1 sm:flex-none px-4 sm:px-6 py-2 sm:py-2.5 rounded-lg sm:rounded-xl text-[9px] sm:text-[10px] font-bold uppercase tracking-widest transition-all",
                activeTab === 'fixed' ? "bg-white text-[#1A1A19] shadow-sm" : "text-[#8E9299] hover:text-[#5A5A40]"
              )}
            >
              {t('expenses.tabs.fixed')}
            </button>
          </div>

          <button
            onClick={() => {
              setEditingItem(null);
              setIsModalOpen(true);
            }}
            className="flex items-center justify-center gap-2 px-6 py-3.5 sm:py-3 bg-[#1A1A19] text-white rounded-xl font-bold uppercase tracking-widest text-[9px] hover:bg-[#5A5A40] transition-all shadow-sm active:scale-95"
          >
            <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            {activeTab === 'salaries' ? t('expenses.new_employee') : t('expenses.new_charge')}
          </button>
        </div>

        <div className="overflow-x-auto no-scrollbar">
          {activeTab === 'salaries' ? (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-[#F5F5F0]">
                  <th className="px-4 sm:px-8 py-5 text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299] shrink-0">{t('expenses.table.employee')}</th>
                  <th className="hidden lg:table-cell px-8 py-5 text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">{t('expenses.table.position')}</th>
                  <th className="px-4 sm:px-8 py-5 text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299] text-right">{t('expenses.table.salary')}</th>
                  <th className="hidden xs:table-cell px-4 sm:px-8 py-5 text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299] text-center">{t('common.status')}</th>
                  <th className="hidden md:table-cell px-8 py-5 text-[10px] font-bold uppercase tracking-widest text-[#8E9299] text-center">{t('expenses.table.progression')}</th>
                  <th className="px-4 sm:px-8 py-5 text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299] text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {salaries.map(salary => (
                  <tr key={salary.id} className="border-b border-[#F5F5F0]/50 hover:bg-[#F5F5F0]/20 transition-colors group">
                    <td className="px-4 sm:px-8 py-5">
                      <div className="flex items-center gap-3 sm:gap-4">
                        <div className={cn("w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center text-white text-[10px] sm:text-xs font-bold shrink-0", getAvatarColor(salary.memberName))}>
                          {getInitials(salary.memberName)}
                        </div>
                        <span className="font-semibold text-[#1A1A19] text-sm truncate max-w-[80px] sm:max-w-none">{salary.memberName}</span>
                      </div>
                    </td>
                    <td className="hidden lg:table-cell px-8 py-5 text-sm text-[#8E9299]">{salary.position || t('expenses.table.employee')}</td>
                    <td className="px-4 sm:px-8 py-5 text-right font-bold text-[#1A1A19] text-sm">
                      {formatCurrency(salary.amount, currentOrg?.currency || 'XOF')}
                    </td>
                    <td className="hidden xs:table-cell px-4 sm:px-8 py-5 text-center">
                      <span className={cn(
                        "px-2 sm:px-4 py-1 sm:py-1.5 rounded-full text-[8px] sm:text-[9px] font-bold uppercase tracking-widest whitespace-nowrap",
                        salary.status === 'paid' ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"
                      )}>
                        {salary.status === 'paid' ? t('credits.paid') : t('credits.unpaid')}
                      </span>
                    </td>
                    <td className="hidden md:table-cell px-8 py-5">
                      <div className="w-24 sm:w-32 mx-auto h-1.5 sm:h-2 bg-[#F5F5F0] rounded-full overflow-hidden">
                        <div 
                          className={cn(
                            "h-full transition-all duration-1000",
                            salary.status === 'paid' ? "w-full bg-gradient-to-r from-blue-500 to-teal-400" : "w-0"
                          )}
                        />
                      </div>
                    </td>
                    <td className="px-4 sm:px-8 py-5 text-right">
                      <div className="flex justify-end gap-1 sm:gap-2 sm:opacity-0 group-hover:opacity-100 transition-opacity">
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
                          className="p-1.5 sm:p-2 text-[#8E9299] hover:text-[#1A1A19] hover:bg-[#F5F5F0] rounded-lg sm:rounded-xl transition-all"
                        >
                          <Save className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </button>
                        <button 
                          onClick={() => setItemToDelete({ id: salary.id, category: 'salaries' })}
                          className="p-1.5 sm:p-2 text-[#8E9299] hover:text-[#D14D45] hover:bg-[#F5F5F0] rounded-lg sm:rounded-xl transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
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
                  <th className="px-4 sm:px-8 py-5 text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">{t('expenses.table.designation')}</th>
                  <th className="hidden xs:table-cell px-4 sm:px-8 py-5 text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">{t('expenses.table.category')}</th>
                  <th className="px-4 sm:px-8 py-5 text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299] text-right">{t('common.amount')}</th>
                  <th className="px-4 sm:px-8 py-5 text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299] text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map(expense => (
                  <tr key={expense.id} className="border-b border-[#F5F5F0]/50 hover:bg-[#F5F5F0]/20 transition-colors group">
                    <td className="px-4 sm:px-8 py-5 font-semibold text-[#1A1A19] text-sm">{expense.name}</td>
                    <td className="hidden xs:table-cell px-4 sm:px-8 py-5 text-sm text-[#8E9299]">{expense.category}</td>
                    <td className="px-4 sm:px-8 py-5 text-right font-bold text-[#1A1A19] text-sm">
                      {formatCurrency(expense.amount, currentOrg?.currency || 'XOF')}
                    </td>
                    <td className="px-4 sm:px-8 py-5 text-right">
                      <div className="flex justify-end gap-1 sm:gap-2 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => {
                            setEditingItem(expense);
                            setExpenseForm({ name: expense.name, amount: expense.amount, category: expense.category || 'Loyer' });
                            setIsModalOpen(true);
                          }}
                          className="p-1.5 sm:p-2 text-[#8E9299] hover:text-[#1A1A19] hover:bg-[#F5F5F0] rounded-lg sm:rounded-xl transition-all"
                        >
                          <Save className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </button>
                        <button 
                          onClick={() => setItemToDelete({ id: expense.id, category: 'expenses' })}
                          className="p-1.5 sm:p-2 text-[#8E9299] hover:text-[#D14D45] hover:bg-[#F5F5F0] rounded-lg sm:rounded-xl transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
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
              <h3 className="text-xl font-bold text-[#1A1A19] mb-2">{t('expenses.no_data')}</h3>
              <p className="text-[#8E9299] text-sm max-w-xs">{t('expenses.add_item_hint')}</p>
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
              className="relative bg-white w-full max-w-lg rounded-[2.5rem] p-6 sm:p-10 overflow-hidden shadow-2xl"
            >
              <div className="flex justify-between items-center mb-6 sm:mb-8">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-[#1A1A19]">
                    {editingItem ? t('common.edit') : t('common.add')} {activeTab === 'salaries' ? t('expenses.table.employee') : t('expenses.new_charge')}
                  </h2>
                  <p className="text-[#8E9299] text-[9px] sm:text-xs mt-1 tracking-tight uppercase font-bold tracking-widest">{t('expenses.record_details')}</p>
                </div>
                <button 
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 sm:p-3 hover:bg-[#F5F5F0] rounded-2xl text-[#8E9299] transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={activeTab === 'fixed' ? handleSubmitExpense : handleSubmitSalary} className="space-y-4 sm:space-y-6">
                <div>
                  <label className="block text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2">{activeTab === 'salaries' ? t('expenses.form.full_name') : t('expenses.form.charge_name')}</label>
                    <input
                      required
                      type="text"
                      value={activeTab === 'fixed' ? expenseForm.name : salaryForm.memberName}
                      onChange={(e) => activeTab === 'fixed' 
                        ? setExpenseForm({ ...expenseForm, name: e.target.value })
                        : setSalaryForm({ ...salaryForm, memberName: e.target.value })
                      }
                      className="w-full px-4 sm:px-5 py-3 sm:py-4 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#1A1A19]/10 text-sm font-medium"
                      placeholder={activeTab === 'salaries' ? "Sophie Martin" : "Boutique"}
                    />
                </div>

                {activeTab === 'salaries' && (
                  <div>
                    <label className="block text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2">{t('expenses.table.position')}</label>
                    <input
                      required
                      type="text"
                      value={salaryForm.position}
                      onChange={(e) => setSalaryForm({ ...salaryForm, position: e.target.value })}
                      className="w-full px-4 sm:px-5 py-3 sm:py-4 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#1A1A19]/10 text-sm font-medium"
                      placeholder={t('team.roles.cashier.title')}
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2">{t('expenses.form.monthly_amount')} ({currentOrg?.currency || 'XOF'})</label>
                  <input
                    required
                    type="number"
                    value={activeTab === 'fixed' ? expenseForm.amount : salaryForm.amount}
                    onChange={(e) => activeTab === 'fixed'
                      ? setExpenseForm({ ...expenseForm, amount: Number(e.target.value) })
                      : setSalaryForm({ ...salaryForm, amount: Number(e.target.value) })
                    }
                    className="w-full px-4 sm:px-5 py-3 sm:py-4 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#1A1A19]/10 text-sm font-medium"
                    placeholder="0"
                  />
                </div>

                {activeTab === 'salaries' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2">{t('expenses.form.period')}</label>
                      <input
                        type="month"
                        value={salaryForm.month}
                        onChange={(e) => setSalaryForm({ ...salaryForm, month: e.target.value })}
                        className="w-full px-4 sm:px-5 py-3 sm:py-4 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#1A1A19]/10 text-sm font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2">{t('common.status')}</label>
                      <select
                        value={salaryForm.status}
                        onChange={(e) => setSalaryForm({ ...salaryForm, status: e.target.value as 'pending' | 'paid' })}
                        className="w-full px-4 sm:px-5 py-3 sm:py-4 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#1A1A19]/10 text-sm font-medium appearance-none"
                      >
                        <option value="pending">{t('credits.unpaid')}</option>
                        <option value="paid">{t('credits.paid')}</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1.5 sm:mb-2">{t('expenses.table.category')}</label>
                    <select
                      value={expenseForm.category}
                      onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                      className="w-full px-4 sm:px-5 py-3 sm:py-4 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-2 focus:ring-[#1A1A19]/10 text-sm font-medium appearance-none"
                    >
                      <option value="rent">{t('expenses.categories.rent')}</option>
                      <option value="electricity">{t('expenses.categories.electricity')}</option>
                      <option value="water">{t('expenses.categories.water')}</option>
                      <option value="internet">{t('expenses.categories.internet')}</option>
                      <option value="transport">{t('expenses.categories.transport')}</option>
                      <option value="other">{t('expenses.categories.other')}</option>
                    </select>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-4 flex items-center justify-center gap-2 px-8 py-4 bg-[#1A1A19] text-white rounded-xl font-bold uppercase tracking-widest text-[10px] hover:bg-[#5A5A40] transition-all disabled:opacity-50 active:scale-95 shadow-lg"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {editingItem ? t('common.update') : t('common.save')}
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
        title={t('expenses.delete_title', { category: itemToDelete?.category === 'salaries' ? t('expenses.table.employee') : t('expenses.new_charge') })}
        message={t('expenses.delete_message')}
      />
    </div>
  );
}

