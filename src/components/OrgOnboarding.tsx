import React, { useState } from 'react';
import { collection, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from '../hooks/useAuth';
import { useOrganization } from '../hooks/useOrganization';
import { Building2, Plus, ArrowRight, ArrowLeft, Loader2, Store, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import { useTranslation } from 'react-i18next';

export default function OrgOnboarding() {
  const { user } = useAuth();
  const { memberships, setOrgId } = useOrganization();
  const { t } = useTranslation();
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [currency, setCurrency] = useState('XOF');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name) return;

    setLoading(true);
    setError(null);
    try {
      const orgId = name.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Math.random().toString(36).substr(2, 5);
      
      const { writeBatch } = await import('firebase/firestore');
      const batch = writeBatch(db);
      
      const orgRef = doc(db, 'organizations', orgId);
      const storeRef = doc(db, 'stores', orgId);
      const userRef = doc(db, 'users', user.uid);

      const orgData = {
        name,
        phone,
        address,
        ownerId: user.uid,
        currency,
        plan: 'free',
        createdAt: serverTimestamp(),
      };

      batch.set(orgRef, orgData);
      batch.set(storeRef, {
        storeId: orgId,
        name,
        address,
        ownerId: user.uid,
        phone,
        currency,
        createdAt: serverTimestamp(),
      });

      // Create owner member
      const memberRef = doc(db, 'organizations', orgId, 'members', user.uid);
      batch.set(memberRef, {
        userId: user.uid,
        role: 'owner',
        orgId,
        storeId: orgId,
        email: user.email?.toLowerCase() || '',
        name: user.displayName || t('team.roles.owner.title'),
        status: 'active',
        createdAt: serverTimestamp(),
      });

      // Update global user document with role: MANAGER, storeId, status: active
      batch.set(userRef, {
        role: 'MANAGER',
        storeId: orgId,
        currentOrgId: orgId,
        status: 'active',
        updatedAt: serverTimestamp(),
      }, { merge: true });

      await batch.commit();
      await setOrgId(orgId);
    } catch (err: any) {
      console.error("Org creation error:", err);
      let message = t('onboarding.errors.generic');
      if (err.message?.includes('permission-denied')) {
        message = t('onboarding.errors.permission_denied');
      }
      setError(message);
      handleFirestoreError(err, OperationType.WRITE, 'organizations');
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = async (orgId: string) => {
    setLoading(true);
    await setOrgId(orgId);
  };

  // Decide what to show
  const showList = memberships.length > 0 && !showCreate;

  return (
    <div className="min-h-screen bg-[#F5F5F0] flex items-center justify-center p-4">
      <motion.div 
        layout
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white rounded-[32px] p-8 shadow-sm border border-[#E6E6E6] relative"
      >
        {memberships.length > 0 && (
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#F5F5F0]">
            <button
              type="button"
              onClick={() => {
                if (showCreate) {
                  setShowCreate(false);
                } else if (memberships[0]?.id) {
                  setOrgId(memberships[0].id);
                }
              }}
              className="flex items-center gap-2 text-[#8E9299] hover:text-[#1A1A19] transition-colors group text-xs font-bold uppercase tracking-wider"
            >
              <div className="w-8 h-8 rounded-full bg-[#F5F5F0] flex items-center justify-center group-hover:bg-[#5A5A40] group-hover:text-white transition-all shadow-sm">
                <ArrowLeft className="w-4 h-4" />
              </div>
              <span>
                {showCreate 
                  ? (t('onboarding.your_shops') || 'Vos boutiques')
                  : (t('onboarding.back_to_app') || 'Retour à l\'application')}
              </span>
            </button>

            {memberships[0]?.id && (
              <button
                type="button"
                onClick={() => setOrgId(memberships[0].id)}
                className="text-[10px] font-black uppercase tracking-widest text-[#8E9299] hover:text-[#5A5A40] transition-colors"
              >
                {t('common.cancel') || 'Annuler'}
              </button>
            )}
          </div>
        )}

        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-16 h-16 bg-[#5A5A40] rounded-full flex items-center justify-center mb-4">
            <Building2 className="text-white w-8 h-8" />
          </div>
          <h1 className="text-2xl font-serif font-medium text-[#1A1A1A]">
            {showList 
              ? t('onboarding.your_shops') 
              : (memberships.length > 0 ? (t('onboarding.create_new_shop') || 'Créer une nouvelle boutique') : t('onboarding.welcome'))}
          </h1>
          <p className="text-[#8E9299] mt-2">
            {showList 
              ? t('onboarding.choose_shop') 
              : t('onboarding.setup_shop')}
          </p>
        </div>

        <AnimatePresence mode="wait">
          {showList ? (
            <motion.div
              key="list"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-4"
            >
              <div className="max-h-[300px] overflow-y-auto space-y-3 pr-2 custom-scrollbar">
                {memberships.map((org) => (
                  <button
                    key={org.id}
                    onClick={() => handleSelect(org.id)}
                    disabled={loading}
                    className="w-full flex items-center justify-between p-4 rounded-2xl border border-[#E6E6E6] hover:border-[#5A5A40] hover:bg-[#F5F5F0]/50 transition-all group"
                  >
                    <div className="flex items-center gap-4 text-left">
                      <div className="w-10 h-10 bg-[#F5F5F0] rounded-xl flex items-center justify-center">
                        <Store className="w-5 h-5 text-[#5A5A40]" />
                      </div>
                      <div>
                        <p className="font-bold text-[#1A1A1A]">{org.name}</p>
                        <p className="text-[10px] text-[#8E9299] font-bold uppercase tracking-widest">{org.currency}</p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-[#8E9299] group-hover:translate-x-1 transition-transform" />
                  </button>
                ))}
              </div>

              <div className="pt-4 border-t border-[#E6E6E6]">
                <button
                  onClick={() => setShowCreate(true)}
                  className="w-full py-4 rounded-xl border-2 border-dashed border-[#E6E6E6] text-[#8E9299] font-bold uppercase tracking-widest text-[10px] flex items-center justify-center gap-2 hover:border-[#5A5A40] hover:text-[#5A5A40] hover:bg-[#F5F5F0]/30 transition-all"
                >
                  <Plus className="w-4 h-4" /> {t('onboarding.create_new_shop')}
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.form
              key="form"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              onSubmit={handleCreate}
              className="space-y-6"
            >
              {error && (
                <div className="p-4 bg-red-50 text-red-600 text-xs font-bold uppercase tracking-widest rounded-xl border border-red-100">
                  {error}
                </div>
              )}
              {memberships.length > 0 && (
                <button 
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="mb-2 flex items-center gap-2 group"
                >
                  <div className="w-8 h-8 rounded-full bg-[#F5F5F0] flex items-center justify-center text-[#8E9299] group-hover:bg-[#5A5A40] group-hover:text-white transition-all shadow-sm">
                    <ArrowLeft className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] group-hover:text-[#1A1A19] transition-colors">{t('onboarding.your_shops')}</span>
                </button>
              )}
              <div>
                <label className="block text-xs uppercase tracking-wider font-semibold text-[#8E9299] mb-2">
                  {t('onboarding.form.shop_name')}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-[#E6E6E6] focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40] outline-none transition-all"
                  placeholder={t('onboarding.form.shop_name_placeholder')}
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider font-semibold text-[#8E9299] mb-2">
                  {t('onboarding.form.phone')}
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-[#E6E6E6] focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40] outline-none transition-all"
                  placeholder={t('onboarding.form.phone_placeholder')}
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider font-semibold text-[#8E9299] mb-2">
                  {t('onboarding.form.address')}
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-[#E6E6E6] focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40] outline-none transition-all"
                  placeholder={t('onboarding.form.address_placeholder')}
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider font-semibold text-[#8E9299] mb-2">
                  {t('settings.form.currency')}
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
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <>{t('onboarding.create_button')} <ArrowRight className="w-5 h-5" /></>}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
