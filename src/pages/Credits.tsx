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

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-serif font-medium">Gestion des Crédits</h2>
          <p className="text-[#8E9299]">Suivez les dettes de vos clients et les remboursements</p>
        </div>
        <div className="bg-white px-6 py-4 rounded-[24px] border border-[#E6E6E6] text-right">
          <p className="text-[10px] uppercase font-bold tracking-widest text-[#8E9299] mb-1">Dette Totale</p>
          <p className="text-2xl font-mono font-bold text-red-500">{formatCurrency(totalDebt, currentOrg?.currency)}</p>
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-[#E6E6E6] shadow-sm overflow-hidden">
        <div className="p-6 border-b border-[#E6E6E6]">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8E9299] w-4 h-4" />
            <input
              type="text"
              placeholder="Rechercher un client..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F5F5F0] border-none outline-none focus:ring-1 focus:ring-[#5A5A40] transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-6">
          {filteredCredits.map((credit) => (
            <motion.div
              key={credit.id}
              layout
              className="bg-[#F5F5F0]/50 p-6 rounded-[24px] border border-[#E6E6E6] relative overflow-hidden group"
            >
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center border border-[#E6E6E6]">
                    <User className="text-[#5A5A40] w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-[#1A1A1A]">{credit.customerName}</h4>
                    <p className="text-[10px] text-[#8E9299] font-mono">{formatDate(credit.updatedAt)}</p>
                  </div>
                </div>
                <div className={cn(
                  "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                  credit.status === 'paid' ? "bg-emerald-100 text-emerald-700" : 
                  credit.status === 'partial' ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                )}>
                  {credit.status === 'paid' ? 'Payé' : credit.status === 'partial' ? 'Partiel' : 'En attente'}
                </div>
              </div>

              <div className="space-y-2 mb-6">
                <div className="flex justify-between text-xs">
                  <span className="text-[#8E9299]">Total dû</span>
                  <span className="font-mono font-bold">{formatCurrency(credit.totalAmount)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#8E9299]">Déjà payé</span>
                  <span className="font-mono font-bold text-emerald-600">{formatCurrency(credit.paidAmount)}</span>
                </div>
                <div className="h-2 bg-white rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-[#5A5A40]" 
                    style={{ width: `${(credit.paidAmount / credit.totalAmount) * 100}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="text-sm font-mono font-bold text-red-500">
                  Reste: {formatCurrency(credit.totalAmount - credit.paidAmount)}
                </div>
                {credit.status !== 'paid' && (
                  <button
                    onClick={() => handleRepay(credit)}
                    className="flex items-center gap-2 bg-[#5A5A40] text-white px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-[#4A4A30] transition-all shadow-sm"
                  >
                    <HandCoins className="w-4 h-4" /> Encaisser
                  </button>
                )}
              </div>
            </motion.div>
          ))}
          {filteredCredits.length === 0 && (
            <div className="col-span-full py-20 flex flex-col items-center justify-center text-[#8E9299]">
              <CheckCircle2 className="w-16 h-16 mb-4 opacity-10" />
              <p className="italic">Aucun crédit en cours</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
