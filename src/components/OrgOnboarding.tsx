import React, { useState } from 'react';
import { collection, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from '../hooks/useAuth';
import { Building2, Plus, ArrowRight, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';

export default function OrgOnboarding() {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('XOF');
  const [loading, setLoading] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name) return;

    setLoading(true);
    try {
      const orgId = name.toLowerCase().replace(/\s+/g, '-') + '-' + Math.random().toString(36).substr(2, 5);
      const orgRef = doc(db, 'organizations', orgId);
      
      const orgData = {
        name,
        ownerId: user.uid,
        currency,
        plan: 'free',
        createdAt: serverTimestamp(),
      };

      await setDoc(orgRef, orgData);

      // Create owner member
      const memberRef = doc(db, 'organizations', orgId, 'members', user.uid);
      await setDoc(memberRef, {
        userId: user.uid,
        role: 'owner',
        orgId,
        email: user.email,
        name: user.displayName || 'Propriétaire',
        createdAt: serverTimestamp(),
      });

      // Update user currentOrgId
      const userRef = doc(db, 'users', user.uid);
      await setDoc(userRef, { currentOrgId: orgId }, { merge: true });

      window.location.reload(); // Refresh to update context
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'organizations');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F0] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white rounded-[32px] p-8 shadow-sm border border-[#E6E6E6]"
      >
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-16 h-16 bg-[#5A5A40] rounded-full flex items-center justify-center mb-4">
            <Building2 className="text-white w-8 h-8" />
          </div>
          <h1 className="text-2xl font-serif font-medium text-[#1A1A1A]">Bienvenue sur Caisse Pro</h1>
          <p className="text-[#8E9299] mt-2">Commençons par configurer votre boutique.</p>
        </div>

        <form onSubmit={handleCreate} className="space-y-6">
          <div>
            <label className="block text-xs uppercase tracking-wider font-semibold text-[#8E9299] mb-2">
              Nom de la boutique
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-[#E6E6E6] focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40] outline-none transition-all"
              placeholder="Ex: Épicerie du Quartier"
            />
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider font-semibold text-[#8E9299] mb-2">
              Devise
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-[#E6E6E6] focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40] outline-none transition-all bg-white"
            >
              <option value="XOF">FCFA (XOF)</option>
              <option value="EUR">Euro (EUR)</option>
              <option value="USD">Dollar (USD)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#5A5A40] hover:bg-[#4A4A30] text-white font-medium py-4 rounded-full flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Créer ma boutique <ArrowRight className="w-5 h-5" /></>}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
