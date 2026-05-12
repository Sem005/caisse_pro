import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { formatCurrency, formatDate, cn } from '../lib/utils';
import { Search, User, CheckCircle2, Clock, AlertCircle, TrendingUp, HandCoins, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import DeleteConfirmationModal from '../components/DeleteConfirmationModal';

export default function Credits() {
  const { currentOrg } = useOrganization();
  const [credits, setCredits] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [creditToDelete, setCreditToDelete] = useState<string | null>(null);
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
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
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

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#F5F5F0]">
                <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] w-16">#</th>
                <th className="px-6 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">Client</th>
                <th className="px-6 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">Status</th>
                <th className="px-6 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">Total</th>
                <th className="px-6 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">Restant</th>
                <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5F5F0]">
              {filteredCredits.map((credit, index) => (
                <motion.tr
                  key={credit.id}
                  layout
                  className="group hover:bg-[#FDFDFB] transition-all"
                >
                  <td className="px-8 py-5">
                    <span className="text-[10px] font-mono font-bold text-[#8E9299]">
                      {index + 1}
                    </span>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-[#F5F5F0] rounded-xl flex items-center justify-center font-serif text-sm font-bold text-[#5A5A40]">
                        {credit.customerName[0]}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-[#1A1A19]">{credit.customerName}</span>
                        <span className="text-[9px] text-[#8E9299] font-mono">{formatDate(credit.updatedAt)}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <div className={cn(
                      "inline-flex items-center px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-[0.1em]",
                      credit.status === 'paid' ? "bg-emerald-50 text-emerald-600" : 
                      credit.status === 'partial' ? "bg-amber-50 text-amber-600" : "bg-red-50 text-red-600"
                    )}>
                      {credit.status === 'paid' ? 'Soldé' : credit.status === 'partial' ? 'Partiel' : 'En souffrance'}
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <span className="text-sm font-mono font-bold text-[#1A1A19]">
                      {formatCurrency(credit.totalAmount, currentOrg?.currency)}
                    </span>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex flex-col">
                      <span className={cn(
                        "text-sm font-mono font-bold",
                        credit.status === 'paid' ? "text-emerald-600" : "text-red-500"
                      )}>
                        {formatCurrency(credit.totalAmount - credit.paidAmount, currentOrg?.currency)}
                      </span>
                      <div className="w-24 h-1 bg-[#F5F5F0] rounded-full mt-1.5 overflow-hidden">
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
                  <td className="px-8 py-5 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {credit.status !== 'paid' && (
                        <button
                          onClick={() => handleRepay(credit)}
                          className="bg-[#1A1A19] text-white px-5 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-[0.2em] hover:bg-black transition-all flex items-center gap-2"
                        >
                          <HandCoins className="w-3.5 h-3.5" />
                          Payer
                        </button>
                      )}
                      <button 
                        onClick={() => setCreditToDelete(credit.id)}
                        className="p-2.5 text-[#8E9299] hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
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
            <h3 className="text-base font-serif font-bold text-[#1A1A19]">Situation Saine</h3>
            <p className="text-[10px] text-[#8E9299] font-bold uppercase tracking-[0.2em] mt-1">Aucun crédit client en attente</p>
          </div>
        )}
      </div>

      <DeleteConfirmationModal
        isOpen={!!creditToDelete}
        onClose={() => setCreditToDelete(null)}
        onConfirm={handleDelete}
        loading={loading}
        title="Supprimer le crédit"
        message="Êtes-vous sûr de vouloir supprimer cet enregistrement de crédit ? Cette action est définitive."
      />
    </div>
  );
}
