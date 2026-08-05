import React, { useState, useEffect } from 'react';
import { useOrganization } from '../hooks/useOrganization';
import { doc, updateDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from '../hooks/useAuth';
import { isManagerOrOwner, isCashier } from '../lib/permissions';
import { ShoppingBag, ArrowRight, Save, Loader2, Mail, MapPin as MapMarker, Phone, User, Key, Shield, CheckCircle2, Lock, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

import { useTranslation } from 'react-i18next';

import TeamRoleManagement from './TeamRoleManagement';

export default function OrganizationSettings() {
  const { currentOrg, setOrgId, userRole } = useOrganization();
  const { user, profile, resetPassword } = useAuth();
  const { t } = useTranslation();
  const isOwner = userRole === 'owner';
  const isManager = isManagerOrOwner(userRole);
  const userIsCashier = isCashier(userRole) || !isManager;

  const [loading, setLoading] = useState(false);
  const [pinCode, setPinCode] = useState(profile?.pinCode || '');
  const [savingPin, setSavingPin] = useState(false);
  const [resetSending, setResetSending] = useState(false);

  const [form, setForm] = useState({
    name: currentOrg?.name || '',
    email: currentOrg?.email || '',
    address: currentOrg?.address || '',
    phone: currentOrg?.phone || '',
    whatsapp: currentOrg?.whatsapp || ''
  });

  useEffect(() => {
    if (currentOrg) {
      setForm({
        name: currentOrg.name || '',
        email: currentOrg.email || '',
        address: currentOrg.address || '',
        phone: currentOrg.phone || '',
        whatsapp: currentOrg.whatsapp || ''
      });
    }
  }, [currentOrg?.id, currentOrg?.updatedAt]);

  useEffect(() => {
    if (profile?.pinCode !== undefined) {
      setPinCode(profile.pinCode || '');
    }
  }, [profile?.pinCode]);

  const hasChanges = 
    form.name !== (currentOrg?.name || '') ||
    form.email !== (currentOrg?.email || '') ||
    form.address !== (currentOrg?.address || '') ||
    form.phone !== (currentOrg?.phone || '') ||
    form.whatsapp !== (currentOrg?.whatsapp || '');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrg || !isOwner) return;

    setLoading(true);
    try {
      const orgRef = doc(db, 'organizations', currentOrg.id);
      await updateDoc(orgRef, {
        ...form,
        updatedAt: serverTimestamp()
      });
      toast.success(t('settings.toast_success'));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'organizations');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanPin = pinCode.trim();

    if (cleanPin && (!/^\d{4}$/.test(cleanPin))) {
      toast.error("Le code PIN doit comporter exactement 4 chiffres.");
      return;
    }

    setSavingPin(true);
    try {
      // Update in global users document
      const userRef = doc(db, 'users', user.uid);
      await setDoc(userRef, {
        pinCode: cleanPin || null,
        updatedAt: serverTimestamp()
      }, { merge: true });

      // Update in store members subcollection if currentOrg exists
      if (currentOrg?.id) {
        const memberRef = doc(db, 'organizations', currentOrg.id, 'members', user.uid);
        await setDoc(memberRef, {
          pinCode: cleanPin || null,
          updatedAt: serverTimestamp()
        }, { merge: true }).catch(() => {});
      }

      toast.success("Votre code PIN caisse a été mis à jour !");
    } catch (err: any) {
      toast.error("Erreur lors de la mise à jour du code PIN.");
    } finally {
      setSavingPin(false);
    }
  };

  const handleResetPasswordEmail = async () => {
    if (!user?.email) return;
    setResetSending(true);
    try {
      await resetPassword(user.email);
      toast.success(`Un e-mail de réinitialisation a été envoyé à ${user.email} !`);
    } catch (err: any) {
      toast.error(err.message || "Erreur lors de l'envoi de l'e-mail.");
    } finally {
      setResetSending(false);
    }
  };

  if (!currentOrg && isManager) return null;

  // CASHIER PERSONAL SETTINGS VIEW (NO STORE MANAGEMENT, NO CODE GENERATION, NO TEAM LIST)
  if (userIsCashier) {
    const cashierName = profile?.displayName || profile?.name || user?.displayName || user?.email || 'Caissier';
    const cashierEmail = user?.email || profile?.email || '';

    return (
      <div className="space-y-8">
        {/* Cashier Profile Header */}
        <div className="bg-white p-8 sm:p-10 rounded-[40px] border border-[#E6E6E6] shadow-xl shadow-black/[0.02] space-y-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full -mr-12 -mt-12 blur-3xl opacity-50" />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#F5F5F0] relative z-10">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/20 shrink-0">
                <User className="w-7 h-7" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-xl font-serif font-bold text-[#1A1A19]">{cashierName}</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black uppercase tracking-wider">
                    Caissier / Vendeur
                  </span>
                </div>
                <p className="text-xs text-[#8E9299]">{cashierEmail}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 bg-[#F5F5F0] px-4 py-2.5 rounded-2xl border border-[#E6E6E6]">
              <ShoppingBag className="w-4 h-4 text-[#5A5A40]" />
              <div>
                <p className="text-[9px] font-bold uppercase tracking-widest text-[#8E9299]">Boutique Rattachée</p>
                <p className="text-xs font-bold text-[#1A1A19]">{currentOrg?.name || profile?.storeName || 'Ma Boutique'}</p>
              </div>
            </div>
          </div>

          {/* Personal Info Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 relative z-10">
            <div className="p-4 rounded-2xl bg-[#F8F8F6] border border-[#E6E6E6]">
              <span className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1">Statut du compte</span>
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Compte Actif</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#F8F8F6] border border-[#E6E6E6]">
              <span className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1">Vérification E-mail</span>
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>E-mail Vérifié</span>
              </div>
            </div>
          </div>
        </div>

        {/* PIN CODE MANAGEMENT SECTION */}
        <div className="bg-white p-8 sm:p-10 rounded-[40px] border border-[#E6E6E6] shadow-xl shadow-black/[0.02] space-y-6">
          <div className="flex items-center gap-4 pb-4 border-b border-[#F5F5F0]">
            <div className="w-12 h-12 rounded-2xl bg-[#5A5A40] text-white flex items-center justify-center shadow-md">
              <Key className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-lg font-serif font-bold text-[#1A1A19]">Code PIN Caisse (4 chiffres)</h4>
              <p className="text-xs text-[#8E9299]">Permet de déverrouiller rapidement l'écran de caisse.</p>
            </div>
          </div>

          <form onSubmit={handleSavePin} className="space-y-4 max-w-md">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] mb-2">
                Mon Code PIN Tactile
              </label>
              <input
                type="password"
                maxLength={4}
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
                placeholder="Ex: 1234"
                className="w-full px-5 py-3.5 rounded-2xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40]/20 focus:bg-white text-[#1A1A19] font-mono font-bold text-lg tracking-widest transition-all outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingPin}
              className="flex items-center justify-center gap-2 bg-[#5A5A40] hover:bg-[#4A4A30] text-white px-6 py-3.5 rounded-2xl text-xs font-bold uppercase tracking-wider transition-all shadow-md disabled:opacity-50"
            >
              {savingPin ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Enregistrer mon Code PIN</span>
            </button>
          </form>
        </div>

        {/* SECURITY & PASSWORD RESET */}
        <div className="bg-white p-8 sm:p-10 rounded-[40px] border border-[#E6E6E6] shadow-xl shadow-black/[0.02] space-y-6">
          <div className="flex items-center gap-4 pb-4 border-b border-[#F5F5F0]">
            <div className="w-12 h-12 rounded-2xl bg-stone-800 text-white flex items-center justify-center shadow-md">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-lg font-serif font-bold text-[#1A1A19]">Sécurité & Accès</h4>
              <p className="text-xs text-[#8E9299]">Réinitialiser votre mot de passe de connexion par e-mail.</p>
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={handleResetPasswordEmail}
              disabled={resetSending}
              className="flex items-center gap-2 bg-stone-100 hover:bg-stone-200 text-stone-800 px-6 py-3.5 rounded-2xl text-xs font-bold uppercase tracking-wider transition-all border border-stone-200"
            >
              {resetSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              <span>Changer mon mot de passe par e-mail</span>
            </button>
          </div>
        </div>

        {/* RESTRICTION NOTICE FOOTER */}
        <div className="p-6 bg-stone-50 rounded-3xl border border-stone-200 flex items-start gap-3">
          <Shield className="w-5 h-5 text-stone-500 shrink-0 mt-0.5" />
          <p className="text-xs text-stone-600 leading-relaxed">
            <strong>Remarque :</strong> Votre compte possède les droits de <strong>Caissier</strong>. Les paramètres de configuration globale de la boutique (nom, adresse, WhatsApp, monnaie) et la gestion des membres de l'équipe sont administrés exclusivement par votre Gérant.
          </p>
        </div>
      </div>
    );
  }

  // MANAGER / OWNER FULL STORE SETTINGS VIEW
  return (
    <div className="bg-white p-10 rounded-[40px] border border-[#E6E6E6] shadow-xl shadow-black/[0.02] space-y-8 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-24 h-24 bg-[#F5F5F0] rounded-full -mr-12 -mt-12 blur-2xl opacity-50" />
      
      <div className="flex items-center justify-between relative z-10 mb-2">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#5A5A40] flex items-center justify-center text-white shadow-lg shadow-[#5A5A40]/20">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-serif font-bold text-[#1A1A19]">{t('common.my_shop')}</h3>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">{t('settings.public_profile')}</p>
          </div>
        </div>
        <button
          onClick={handleSave}
          disabled={loading || !hasChanges || !isOwner}
          className="flex items-center gap-2 bg-[#5A5A40] text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-lg shadow-[#5A5A40]/20 disabled:opacity-30 disabled:hover:scale-100"
        >
          {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
          {t('common.save')}
        </button>
      </div>

      <div className="space-y-6 relative z-10">
        <div className="space-y-2">
          <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">{t('settings.form.business_id')}</label>
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              readOnly={!isOwner}
              className="flex-1 px-6 py-4 rounded-2xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40]/10 focus:bg-white text-[#1A1A19] font-bold text-sm transition-all outline-none"
              placeholder={t('settings.org_name')}
            />
            <button 
              onClick={() => setOrgId('')}
              title={t('settings.switch_org') || 'Switch Organization'}
              className="p-4 bg-white border border-[#E6E6E6] text-[#5A5A40] rounded-2xl hover:bg-[#F5F5F0] transition-all shadow-sm group"
            >
              <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">{t('settings.form.currency')}</label>
            <div className="px-6 py-4 rounded-2xl bg-[#F5F5F0] border-2 border-transparent text-[#1A1A19] font-bold text-sm flex items-center justify-between">
              <span>{currentOrg.currency}</span>
              <span className="text-[10px] bg-white px-2 py-0.5 rounded uppercase tracking-tighter opacity-60">ISO Default</span>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">{t('settings.form.email')}</label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                readOnly={!isOwner}
                placeholder="boutique@contact.com"
                className="w-full pl-12 pr-6 py-4 rounded-2xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40]/10 focus:bg-white text-[#1A1A19] font-bold text-sm transition-all outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">{t('settings.form.phone')}</label>
            <div className="relative">
              <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                readOnly={!isOwner}
                placeholder={t('onboarding.form.phone_placeholder')}
                className="w-full pl-12 pr-6 py-4 rounded-2xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40]/10 focus:bg-white text-[#1A1A19] font-bold text-sm transition-all outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">{t('settings.form.whatsapp')}</label>
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-500 font-bold flex items-center justify-center">W</div>
              <input
                type="tel"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                readOnly={!isOwner}
                placeholder={t('onboarding.form.phone_placeholder')}
                className="w-full pl-12 pr-6 py-4 rounded-2xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40]/10 focus:bg-white text-[#1A1A19] font-bold text-sm transition-all outline-none"
              />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">{t('settings.form.address')}</label>
          <div className="relative">
            <MapMarker className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              readOnly={!isOwner}
              placeholder={t('settings.form.address_placeholder')}
              className="w-full pl-12 pr-6 py-4 rounded-2xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40]/10 focus:bg-white text-[#1A1A19] font-bold text-sm transition-all outline-none"
            />
          </div>
        </div>

        <div className="pt-8 flex justify-end">
          <button
            onClick={handleSave}
            disabled={loading || !hasChanges || !isOwner}
            className="flex items-center gap-3 bg-[#5A5A40] text-white px-8 py-4 rounded-2xl text-[12px] font-black uppercase tracking-widest hover:translate-y-[-2px] active:translate-y-[0px] transition-all shadow-xl shadow-[#5A5A40]/30 disabled:opacity-30 disabled:hover:translate-y-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {t('common.save')}
          </button>
        </div>

        <div className="pt-6 border-t border-[#F5F5F0]">
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-[#F5F5F0]/50 border border-dashed border-[#E6E6E6]">
            <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
            <p className="text-[11px] text-[#8E9299] leading-relaxed">
              {t('settings.footer_hint')}
            </p>
          </div>
        </div>
      </div>

      {/* Team Roles & Permissions Section */}
      <TeamRoleManagement />
    </div>
  );
}

