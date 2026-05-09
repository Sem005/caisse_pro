import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Search, User, CheckCircle2, Clock, AlertCircle, TrendingUp, HandCoins } from 'lucide-react';
import { motion } from 'motion/react';

export default function Credits() {
  const { currentOrg } = useOrganization();
  const [credits, setCredits] = useState<any[]>([]);
  const [search, setSearch] = useState('');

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
    const amount = prompt(`Entrez le montant remboursé par ${credit.customerName} :`, (credit.totalAmount - credit.paidAmount).toString());
    if (amount === null || isNaN(parseFloat(amount))) return;

    const repaid = parseFloat(amount);
    const newPaid = credit.paidAmount + repaid;
    const newStatus = newPaid >= credit.totalAmount ? 'paid' : 'partial';

    try {
      await updateDoc(doc(db, 'organizations', currentOrg.id, 'credits', credit.id), {
        paidAmount: newPaid,
        status: newStatus,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'credits');
    }
  };

  return (    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 border-b border-[#E6E6E6] pb-10">
        <div className="space-y-1">
          <h2 className="text-4xl font-serif font-bold text-[#1A1A19] tracking-tight">Gestion des Crédits</h2>
          <p className="text-[#8E9299] font-medium leading-relaxed">Suivez les dettes de vos clients et gérez les remboursements avec précision</p>
        </div>
        <div className="bg-white px-8 py-5 rounded-[32px] border border-[#E6E6E6] shadow-xl shadow-black/[0.02] text-right relative overflow-hidden group min-w-[200px]">
          <div className="absolute top-0 right-0 w-16 h-16 bg-red-50 rounded-full -mr-8 -mt-8 blur-xl opacity-50 group-hover:opacity-100 transition-opacity" />
          <p className="text-[10px] uppercase font-black tracking-[0.2em] text-[#8E9299] mb-1 relative z-10">Dette Globale</p>
          <p className="text-3xl font-mono font-bold text-red-500 relative z-10">{formatCurrency(totalDebt, currentOrg?.currency)}</p>
        </div>
      </div>

      <div className="bg-white rounded-[40px] border border-[#E6E6E6] shadow-xl shadow-black/[0.01] overflow-hidden">
        <div className="p-8 border-b border-[#F5F5F0]">
          <div className="relative w-full max-w-xl">
            <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-[#8E9299] w-5 h-5 opacity-50" />
            <input
              type="text"
              placeholder="Rechercher par nom de client..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-14 pr-6 py-4 rounded-2xl bg-[#F5F5F0] border-2 border-transparent outline-none focus:bg-white focus:border-[#5A5A40] focus:ring-4 focus:ring-[#5A5A40]/5 transition-all font-medium text-[#1A1A19]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8 p-8 bg-[#FDFDFB]">
          {filteredCredits.map((credit) => (
            <motion.div
              key={credit.id}
              layout
              className="bg-white p-8 rounded-[32px] border border-[#E6E6E6] relative overflow-hidden group hover:shadow-2xl hover:shadow-black/5 hover:translate-y-[-4px] transition-all"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-[#F5F5F0] rounded-full -mr-12 -mt-12 blur-2xl opacity-40 group-hover:opacity-80 transition-opacity" />
              
              <div className="flex justify-between items-start mb-6 relative z-10">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-[#F5F5F0] rounded-[22px] flex items-center justify-center border border-[#E6E6E6]/50 shadow-sm transition-transform group-hover:scale-105">
                    <User className="text-[#5A5A40] w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-serif font-bold text-lg text-[#1A1A19] leading-tight">{credit.customerName}</h4>
                    <p className="text-[10px] text-[#8E9299] font-black uppercase tracking-widest mt-1.5 opacity-60 flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      {formatDate(credit.updatedAt)}
                    </p>
                  </div>
                </div>
                <div className={cn(
                  "px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-[0.1em] border shadow-sm",
                  credit.status === 'paid' ? "bg-emerald-50 text-emerald-600 border-emerald-100" : 
                  credit.status === 'partial' ? "bg-amber-50 text-amber-600 border-amber-100" : "bg-red-50 text-red-600 border-red-100"
                )}>
                  {credit.status === 'paid' ? 'Soldé' : credit.status === 'partial' ? 'Partiel' : 'En souffrance'}
                </div>
              </div>

              <div className="space-y-3 mb-8 relative z-10 bg-[#F5F5F0]/30 p-5 rounded-2xl border border-[#F5F5F0]">
                <div className="flex justify-between text-[11px] font-bold uppercase tracking-widest">
                  <span className="text-[#8E9299]">Total dû</span>
                  <span className="font-mono text-[#1A1A19]">{formatCurrency(credit.totalAmount)}</span>
                </div>
                <div className="flex justify-between text-[11px] font-bold uppercase tracking-widest">
                  <span className="text-[#8E9299]">Remboursé</span>
                  <span className="font-mono text-emerald-600">{formatCurrency(credit.paidAmount)}</span>
                </div>
                <div className="relative h-2.5 bg-[#E6E6E6] rounded-full overflow-hidden mt-1 shadow-inner">
                  <div 
                    className={cn(
                      "absolute top-0 left-0 h-full transition-all duration-1000 ease-out rounded-full",
                      credit.status === 'paid' ? "bg-emerald-500" : "bg-[#5A5A40]"
                    )}
                    style={{ width: `${(credit.paidAmount / credit.totalAmount) * 100}%` }}
                  />
                </div>
              </div>

              <div className="flex items-end justify-between relative z-10">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] mb-1">Reste à payer</p>
                  <div className="text-xl font-mono font-bold text-red-500">
                    {formatCurrency(credit.totalAmount - credit.paidAmount)}
                  </div>
                </div>
                {credit.status !== 'paid' && (
                  <button
                    onClick={() => handleRepay(credit)}
                    className="flex items-center gap-3 bg-[#1A1A19] text-white px-6 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-black transition-all shadow-lg shadow-black/10 active:scale-95 group"
                  >
                    <HandCoins className="w-4 h-4 transition-transform group-hover:-rotate-12" />
                    Encaisser
                  </button>
                )}
              </div>
            </motion.div>
          ))}
          {filteredCredits.length === 0 && (
            <div className="col-span-full py-32 flex flex-col items-center justify-center text-center">
              <div className="w-24 h-24 bg-emerald-50 rounded-[48px] flex items-center justify-center mb-8 shadow-inner shadow-emerald-100">
                <CheckCircle2 className="w-12 h-12 text-emerald-500 opacity-40" />
              </div>
              <h3 className="text-xl font-serif font-bold text-[#1A1A19]">Situation Saine</h3>
              <p className="text-[10px] text-[#8E9299] font-bold uppercase tracking-[0.2em] mt-2">Aucun crédit client en attente</p>
            </div>
          )}
      </div>
    </div>
  </div>
  );
}
