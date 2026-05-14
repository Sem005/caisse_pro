import React, { useState } from 'react';
import { HandCoins, X, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { formatCurrency } from '../lib/utils';
import { useTranslation } from 'react-i18next';

interface RepaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (amount: number) => void;
  customerName: string;
  totalAmount: number;
  remainingAmount: number;
  currency?: string;
  loading?: boolean;
}

export default function RepaymentModal({
  isOpen,
  onClose,
  onConfirm,
  customerName,
  totalAmount,
  remainingAmount,
  currency,
  loading
}: RepaymentModalProps) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState(remainingAmount.toString());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!isNaN(numAmount) && numAmount > 0) {
      onConfirm(numAmount);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
          />
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative bg-white w-full max-w-md rounded-[2.5rem] p-6 sm:p-8 shadow-2xl overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 rounded-full -mr-16 -mt-16 blur-3xl opacity-50" />
            
            <button 
              onClick={onClose}
              className="absolute top-6 right-6 p-2 hover:bg-[#F5F5F0] rounded-xl text-[#8E9299] transition-all"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="relative z-10">
              <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-6">
                <HandCoins className="w-7 h-7" />
              </div>

              <h3 className="text-xl font-bold text-[#1A1A19] mb-1">{t('credits.repayment_modal.title')}</h3>
              <p className="text-sm text-[#8E9299] mb-8">
                {t('credits.repayment_modal.customer_label')} <span className="text-[#1A1A19] font-bold">{customerName}</span>
              </p>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-[#F5F5F0]/50 border border-[#E6E6E6]">
                    <p className="text-[9px] font-black uppercase tracking-widest text-[#8E9299] mb-1">{t('credits.repayment_modal.total_credit')}</p>
                    <p className="font-mono font-bold text-[#1A1A19]">{formatCurrency(totalAmount, currency)}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-100">
                    <p className="text-[9px] font-black uppercase tracking-widest text-emerald-600 mb-1">{t('credits.repayment_modal.remaining')}</p>
                    <p className="font-mono font-bold text-emerald-700">{formatCurrency(remainingAmount, currency)}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299]">{t('credits.repayment_modal.amount_paid')}</label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      autoFocus
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-6 py-4 rounded-2xl bg-[#F5F5F0] border-2 border-transparent focus:border-emerald-500/20 focus:bg-white text-[#1A1A19] font-mono font-bold transition-all outline-none"
                    />
                    <div className="absolute right-6 top-1/2 -translate-y-1/2 text-[#8E9299] text-xs font-bold uppercase">
                      {currency || 'XOF'}
                    </div>
                  </div>
                </div>

                <div className="flex gap-4 pt-4">
                  <button
                    type="submit"
                    disabled={loading || !amount || parseFloat(amount) <= 0}
                    className="flex-1 bg-[#1A1A19] text-white py-5 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-black transition-all shadow-xl shadow-black/10 flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {loading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    {t('credits.repayment_modal.confirm')}
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

// Minimal Check icon since I don't want to add it to imports if not needed, but let's use Lucide's
function Check({ className }: { className?: string }) {
  return (
    <svg 
      className={className} 
      xmlns="http://www.w3.org/2000/svg" 
      width="24" height="24" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
