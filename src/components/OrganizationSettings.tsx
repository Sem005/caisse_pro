import React, { useState, useEffect } from 'react';
import { useOrganization } from '../hooks/useOrganization';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from '../hooks/useAuth';
import { ShoppingBag, ArrowRight, Save, Loader2, Mail, MapPin as MapMarker, Phone } from 'lucide-react';
import { toast } from 'sonner';

import { useTranslation } from 'react-i18next';

import TeamRoleManagement from './TeamRoleManagement';

export default function OrganizationSettings() {
  const { currentOrg, setOrgId, userRole } = useOrganization();
  const { t } = useTranslation();
  const isOwner = userRole === 'owner';
  const [loading, setLoading] = useState(false);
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

  if (!currentOrg) return null;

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
