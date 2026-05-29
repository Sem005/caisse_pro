import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { collection, query, where, getDocs, doc, setDoc, deleteDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { Users, UserPlus, Shield, Trash2, Loader2, Mail, X, ChevronRight, Check } from 'lucide-react';
import { cn } from '../lib/utils';
import { handleFirestoreError, OperationType } from '../lib/firebase';
import DeleteConfirmationModal from './DeleteConfirmationModal';
import { motion, AnimatePresence } from 'motion/react';

import { useTranslation } from 'react-i18next';

export default function TeamManagement() {
  const { currentOrg } = useOrganization();
  const { t } = useTranslation();
  const [members, setMembers] = useState<any[]>([]);

  const ROLES = [
    { id: 'cashier', label: t('team.roles.cashier.title'), desc: t('team.roles.cashier.desc') },
    { id: 'inventory_manager', label: t('team.roles.inventory_manager.title'), desc: t('team.roles.inventory_manager.desc') },
    { id: 'analyst', label: t('team.roles.analyst.title'), desc: t('team.roles.analyst.desc') },
    { id: 'owner', label: t('team.roles.owner.title'), desc: t('team.roles.owner.desc') }
  ];

  const PERMISSIONS = [
    { id: 'canEditProducts', label: t('team.permissions.edit_products.title'), desc: t('team.permissions.edit_products.desc') },
    { id: 'canEditPrices', label: t('team.permissions.edit_prices.title'), desc: t('team.permissions.edit_prices.desc') },
    { id: 'canDeleteProducts', label: t('team.permissions.delete_products.title'), desc: t('team.permissions.delete_products.desc') },
    { id: 'canManageCategories', label: t('team.permissions.manage_categories.title'), desc: t('team.permissions.manage_categories.desc') },
    { id: 'canViewReports', label: t('team.permissions.view_reports.title'), desc: t('team.permissions.view_reports.desc') }
  ];

  const [roleConfigs, setRoleConfigs] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteData, setInviteData] = useState({ email: '', role: 'cashier', name: '' });
  const [submitting, setSubmitting] = useState(false);
  const [activeView, setActiveView] = useState<'members' | 'permissions'>('members');
  const [memberToDelete, setMemberToDelete] = useState<string | null>(null);

  const [showInviteSuccess, setShowInviteSuccess] = useState(false);
  const [lastInvitedEmail, setLastInvitedEmail] = useState('');
  const [lastInviteCode, setLastInviteCode] = useState('');
  const [lastInvitedRole, setLastInvitedRole] = useState('cashier');
  const [lastInvitedName, setLastInvitedName] = useState('');
  const [copied, setCopied] = useState(false);
  const [directMailStatus, setDirectMailStatus] = useState<'idle' | 'sending' | 'success' | 'failed_not_configured' | 'failed_error'>('idle');

  useEffect(() => {
    if (!currentOrg) return;

    const unsubMembers = onSnapshot(collection(db, 'organizations', currentOrg.id, 'members'), (snapshot) => {
      setMembers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'members');
    });

    const unsubConfigs = onSnapshot(collection(db, 'organizations', currentOrg.id, 'role_configs'), (snapshot) => {
      const configs: Record<string, any> = {};
      snapshot.docs.forEach(doc => {
        configs[doc.id] = doc.data();
      });
      setRoleConfigs(configs);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'role_configs');
    });

    return () => {
      unsubMembers();
      unsubConfigs();
    };
  }, [currentOrg]);

  const togglePermission = async (roleId: string, permId: string) => {
    if (!currentOrg) return;
    const current = roleConfigs[roleId] || {
      canEditProducts: roleId === 'inventory_manager' || roleId === 'owner',
      canEditPrices: roleId === 'inventory_manager' || roleId === 'owner',
      canDeleteProducts: roleId === 'inventory_manager' || roleId === 'owner',
      canManageCategories: roleId === 'inventory_manager' || roleId === 'owner',
      canViewReports: roleId === 'analyst' || roleId === 'owner'
    };

    try {
      await setDoc(doc(db, 'organizations', currentOrg.id, 'role_configs', roleId), {
        ...current,
        [permId]: !current[permId]
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'role_configs');
    }
  };

  const generateInviteCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Exclude ambiguous characters
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrg || !inviteData.email) return;

    setSubmitting(true);
    try {
      const usersQ = query(collection(db, 'users'), where('email', '==', inviteData.email.toLowerCase()));
      const userSnap = await getDocs(usersQ);
      
      const email = inviteData.email.toLowerCase();
      const code = generateInviteCode();

      if (userSnap.empty) {
        // Create a pending invitation
        try {
          await setDoc(doc(db, 'invitations', email), {
            email,
            code,
            name: inviteData.name || t('team.form.default_member_name'),
            role: inviteData.role,
            orgId: currentOrg.id,
            orgName: currentOrg.name,
            invitedBy: auth.currentUser?.uid,
            createdAt: serverTimestamp()
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'invitations');
        }
      } else {
        const targetUser = userSnap.docs[0];
        const targetUserId = targetUser.id;

        if (members.some(m => m.id === targetUserId)) {
          alert(t('team.alerts.already_member'));
          setSubmitting(false);
          return;
        }

        try {
          await setDoc(doc(db, 'organizations', currentOrg.id, 'members', targetUserId), {
            userId: targetUserId,
            email,
            name: inviteData.name || targetUser.data().name || t('team.form.default_member_name'),
            role: inviteData.role,
            orgId: currentOrg.id,
            createdAt: serverTimestamp()
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'members_direct');
        }
      }

      const memberRole = inviteData.role;
      const memberName = inviteData.name || t('team.form.default_member_name');

      setLastInvitedEmail(email);
      setLastInviteCode(code);
      setLastInvitedRole(memberRole);
      setLastInvitedName(memberName);
      setShowInvite(false);
      setShowInviteSuccess(true);
      setInviteData({ email: '', role: 'cashier', name: '' });

      // Trigger background direct SMTP dispatch
      setDirectMailStatus('sending');
      fetch('/api/send-invite', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          code,
          orgName: currentOrg.name,
          name: memberName,
          roleName: ROLES.find(r => r.id === memberRole)?.label || memberRole,
          inviteLink: `https://caissepro-6c7e1.web.app/?invite=${code}`,
        }),
      })
        .then(async (res) => {
          const contentType = res.headers.get('content-type') || '';
          if (res.ok && contentType.includes('application/json')) {
            const data = await res.json().catch(() => ({}));
            if (data.success) {
              setDirectMailStatus('success');
            } else if (data.error === 'SMTP_NOT_CONFIGURED') {
              setDirectMailStatus('failed_not_configured');
            } else {
              setDirectMailStatus('failed_error');
            }
          } else {
            // It returned HTML (unconfigured hosting route), 404, or an error
            let isSmtpNotConfigured = false;
            try {
              if (contentType.includes('application/json')) {
                const data = await res.json();
                isSmtpNotConfigured = data.error === 'SMTP_NOT_CONFIGURED';
              }
            } catch (e) {}

            if (isSmtpNotConfigured) {
              setDirectMailStatus('failed_not_configured');
            } else {
              // If it's HTML or 404, the API route is not accessible/deployed
              console.warn('[TeamManagement] Response is not JSON. Likely backend api is not mapped or deployed on hosting domain.');
              setDirectMailStatus('failed_error');
            }
          }
        })
        .catch((error) => {
          console.error('[TeamManagement] Direct send error:', error);
          setDirectMailStatus('failed_error');
        });
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'users_lookup');
    } finally {
      setSubmitting(false);
    }
  };

  const getFrenchRoleLabel = (role: string) => {
    switch (role) {
      case 'cashier': return 'Caissier';
      case 'inventory_manager': return 'Gestionnaire de stock';
      case 'analyst': return 'Analyste';
      case 'owner': return 'Propriétaire';
      default: return role;
    }
  };

  const getInviteLink = (code?: string) => {
    const baseUrl = 'https://caissepro-6c7e1.web.app';
    const activeCode = code || lastInviteCode;
    return activeCode ? `${baseUrl}?invite=${activeCode}` : baseUrl;
  };

  const shareByEmail = () => {
    const roleLabel = getFrenchRoleLabel(lastInvitedRole);
    const subject = encodeURIComponent(`Invitation à rejoindre l'équipe de ${currentOrg?.name} sur Caisse Pro`);
    const bodyText = `Bonjour ${lastInvitedName || 'Collaborateur'},\n\nJe vous invite chaleureusement à rejoindre notre boutique "${currentOrg?.name}" sur Caisse Pro sous le rôle de : ${roleLabel}.\n\nVotre code d'invitation est : ${lastInviteCode}\n\n👉 Cliquez sur ce lien pour vous inscrire/vous connecter (votre code d'invitation sera pré-rempli automatiquement) :\n\n${getInviteLink(lastInviteCode)}\n\nÀ très vite !`;
    const body = encodeURIComponent(bodyText);
    window.location.href = `mailto:${lastInvitedEmail}?subject=${subject}&body=${body}`;
  };

  const shareByWhatsApp = () => {
    const roleLabel = getFrenchRoleLabel(lastInvitedRole);
    const textMsg = `Bonjour ${lastInvitedName || 'Collaborateur'},\n\nJe vous invite à rejoindre notre boutique *${currentOrg?.name}* sur *Caisse Pro* en tant que *${roleLabel}*.\n\n🔑 Votre code d'invitation : *${lastInviteCode}*\n\n👉 Cliquez ici pour vous inscrire (le code d'invitation est pré-rempli) :\n${getInviteLink(lastInviteCode)}`;
    const text = encodeURIComponent(textMsg);
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(getInviteLink(lastInviteCode));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const updateRole = async (memberId: string, newRole: string) => {
    if (!currentOrg) return;
    try {
      await setDoc(doc(db, 'organizations', currentOrg.id, 'members', memberId), {
        role: newRole
      }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'members');
    }
  };

  const removeMember = async () => {
    if (!currentOrg || !memberToDelete) return;
    setSubmitting(true);
    try {
      await deleteDoc(doc(db, 'organizations', currentOrg.id, 'members', memberToDelete));
      setMemberToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'members');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-[#5A5A40] mb-4" />
      <p className="text-xs text-[#8E9299] uppercase tracking-widest font-bold">{t('team.loading')}</p>
    </div>
  );

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-4 sm:gap-6">
        <div className="flex items-center gap-1 bg-[#F5F5F0] p-1 sm:p-1.5 rounded-2xl border border-[#E6E6E6] w-full lg:w-auto overflow-hidden">
          <button 
            onClick={() => setActiveView('members')}
            className={cn(
              "flex-1 lg:flex-none px-3 sm:px-6 py-2.5 sm:py-3 rounded-xl text-[9px] sm:text-[10px] font-black uppercase tracking-[0.1em] sm:tracking-[0.2em] transition-all whitespace-nowrap",
              activeView === 'members' 
                ? "bg-white text-[#1A1A19] shadow-md shadow-black/5" 
                : "text-[#8E9299] hover:text-[#5A5A40]"
            )}
          >
            <span>{activeView === 'members' ? t('team.table.member') : t('team.table.member')}</span>
          </button>
          <button 
            onClick={() => setActiveView('permissions')}
            className={cn(
              "flex-1 lg:flex-none px-3 sm:px-6 py-2.5 sm:py-3 rounded-xl text-[9px] sm:text-[10px] font-black uppercase tracking-[0.1em] sm:tracking-[0.2em] transition-all whitespace-nowrap",
              activeView === 'permissions' 
                ? "bg-white text-[#1A1A19] shadow-md shadow-black/5" 
                : "text-[#8E9299] hover:text-[#5A5A40]"
            )}
          >
            <span>{t('team.permissions_title').split(' ')[0]}</span>
          </button>
        </div>
        
        {activeView === 'members' && (
          <button 
            onClick={() => {
              console.log("Opening invite modal...");
              setShowInvite(true);
            }}
            className="flex items-center justify-center gap-2 sm:gap-3 px-6 sm:px-8 py-3.5 sm:py-4 bg-[#1A1A19] text-white rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-[0.15em] sm:tracking-[0.2em] hover:bg-black transition-all shadow-xl shadow-black/10 active:scale-95 group"
          >
            <UserPlus className="w-3.5 h-3.5 sm:w-4 h-4 transition-transform group-hover:scale-110" /> 
            <span>{t('team.invite_member')}</span>
          </button>
        )}
      </div>

      <div className="bg-white rounded-[32px] sm:rounded-[40px] border border-[#E6E6E6] overflow-hidden shadow-2xl shadow-black/5">
        {activeView === 'members' ? (
        <div className="overflow-hidden">
          {/* Desktop Table View */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F5F5F0] bg-[#FDFDFB]">
                  <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] w-16">#</th>
                  <th className="px-6 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">{t('team.table.member')}</th>
                  <th className="px-6 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299]">{t('team.table.role')}</th>
                  <th className="px-8 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F5F0]">
                {members.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-24 text-center">
                      <div className="w-20 h-20 bg-[#F5F5F0] rounded-[40px] flex items-center justify-center mx-auto mb-6">
                        <Users className="w-10 h-10 text-[#5A5A40] opacity-20" />
                      </div>
                      <p className="text-base font-sans font-bold text-[#1A1A19]">{t('team.no_members')}</p>
                      <p className="text-[10px] text-[#8E9299] uppercase tracking-[0.2em] mt-2">{t('team.no_members_hint')}</p>
                    </td>
                  </tr>
                ) : (
                  members.map((member, index) => (
                    <tr key={member.id} className="group hover:bg-[#FDFDFB] transition-all">
                      <td className="px-8 py-5">
                        <span className="text-[10px] font-mono font-bold text-[#8E9299]">
                          {index + 1}
                        </span>
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-xl bg-[#F5F5F0] flex items-center justify-center font-sans text-lg font-bold text-[#5A5A40] shadow-sm transform transition-transform group-hover:scale-105 border border-[#E6E6E6]/50">
                            {member.name?.[0] || member.email?.[0]?.toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <p className="font-sans font-bold text-base text-[#1A1A19] truncate leading-none">{member.name}</p>
                              <span className={cn(
                                "px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-[0.15em]",
                                member.role === 'owner' ? "bg-emerald-50 text-emerald-600 border border-emerald-100" : "bg-white border border-[#E6E6E6] text-[#8E9299]"
                              )}>
                                {ROLES.find(r => r.id === member.role)?.label}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[#8E9299]">
                              <Mail className="w-3.5 h-3.5 opacity-50" />
                              <span className="text-[10px] font-medium truncate">{member.email}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex flex-col gap-1">
                          <select 
                            value={member.role}
                            onChange={(e) => updateRole(member.id, e.target.value)}
                            disabled={member.role === 'owner'}
                            className="text-[9px] font-black uppercase tracking-[0.15em] border border-[#E6E6E6] bg-white text-[#1A1A19] px-3 py-2 rounded-lg focus:ring-4 focus:ring-[#5A5A40]/5 focus:border-[#5A5A40] outline-none cursor-pointer disabled:opacity-30 disabled:cursor-default transition-all w-fit"
                          >
                            {ROLES.map(r => (
                              <option key={r.id} value={r.id}>{r.label}</option>
                            ))}
                          </select>
                          <span className="text-[8px] text-[#8E9299] font-bold uppercase tracking-widest opacity-60">
                            {ROLES.find(r => r.id === member.role)?.desc}
                          </span>
                        </div>
                      </td>
                      <td className="px-8 py-5 text-right">
                        {member.role !== 'owner' && (
                          <button 
                            onClick={() => setMemberToDelete(member.id)}
                            className="p-2.5 text-[#E6E6E6] hover:text-red-500 hover:bg-red-50 rounded-xl transition-all active:scale-90"
                          >
                           <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="lg:hidden divide-y divide-[#F5F5F0]">
            {members.length === 0 ? (
              <div className="py-20 text-center px-6">
                <div className="w-16 h-16 bg-[#F5F5F0] rounded-[32px] flex items-center justify-center mx-auto mb-4">
                  <Users className="w-8 h-8 text-[#5A5A40] opacity-20" />
                </div>
                <p className="text-sm font-sans font-bold text-[#1A1A19]">{t('team.no_members')}</p>
                <p className="text-[10px] text-[#8E9299] uppercase tracking-[0.2em] mt-1">{t('team.no_members_hint')}</p>
              </div>
            ) : (
              members.map((member) => (
                <div key={member.id} className="p-5 sm:p-6 space-y-4 sm:space-y-5 bg-white active:bg-[#FDFDFB] transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 sm:gap-4">
                      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-[#F5F5F0] flex items-center justify-center font-sans text-base sm:text-lg font-bold text-[#5A5A40] border border-[#E6E6E6]/50 shadow-sm">
                        {member.name?.[0] || member.email?.[0]?.toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-sans font-bold text-base sm:text-lg text-[#1A1A19] truncate leading-tight mb-0.5">{member.name}</p>
                        <div className="flex items-center gap-1.5 text-[#8E9299]">
                          <Mail className="w-2.5 h-2.5" />
                          <span className="text-[9px] sm:text-[10px] font-medium truncate max-w-[140px] xs:max-w-none">{member.email}</span>
                        </div>
                      </div>
                    </div>
                    {member.role !== 'owner' && (
                      <button 
                        onClick={() => setMemberToDelete(member.id)}
                        className="p-2 sm:p-3 text-red-500 bg-red-50 rounded-xl active:scale-95 transition-transform"
                      >
                       <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </button>
                    )}
                  </div>

                  <div className="p-3.5 sm:p-4 bg-[#FDFDFB] rounded-[24px] border border-[#F5F5F0]">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299] ml-1">
                        {t('team.table.role')}
                      </span>
                      <div className={cn(
                        "px-2 py-0.5 rounded-md text-[7px] sm:text-[8px] font-black uppercase tracking-[0.1em] sm:tracking-[0.15em]",
                        member.role === 'owner' ? "bg-emerald-50 text-emerald-600 border border-emerald-100" : "bg-white border border-[#E6E6E6] text-[#8E9299]"
                      )}>
                        {ROLES.find(r => r.id === member.role)?.label}
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <select 
                        value={member.role}
                        onChange={(e) => updateRole(member.id, e.target.value)}
                        disabled={member.role === 'owner'}
                        className="w-full text-[10px] font-black uppercase tracking-[0.15em] border border-[#E6E6E6] bg-white text-[#1A1A19] px-4 py-3 rounded-xl focus:ring-4 focus:ring-[#5A5A40]/5 focus:border-[#5A5A40] outline-none cursor-pointer disabled:opacity-30 disabled:cursor-default transition-all shadow-sm"
                      >
                        {ROLES.map(r => (
                          <option key={r.id} value={r.id}>{r.label}</option>
                        ))}
                      </select>
                      <p className="text-[8px] sm:text-[9px] text-[#8E9299] font-medium italic opacity-70 px-1 leading-tight">
                        {ROLES.find(r => r.id === member.role)?.desc}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        ) : (
          <div className="flex flex-col">
            {/* Advanced Permissions Matrix - Desktop */}
            <div className="hidden lg:grid lg:grid-cols-[1.5fr_1fr_1fr_1fr] bg-[#F5F5F0]/30 border-b border-[#E6E6E6]">
              <div className="px-10 py-8">
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#8E9299]">{t('team.matrix.title')}</p>
                <p className="text-[9px] text-[#8E9299] font-bold uppercase tracking-widest mt-1 opacity-50">{t('team.matrix.subtitle')}</p>
              </div>
              {ROLES.filter(r => r.id !== 'owner').map(role => (
                <div key={role.id} className="px-6 py-8 flex flex-col items-center justify-center text-center border-l border-[#E6E6E6]/50">
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#E6E6E6] flex items-center justify-center mb-3 shadow-sm">
                    <Shield className="w-4 h-4 text-[#5A5A40]" />
                  </div>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#1A1A19]">{role.label}</p>
                  <p className="text-[8px] font-bold text-[#8E9299] uppercase tracking-tighter mt-1 opacity-60">{t('team.matrix.limited_role')}</p>
                </div>
              ))}
            </div>

            <div className="divide-y divide-[#F5F5F0]">
              {PERMISSIONS.map(perm => (
                <div key={perm.id} className="group transition-all">
                  {/* Desktop Matrix Row */}
                  <div className="hidden lg:grid lg:grid-cols-[1.5fr_1fr_1fr_1fr] hover:bg-[#FDFDFB]">
                    <div className="px-10 py-8">
                      <h4 className="text-base font-sans font-bold text-[#1A1A19] mb-1.5 transition-transform group-hover:translate-x-1 duration-300">{perm.label}</h4>
                      <p className="text-[11px] text-[#8E9299] font-medium leading-relaxed max-w-sm italic">{perm.desc}</p>
                    </div>
                    {ROLES.filter(r => r.id !== 'owner').map(role => {
                      const isAllowed = roleConfigs[role.id]?.[perm.id] ?? (
                        role.id === 'inventory_manager' ? (perm.id !== 'canViewReports') :
                        role.id === 'cashier' ? false :
                        role.id === 'analyst' ? (perm.id === 'canViewReports') : false
                      );
                      return (
                        <div key={role.id} className="flex items-center justify-center p-8 border-l border-[#F5F5F0]/50 relative overflow-hidden">
                          <div className={cn(
                            "absolute inset-0 bg-[#5A5A40]/[0.01] opacity-0 group-hover:opacity-100 transition-opacity",
                            isAllowed && "opacity-100"
                          )} />
                          <button
                            onClick={() => togglePermission(role.id, perm.id)}
                            className={cn(
                              "relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-all duration-300 ease-in-out focus:outline-none focus:ring-4 focus:ring-[#5A5A40]/10 shadow-sm z-10",
                              isAllowed ? "bg-[#5A5A40]" : "bg-[#E6E6E6]"
                            )}
                          >
                            <span
                              className={cn(
                                "pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-xl transition-all duration-300 ease-in-out",
                                isAllowed ? "translate-x-5" : "translate-x-0"
                              )}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Tablet & Mobile Layout - Card based */}
                  <div className="lg:hidden p-6 sm:p-8 space-y-6 sm:space-y-8 bg-white hover:bg-[#FDFDFB] transition-colors border-b border-[#F5F5F0] last:border-none">
                    <div className="max-w-xl">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-8 h-8 rounded-lg bg-[#5A5A40]/5 flex items-center justify-center">
                          <Shield className="w-4 h-4 text-[#5A5A40]" />
                        </div>
                        <h4 className="text-lg sm:text-xl font-sans font-bold text-[#1A1A19]">{perm.label}</h4>
                      </div>
                      <p className="text-[10px] sm:text-[11px] text-[#8E9299] font-medium leading-relaxed italic opacity-80 pl-11">{perm.desc}</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5">
                      {ROLES.filter(r => r.id !== 'owner').map(role => {
                        const isAllowed = roleConfigs[role.id]?.[perm.id] ?? (
                          role.id === 'inventory_manager' ? (perm.id !== 'canViewReports') :
                          role.id === 'cashier' ? false :
                          role.id === 'analyst' ? (perm.id === 'canViewReports') : false
                        );
                        return (
                          <div key={role.id} className={cn(
                            "flex flex-col gap-4 p-5 rounded-[28px] border transition-all duration-500",
                            isAllowed 
                              ? "bg-white border-[#5A5A40]/20 shadow-lg shadow-[#5A5A40]/5" 
                              : "bg-[#F5F5F0]/20 border-transparent opacity-80"
                          )}>
                            <div className="flex items-center justify-between">
                              <span className="text-[8px] font-black uppercase tracking-[0.2em] text-[#8E9299]">
                                {role.label}
                              </span>
                              <div className={cn(
                                "w-2 h-2 rounded-full",
                                isAllowed ? "bg-emerald-500 shadow-lg shadow-emerald-500/40 animate-pulse" : "bg-[#E6E6E6]"
                              )} />
                            </div>
                            <button
                              onClick={() => togglePermission(role.id, perm.id)}
                              className={cn(
                                "w-full py-3.5 rounded-xl text-[8px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2",
                                isAllowed 
                                  ? "bg-[#5A5A40] text-white shadow-xl shadow-[#5A5A40]/20 active:scale-95" 
                                  : "bg-white border border-[#E6E6E6] text-[#8E9299] hover:bg-[#F5F5F0]"
                              )}
                            >
                              {isAllowed ? t('common.enabled') : t('common.disabled')}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            
            <div className="p-6 sm:p-8 bg-[#FDFDFB] border-t border-[#E6E6E6]">
              <div className="flex items-center gap-3 text-[10px] text-[#8E9299] font-bold uppercase tracking-widest leading-relaxed">
                <Shield className="w-4 h-4 text-[#5A5A40]" />
                <span>{t('team.owner_notice_start')} <strong className="text-[#1A1A19]">{t('team.roles.owner.title')}</strong> {t('team.owner_notice_end')}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modals and Overlays */}
      <InviteMemberModal 
        isOpen={showInvite}
        onClose={() => setShowInvite(false)}
        inviteData={inviteData}
        setInviteData={setInviteData}
        handleInvite={handleInvite}
        submitting={submitting}
        t={t}
        ROLES={ROLES}
      />

      <InviteSuccessModal 
        isOpen={showInviteSuccess}
        onClose={() => setShowInviteSuccess(false)}
        lastInviteCode={lastInviteCode}
        lastInvitedEmail={lastInvitedEmail}
        getInviteLink={getInviteLink}
        shareByEmail={shareByEmail}
        shareByWhatsApp={shareByWhatsApp}
        copyToClipboard={copyToClipboard}
        copied={copied}
        t={t}
        directMailStatus={directMailStatus}
      />

      <DeleteConfirmationModal
        isOpen={!!memberToDelete}
        onClose={() => setMemberToDelete(null)}
        onConfirm={removeMember}
        loading={submitting}
        title={t('team.delete_title')}
        message={t('team.delete_message')}
      />
    </div>
  );
}

// Sub-components for better organization and animation handling
function InviteMemberModal({ isOpen, onClose, inviteData, setInviteData, handleInvite, submitting, t, ROLES }: any) {
  if (typeof document === 'undefined') return null;
  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
      <div 
        className="absolute inset-0 bg-[#1A1A19]/90 backdrop-blur-xl animate-in fade-in duration-200" 
        onClick={onClose}
      />
      <div 
        className="bg-white rounded-[40px] w-full max-w-lg shadow-[0_32px_128px_-12px_rgba(0,0,0,0.6)] relative overflow-hidden flex flex-col z-[10001] animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="p-8 md:p-10">
          <button 
            type="button"
            onClick={onClose}
            className="absolute top-6 right-6 p-3 text-[#E6E6E6] hover:text-[#1A1A19] hover:bg-[#F5F5F0] rounded-xl transition-all active:scale-90"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="mb-10">
            <div className="w-16 h-16 bg-[#5A5A40] rounded-[24px] flex items-center justify-center mb-6 shadow-xl shadow-[#5A5A40]/30 rotate-3">
              <UserPlus className="w-8 h-8 text-white -rotate-3" />
            </div>
            <h3 className="text-3xl font-sans font-bold text-[#1A1A19] mb-2"><span>{t('team.new_invite')}</span></h3>
            <p className="text-[#8E9299] text-[10px] font-black uppercase tracking-[0.2em]"><span>{t('team.invite_subtitle')}</span></p>
          </div>
          
          <form onSubmit={handleInvite} className="space-y-8">
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="block text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299] ml-1"><span>{t('team.form.email_label')}</span></label>
                <div className="relative group">
                  <Mail className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299] group-focus-within:text-[#5A5A40] transition-colors" />
                  <input 
                    required
                    type="email"
                    value={inviteData.email}
                    onChange={e => setInviteData({...inviteData, email: e.target.value})}
                    className="w-full pl-14 pr-6 py-4.5 rounded-2xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40] focus:bg-white outline-none text-sm font-bold transition-all text-[#1A1A19]"
                    placeholder="nom@exemple.com"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="block text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299] ml-1"><span>{t('team.form.name_label')}</span></label>
                <input 
                  value={inviteData.name}
                  onChange={e => setInviteData({...inviteData, name: e.target.value})}
                  className="w-full px-6 py-4.5 rounded-2xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40] focus:bg-white outline-none text-sm font-bold transition-all text-[#1A1A19]"
                  placeholder="Jean Dupont"
                />
              </div>
            </div>

            <div>
              <label className="block text-[9px] font-black uppercase tracking-[0.2em] text-[#8E9299] mb-4 ml-1"><span>{t('team.form.role_assignment')}</span></label>
              <div className="space-y-2">
                {ROLES.filter((r: any) => r.id !== 'owner').map((r: any) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setInviteData({...inviteData, role: r.id})}
                    className={cn(
                      "w-full p-4 rounded-2xl border-2 text-left transition-all flex items-center gap-4 group",
                      inviteData.role === r.id 
                        ? "border-[#5A5A40] bg-[#5A5A40]/5" 
                        : "border-transparent bg-[#F5F5F0]/50 hover:bg-[#F5F5F0]"
                    )}
                  >
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all",
                      inviteData.role === r.id ? "bg-[#5A5A40] text-white" : "bg-white border border-[#E6E6E6] text-[#8E9299]"
                    )}>
                      <Shield className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] font-black uppercase tracking-widest text-[#1A1A19]"><span>{r.label}</span></p>
                      <p className="text-[9px] text-[#8E9299] font-bold tracking-tight opacity-70 truncate"><span>{r.desc}</span></p>
                    </div>
                    <div className={cn(
                      "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all",
                      inviteData.role === r.id ? "border-[#5A5A40] bg-[#5A5A40]" : "border-[#E6E6E6]"
                    )}>
                      {inviteData.role === r.id && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-4 pt-4">
              <button 
                type="button"
                onClick={onClose}
                className="flex-1 py-4.5 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] text-[#8E9299] hover:bg-[#F5F5F0] transition-all"
              >
                <span>{t('common.cancel')}</span>
              </button>
              <button 
                type="submit"
                disabled={submitting}
                className="flex-[2] py-4.5 bg-[#1A1A19] text-white rounded-[24px] text-[10px] font-black uppercase tracking-[0.2em] hover:bg-black transition-all flex items-center justify-center gap-3 shadow-xl shadow-black/20 disabled:opacity-50"
              >
                {submitting ? (
                  <span key="sub-loader"><Loader2 className="w-5 h-5 animate-spin" /></span>
                ) : (
                  <span key="sub-confirm" className="flex items-center gap-2">
                    <span>{t('common.confirm')}</span>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>,
    document.body
  );
}

function InviteSuccessModal({ isOpen, onClose, lastInviteCode, lastInvitedEmail, shareByEmail, shareByWhatsApp, copyToClipboard, copied, t, directMailStatus }: any) {
  if (typeof document === 'undefined') return null;
  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
      <div 
        className="absolute inset-0 bg-[#5A5A40]/40 backdrop-blur-md animate-in fade-in duration-200"
        onClick={onClose}
      />
      <div 
        className="bg-white rounded-[40px] w-full max-w-md shadow-2xl relative overflow-hidden z-[10001] animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="p-8 md:p-10 text-center">
          <div className="w-20 h-20 bg-emerald-500 rounded-[32px] flex items-center justify-center mx-auto mb-6 shadow-xl shadow-emerald-500/30 scale-110">
            <Shield className="w-10 h-10 text-white" />
          </div>
          
          <h3 className="text-2xl font-sans font-bold text-[#1A1A19] mb-2"><span>{t('team.share.title')}</span></h3>
          <p className="text-[#8E9299] text-[10px] font-black uppercase tracking-[0.2em] mb-4"><span>{t('team.share.subtitle')}</span></p>
          
          {/* Direct Email sending statuses */}
          <div className="mb-4 text-xs font-sans">
            {directMailStatus === 'sending' && (
              <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100 flex items-center justify-center gap-3 text-amber-700 font-bold leading-relaxed mb-4 animate-pulse">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>Envoi de l'e-mail direct en cours...</span>
              </div>
            )}
            {directMailStatus === 'success' && (
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex items-center justify-center gap-3 text-emerald-700 font-bold leading-relaxed mb-4">
                <Check className="w-4 h-4 bg-emerald-500 text-white rounded-full p-0.5 shrink-0" />
                <span>L'e-mail avec le code a été envoyé directement à <strong>{lastInvitedEmail}</strong> !</span>
              </div>
            )}
            {directMailStatus === 'failed_error' && (
              <div className="p-4 bg-red-50 rounded-2xl border border-red-100 flex flex-col items-center gap-2 text-red-700 font-bold leading-relaxed mb-4">
                <div className="flex items-center gap-2">
                  <X className="w-4 h-4 bg-red-500 text-white rounded-full p-0.5 shrink-0" />
                  <span>Erreur d'envoi automatique d'e-mail.</span>
                </div>
                <p className="text-[10px] text-red-500/80 font-medium font-sans">Veuillez envoyer l'invitation manuellement ci-dessous.</p>
              </div>
            )}
            {directMailStatus === 'failed_not_configured' && (
              <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-100/50 mb-4 text-[#1A1A19] text-left">
                <p className="text-[11px] text-[#5A5A40] font-sans font-semibold leading-relaxed mb-1">
                  <strong>ℹ️ Envoi direct non configuré</strong> : l'application n'a pas pu envoyer l'e-mail automatiquement car le serveur SMTP d'envoi n'est pas renseigné.
                </p>
                <p className="text-[9px] text-[#8E9299] font-medium leading-relaxed">
                  Pour activer l'envoi automatique direct, veuillez ajouter vos variables SMTP d'environnement (<code>SMTP_HOST</code>, <code>SMTP_PORT</code>, <code>SMTP_USER</code>, <code>SMTP_PASS</code>) dans vos Secrets d'application.
                </p>
              </div>
            )}
          </div>

          <div className="p-4 bg-[#F5F5F0] rounded-2xl mb-4 text-[#1A1A19]">
            {directMailStatus !== 'success' && (
              <p className="text-[11px] text-[#5A5A40] font-medium leading-relaxed italic mb-4">
                <span>{t('team.share.explanation')}</span>
              </p>
            )}
            <div className="bg-white p-4 rounded-xl border border-[#E6E6E6] flex flex-col items-center gap-2">
              <span className="text-[8px] font-black uppercase tracking-[0.2em] text-[#8E9299]"><span>{t('team.share.invite_code')}</span></span>
              <span className="text-2xl font-black tracking-[0.3em] text-[#1A1A19] font-mono"><span>{lastInviteCode || '------'}</span></span>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex gap-3">
              <button 
                onClick={shareByEmail}
                className="flex-1 py-4 bg-white border-2 border-[#E6E6E6] rounded-2xl text-[9px] font-black uppercase tracking-[0.1em] hover:border-[#5A5A40] hover:text-[#5A5A40] transition-all flex items-center justify-center gap-2 text-[#1A1A19]"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{t('team.share.button_email')}</span>
              </button>
              <button 
                onClick={shareByWhatsApp}
                className="flex-1 py-4 bg-[#25D366] text-white rounded-2xl text-[9px] font-black uppercase tracking-[0.1em] hover:bg-[#128C7E] transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#25D366]/20"
              >
                <Users className="w-3.5 h-3.5" />
                <span>{t('team.share.button_whatsapp')}</span>
              </button>
            </div>
            
            <button 
              onClick={copyToClipboard}
              className={cn(
                "w-full py-4 rounded-2xl text-[9px] font-black uppercase tracking-[0.2em] transition-all shadow-xl",
                copied 
                  ? "bg-emerald-500 text-white shadow-emerald-500/20" 
                  : "bg-[#1A1A19] text-white shadow-black/10 hover:bg-black"
              )}
            >
              {copied ? (
                <span key="btn-copied" className="flex items-center justify-center gap-2 animate-in zoom-in duration-300">
                  <Check className="w-3.5 h-3.5" />
                  <span>{t('common.copied')}</span>
                </span>
              ) : (
                <span key="btn-copy"><span>{t('team.share.button_copy')}</span></span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
