import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Search, User, CheckCircle2, Clock, AlertCircle, TrendingUp, HandCoins, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import DeleteConfirmationModal from '../components/DeleteConfirmationModal';
import RepaymentModal from '../components/RepaymentModal';

import { useTranslation } from 'react-i18next';

export default function Credits() {
  const { currentOrg } = useOrganization();
  const { t } = useTranslation();
  const [credits, setCredits] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [creditToDelete, setCreditToDelete] = useState<string | null>(null);
  const [repaymentTarget, setRepaymentTarget] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!currentOrg) return;
    const q = query(collection(db, 'organizations', currentOrg.id, 'credits'));
    return onSnapshot(q, (snap) => {
      const list: any[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setCredits(list);
    });
  }, [currentOrg]);

  const filteredCredits = credits.filter(c => c.customerName.toLowerCase().includes(search.toLowerCase()));

  const totalDebt = filteredCredits.reduce((sum, c) => sum + (c.totalAmount - c.paidAmount), 0);

  const handleRepay = async (credit: any) => {
    setRepaymentTarget(credit);
  };

  const confirmRepayment = async (repaid: number) => {
    if (!currentOrg || !repaymentTarget) return;

    setLoading(true);
    const newPaid = repaymentTarget.paidAmount + repaid;
    const newStatus = newPaid >= repaymentTarget.totalAmount ? 'paid' : 'partial';

    try {
      await updateDoc(doc(db, 'organizations', currentOrg.id, 'credits', repaymentTarget.id), {
        paidAmount: newPaid,
        status: newStatus,
        updatedAt: serverTimestamp()
      });
      setRepaymentTarget(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'credits');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!currentOrg || !creditToDelete) return;
    setLoading(true);
    try {
      await deleteDoc(doc(db, 'organizations', currentOrg.id, 'credits', creditToDelete));
      setCreditToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'credits');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-4 sm:gap-6 border-b border-[#E6E6E6] pb-6 sm:pb-10">
        <div className="space-y-1">
          <h2 className="text-2xl sm:text-4xl font-serif font-bold text-[#1A1A19] tracking-tight">{t('credits.title')}</h2>
          <p className="text-xs sm:text-base text-[#8E9299] font-medium leading-relaxed">{t('credits.subtitle')}</p>
        </div>
        <div className="w-full lg:w-auto bg-white px-6 sm:px-8 py-4 sm:py-5 rounded-[24px] sm:rounded-[32px] border border-[#E6E6E6] shadow-xl shadow-black/[0.02] flex lg:flex-col items-center lg:items-end justify-between relative overflow-hidden group min-w-[200px]">
          <div className="absolute top-0 right-0 w-16 h-16 bg-red-50 rounded-full -mr-8 -mt-8 blur-xl opacity-50 group-hover:opacity-100 transition-opacity" />
          <p className="text-[8px] sm:text-[10px] uppercase font-black tracking-[0.2em] text-[#8E9299] mb-0 sm:mb-1 relative z-10">{t('credits.total_debt')}</p>
          <p className="text-xl sm:text-3xl font-mono font-bold text-red-500 relative z-10">{formatCurrency(totalDebt, currentOrg?.currency)}</p>
        </div>
      </div>

      <div className="bg-white rounded-[24px] sm:rounded-[40px] border border-[#E6E6E6] shadow-xl shadow-black/[0.01] overflow-hidden">
        <div className="p-4 sm:p-8 border-b border-[#F5F5F0]">
          <div className="relative w-full max-w-xl">
            <Search className="absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 text-[#8E9299] w-4 h-4 sm:w-5 sm:h-5 opacity-50" />
            <input
              type="text"
              placeholder={t('credits.search_placeholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 sm:pl-14 pr-6 py-2.5 sm:py-4 rounded-xl sm:rounded-2xl bg-[#F5F5F0] border-2 border-transparent outline-none focus:bg-white focus:border-[#5A5A40] focus:ring-4 focus:ring-[#5A5A40]/5 transition-all font-medium text-[#1A1A19] text-xs sm:text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#F5F5F0]">
                <th className="hidden lg:table-cell px-8 py-5 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] w-16">#</th>
                <th className="px-4 sm:px-6 py-4 sm:py-5 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299]">{t('sales.customer')}</th>
                <th className="hidden sm:table-cell px-6 py-5 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">{t('common.status')}</th>
                <th className="hidden md:table-cell px-6 py-5 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">{t('common.total')}</th>
                <th className="px-4 sm:px-6 py-4 sm:py-5 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299]">{t('credits.remaining')}</th>
                <th className="px-4 sm:px-8 py-4 sm:py-5 text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299] text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5F5F0]">
              {filteredCredits.map((credit, index) => (
                <motion.tr
                  key={credit.id}
                  layout
                  className="group hover:bg-[#FDFDFB] transition-all"
                >
                  <td className="hidden lg:table-cell px-8 py-5">
                    <span className="text-[10px] font-mono font-bold text-[#8E9299]">
                      {index + 1}
                    </span>
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-5">
                    <div className="flex items-center gap-3 sm:gap-4">
                      <div className="w-8 h-8 sm:w-10 sm:h-10 bg-[#F5F5F0] rounded-lg sm:rounded-xl flex items-center justify-center font-serif text-xs sm:text-sm font-bold text-[#5A5A40] shrink-0">
                        {credit.customerName[0]}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs sm:text-sm font-bold text-[#1A1A19] truncate">{credit.customerName}</span>
                        <span className="text-[8px] text-[#8E9299] font-mono whitespace-nowrap">{formatDate(credit.updatedAt)}</span>
                      </div>
                    </div>
                  </td>
                  <td className="hidden sm:table-cell px-6 py-5">
                    <div className={cn(
                      "inline-flex items-center px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-[0.1em] whitespace-nowrap",
                      credit.status === 'paid' ? "bg-emerald-50 text-emerald-600" : 
                      credit.status === 'partial' ? "bg-amber-50 text-amber-600" : "bg-red-50 text-red-600"
                    )}>
                      {credit.status === 'paid' ? t('credits.paid') : credit.status === 'partial' ? t('credits.partial') : t('credits.unpaid')}
                    </div>
                  </td>
                  <td className="hidden md:table-cell px-6 py-5">
                    <span className="text-xs sm:text-sm font-mono font-bold text-[#1A1A19]">
                      {formatCurrency(credit.totalAmount, currentOrg?.currency)}
                    </span>
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-5">
                    <div className="flex flex-col">
                      <span className={cn(
                        "text-xs sm:text-sm font-mono font-bold",
                        credit.status === 'paid' ? "text-emerald-600" : "text-red-500"
                      )}>
                        {formatCurrency(credit.totalAmount - credit.paidAmount, currentOrg?.currency)}
                      </span>
                      <div className="hidden xs:block w-16 sm:w-24 h-1 bg-[#F5F5F0] rounded-full mt-1 sm:mt-1.5 overflow-hidden">
                        <div 
                          className={cn(
                            "h-full transition-all duration-1000",
                            credit.status === 'paid' ? "bg-emerald-500" : "bg-[#5A5A40]"
                          )}
                          style={{ width: `${Math.min(100, (credit.paidAmount / credit.totalAmount) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-4 sm:px-8 py-3 sm:py-5 text-right">
                    <div className="flex items-center justify-end gap-1 sm:gap-2">
                      {credit.status !== 'paid' && (
                        <button
                          onClick={() => handleRepay(credit)}
                          className="bg-[#1A1A19] text-white px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg sm:rounded-xl text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] hover:bg-black transition-all flex items-center gap-1.5 sm:gap-2 whitespace-nowrap"
                        >
                          <HandCoins className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                          {t('credits.pay')}
                        </button>
                      )}
                      <button 
                        onClick={() => setCreditToDelete(credit.id)}
                        className="p-2 sm:p-2.5 text-[#8E9299] hover:text-red-500 hover:bg-red-50 rounded-lg sm:rounded-xl transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </button>
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredCredits.length === 0 && (
          <div className="py-20 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mb-4">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 opacity-40" />
            </div>
            <h3 className="text-base font-serif font-bold text-[#1A1A19]">{t('credits.healthy_situation')}</h3>
            <p className="text-[10px] text-[#8E9299] font-bold uppercase tracking-[0.2em] mt-1">{t('credits.no_pending_credits')}</p>
          </div>
        )}
      </div>

      <DeleteConfirmationModal
        isOpen={!!creditToDelete}
        onClose={() => setCreditToDelete(null)}
        onConfirm={handleDelete}
        loading={loading}
        title={t('credits.delete_title')}
        message={t('credits.delete_message')}
      />

      <RepaymentModal
        isOpen={!!repaymentTarget}
        onClose={() => setRepaymentTarget(null)}
        onConfirm={confirmRepayment}
        customerName={repaymentTarget?.customerName || ''}
        totalAmount={repaymentTarget?.totalAmount || 0}
        remainingAmount={(repaymentTarget?.totalAmount || 0) - (repaymentTarget?.paidAmount || 0)}
        currency={currentOrg?.currency}
        loading={loading}
      />
    </div>
  );
}
