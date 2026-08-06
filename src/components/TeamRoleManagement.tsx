import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, setDoc, deleteDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { useAuth } from '../hooks/useAuth';
import { isManagerOrOwner } from '../lib/permissions';
import { 
  Users, UserPlus, Shield, Trash2, Edit2, Check, X, Loader2, Mail, 
  UserCheck, Lock, Power, RefreshCw, Copy, Clock, CheckCircle2, 
  XCircle, Send, Search, ChevronDown, ChevronUp, Link as LinkIcon 
} from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

export default function TeamRoleManagement() {
  const { currentOrg, userRole } = useOrganization();
  const { user, resetPassword } = useAuth();
  const navigate = useNavigate();
  const isManager = isManagerOrOwner(userRole);

  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [storeDetails, setStoreDetails] = useState<any>(null);
  
  // Quick invite state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'CASHIER' | 'MANAGER'>('CASHIER');
  const [sendingInvite, setSendingInvite] = useState(false);

  // Link generator state
  const [showCodeSection, setShowCodeSection] = useState(false);
  const [generatingCode, setGeneratingCode] = useState(false);
  const [durationDays, setDurationDays] = useState(7);
  const [copied, setCopied] = useState(false);

  // List filtering & search
  const [filterTab, setFilterTab] = useState<'all' | 'cashier' | 'manager' | 'pending'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal & Actions
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<any | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    type: 'toggle' | 'delete';
    member: any;
  } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    role: 'CASHIER' as 'CASHIER' | 'MANAGER',
  });
  const [submitting, setSubmitting] = useState(false);

  // Subscribe to store join code details
  useEffect(() => {
    if (!currentOrg?.id) return;
    const storeRef = doc(db, 'stores', currentOrg.id);
    const unsub = onSnapshot(storeRef, (snap) => {
      if (snap.exists()) {
        setStoreDetails(snap.data());
      }
    });
    return () => unsub();
  }, [currentOrg]);

  // Subscribe to store members
  useEffect(() => {
    if (!currentOrg?.id) return;

    let subMembers: any[] = [];
    let storeUsers: any[] = [];

    const combineMembers = () => {
      const merged = new Map<string, any>();

      subMembers.forEach(m => {
        const key = m.userId || m.uid || m.id || m.email;
        if (key && m.status !== 'removed' && m.status !== 'deleted') {
          merged.set(key, { ...m, id: m.id || key, userId: m.userId || m.uid || key });
        }
      });

      storeUsers.forEach(u => {
        const key = u.uid || u.id || u.email;
        if (!key) return;

        if (u.status === 'removed' || u.status === 'deleted' || !u.storeId || u.storeId !== currentOrg.id) {
          return;
        }

        if (!merged.has(key)) {
          merged.set(key, {
            id: u.uid || u.id,
            userId: u.uid || u.id,
            email: u.email,
            name: u.displayName || u.name || u.email,
            role: u.role || 'cashier',
            status: u.status || 'pending',
            createdAt: u.createdAt,
            updatedAt: u.updatedAt
          });
        } else {
          const existing = merged.get(key);
          merged.set(key, {
            ...existing,
            status: existing.status || u.status || 'pending',
            userId: existing.userId || u.uid || u.id,
            name: existing.name || u.displayName || u.name || u.email
          });
        }
      });

      setMembers(Array.from(merged.values()));
      setLoading(false);
    };

    const q1 = collection(db, 'organizations', currentOrg.id, 'members');
    const unsub1 = onSnapshot(q1, (snap) => {
      subMembers = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      combineMembers();
    }, (err) => {
      console.warn("Notice loading members subcollection:", err);
      combineMembers();
    });

    const q2 = query(collection(db, 'users'), where('storeId', '==', currentOrg.id));
    const unsub2 = onSnapshot(q2, (snap) => {
      storeUsers = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      combineMembers();
    }, (err) => {
      console.warn("Notice loading store users:", err);
      combineMembers();
    });

    return () => {
      unsub1();
      unsub2();
    };
  }, [currentOrg?.id]);

  // Send Email Invitation
  const handleSendInvite = async (emailToInvite: string, roleToInvite: 'CASHIER' | 'MANAGER' = 'CASHIER') => {
    if (!currentOrg?.id) {
      toast.error("Aucune boutique sélectionnée.");
      return;
    }

    const cleanEmail = emailToInvite.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      toast.error("Veuillez saisir une adresse e-mail valide.");
      return;
    }

    setSendingInvite(true);
    try {
      const res = await fetch('/api/team/invite-cashier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          storeId: currentOrg.id,
          managerUid: user?.uid,
          managerEmail: user?.email,
          orgName: currentOrg.name
        })
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        toast.error(data.error || "Erreur lors de l'envoi de l'invitation.");
        return;
      }

      // Add pending member doc
      const memberId = cleanEmail.replace(/[^a-z0-9]/g, '_');
      const memberRef = doc(db, 'organizations', currentOrg.id, 'members', memberId);

      await setDoc(memberRef, {
        orgId: currentOrg.id,
        storeId: currentOrg.id,
        userId: memberId,
        email: cleanEmail,
        name: cleanEmail.split('@')[0],
        role: roleToInvite.toLowerCase(),
        status: 'pending',
        createdBy: user?.uid || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }, { merge: true });

      // Audit Log
      await addDoc(collection(db, 'organizations', currentOrg.id, 'audit_logs'), {
        orgId: currentOrg.id,
        storeId: currentOrg.id,
        action: 'INVITATION_SENT',
        userId: user?.uid || '',
        userEmail: user?.email || '',
        userName: user?.displayName || 'Gérant',
        userRole: userRole || 'MANAGER',
        details: `Invitation envoyée à ${cleanEmail} (Rôle: ${roleToInvite})`,
        createdAt: serverTimestamp()
      }).catch(() => {});

      toast.success(`Invitation envoyée par e-mail avec succès à ${cleanEmail} !`);
      setInviteEmail('');
    } catch (err: any) {
      toast.error(err.message || "Erreur lors de l'envoi de l'invitation.");
    } finally {
      setSendingInvite(false);
    }
  };

  const handleGenerateJoinCode = async (days: number = durationDays) => {
    if (!currentOrg?.id) return;
    setGeneratingCode(true);
    try {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code = '';
      for (let i = 0; i < 8; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      const fallbackCode = code.slice(0, 4) + '-' + code.slice(4);
      const fallbackExpiresAt = Date.now() + days * 24 * 60 * 60 * 1000;

      let finalCode = fallbackCode;
      let finalExpiresAt = fallbackExpiresAt;

      try {
        const res = await fetch('/api/store/generate-join-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ storeId: currentOrg.id, durationDays: days })
        });
        const data = await res.json();
        if (res.ok && data.success && data.joinCode) {
          finalCode = data.joinCode;
          finalExpiresAt = data.joinCodeExpiresAt || fallbackExpiresAt;
        }
      } catch (err) {
        console.warn("Backend join-code fetch notice:", err);
      }

      const storeRef = doc(db, 'stores', currentOrg.id);
      await setDoc(storeRef, {
        storeId: currentOrg.id,
        name: currentOrg.name || '',
        joinCode: finalCode,
        joinCodeExpiresAt: finalExpiresAt,
        updatedAt: serverTimestamp()
      }, { merge: true });

      toast.success(`Nouveau code boutique généré : ${finalCode}`);
    } catch (err: any) {
      toast.error(err.message || "Erreur lors de la génération du code.");
    } finally {
      setGeneratingCode(false);
    }
  };

  const handleCopyCode = () => {
    if (!storeDetails?.joinCode) return;
    const origin = window.location.origin;
    const link = `${origin}/join?code=${storeDetails.joinCode}`;
    navigator.clipboard.writeText(link);
    setCopied(true);
    toast.success("Lien d'invitation copié dans le presse-papier !");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApproveCashier = async (member: any) => {
    if (!currentOrg?.id) return;
    try {
      const memberRef = doc(db, 'organizations', currentOrg.id, 'members', member.id);
      await setDoc(memberRef, {
        status: 'active',
        updatedAt: serverTimestamp()
      }, { merge: true });

      const targetUid = member.userId || member.id;
      const userRef = doc(db, 'users', targetUid);
      await setDoc(userRef, {
        status: 'active',
        emailVerified: true,
        isVerified: true,
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(() => {});

      toast.success(`Caissier ${member.name || member.email} approuvé avec succès !`);
    } catch (err: any) {
      toast.error("Erreur lors de l'approbation du caissier.");
    }
  };

  const handleOpenAdd = () => {
    setEditingMember(null);
    setForm({ name: '', email: '', role: 'CASHIER' });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (m: any) => {
    setEditingMember(m);
    setForm({
      name: m.name || '',
      email: m.email || '',
      role: (m.role || 'CASHIER').toUpperCase() as 'CASHIER' | 'MANAGER',
    });
    setIsModalOpen(true);
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrg || !form.email.trim()) {
      toast.error("Veuillez saisir l'adresse e-mail.");
      return;
    }

    setSubmitting(true);
    try {
      const targetRole = form.role.toLowerCase();
      const cleanEmail = form.email.trim().toLowerCase();

      if (editingMember) {
        const memberRef = doc(db, 'organizations', currentOrg.id, 'members', editingMember.id);
        await setDoc(memberRef, {
          name: form.name.trim() || cleanEmail.split('@')[0],
          role: targetRole,
          updatedAt: serverTimestamp()
        }, { merge: true });

        if (editingMember.userId && editingMember.userId !== editingMember.id) {
          const userMemberRef = doc(db, 'organizations', currentOrg.id, 'members', editingMember.userId);
          await setDoc(userMemberRef, {
            name: form.name.trim() || cleanEmail.split('@')[0],
            role: targetRole,
            updatedAt: serverTimestamp()
          }, { merge: true }).catch(() => {});
        }

        toast.success("Membre de l'équipe mis à jour !");
      } else {
        await handleSendInvite(cleanEmail, form.role);
      }

      setIsModalOpen(false);
    } catch (error: any) {
      handleFirestoreError(error, OperationType.WRITE, 'members');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = (m: any) => {
    setConfirmDialog({ type: 'toggle', member: m });
  };

  const handleDeleteMember = (m: any) => {
    setConfirmDialog({ type: 'delete', member: m });
  };

  const executeConfirmAction = async () => {
    if (!confirmDialog || !currentOrg) return;
    const { type, member } = confirmDialog;
    setActionLoading(true);

    try {
      if (type === 'toggle') {
        const newStatus = member.status === 'disabled' ? 'active' : 'disabled';
        const memberRef = doc(db, 'organizations', currentOrg.id, 'members', member.id);
        await setDoc(memberRef, {
          status: newStatus,
          updatedAt: serverTimestamp()
        }, { merge: true });

        if (member.userId) {
          const userRef = doc(db, 'users', member.userId);
          await setDoc(userRef, {
            status: newStatus,
            updatedAt: serverTimestamp()
          }, { merge: true }).catch(() => {});
        }

        toast.success(`Compte ${member.name || member.email} ${newStatus === 'disabled' ? 'désactivé' : 'réactivé'} !`);
      } else if (type === 'delete') {
        const memberId = member.id;
        const targetUserId = member.userId || member.id;

        await deleteDoc(doc(db, 'organizations', currentOrg.id, 'members', memberId)).catch(() => {});
        if (targetUserId && targetUserId !== memberId) {
          await deleteDoc(doc(db, 'organizations', currentOrg.id, 'members', targetUserId)).catch(() => {});
        }

        if (targetUserId) {
          const userRef = doc(db, 'users', targetUserId);
          await setDoc(userRef, {
            storeId: null,
            storeName: null,
            status: 'removed',
            updatedAt: serverTimestamp()
          }, { merge: true }).catch(() => {});
        }

        fetch('/api/team/remove-cashier', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ memberId, userId: targetUserId, storeId: currentOrg.id })
        }).catch(() => {});

        toast.success("Collaborateur retiré de la boutique.");
      }
    } catch (error: any) {
      handleFirestoreError(error, type === 'delete' ? OperationType.DELETE : OperationType.UPDATE, 'members');
    } finally {
      setActionLoading(false);
      setConfirmDialog(null);
    }
  };

  const handleResetPassword = async (email: string) => {
    if (!email) return;
    try {
      await resetPassword(email);
      toast.success(`Lien de réinitialisation du mot de passe envoyé à ${email} !`);
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de l'envoi.");
    }
  };

  if (!isManager) return null;

  // Filtering members for display
  const filteredMembers = members.filter(m => {
    const roleUpper = (m.role || 'CASHIER').toUpperCase();
    const isCashierRole = roleUpper === 'CASHIER' || roleUpper === 'VENDEUR';
    const isManagerRole = roleUpper === 'MANAGER' || roleUpper === 'OWNER' || roleUpper === 'GERANT';
    const isPending = m.status === 'pending';

    if (filterTab === 'cashier' && !isCashierRole) return false;
    if (filterTab === 'manager' && !isManagerRole) return false;
    if (filterTab === 'pending' && !isPending) return false;

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      const matchName = (m.name || '').toLowerCase().includes(term);
      const matchEmail = (m.email || '').toLowerCase().includes(term);
      return matchName || matchEmail;
    }

    return true;
  });

  const pendingCount = members.filter(m => m.status === 'pending').length;

  return (
    <div className="bg-white p-8 sm:p-10 rounded-[40px] border border-[#E6E6E6] shadow-xl shadow-black/[0.02] space-y-8 relative overflow-hidden mt-8">
      
      {/* HEADER SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#F5F5F0]">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#5A5A40] flex items-center justify-center text-white shadow-lg shadow-[#5A5A40]/20 shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-serif font-bold text-[#1A1A19]">Gestion de l'Équipe</h3>
            <p className="text-xs text-[#8E9299]">Invitez vos caissiers par e-mail et gérez les rôles de votre boutique.</p>
          </div>
        </div>

        <button
          onClick={handleOpenAdd}
          className="flex items-center gap-2 bg-[#1A1A19] hover:bg-black text-white px-5 py-3 rounded-2xl text-xs font-bold uppercase tracking-wider transition-all shadow-md shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          <span>Ajouter / Inviter</span>
        </button>
      </div>

      {/* QUICK EMAIL INVITATION HERO CARD */}
      <div className="p-6 sm:p-8 bg-gradient-to-br from-stone-900 to-stone-800 text-white rounded-[32px] shadow-xl relative overflow-hidden space-y-4">
        <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/10 rounded-full -mr-20 -mt-20 blur-3xl pointer-events-none" />

        <div className="flex items-start justify-between gap-4 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center text-amber-400 shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-base font-bold font-serif">Inviter un membre</h4>
              <p className="text-xs text-stone-300">Un lien d'inscription sécurisé (valide 72h) sera directement envoyé sur son adresse e-mail.</p>
            </div>
          </div>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); handleSendInvite(inviteEmail, inviteRole); }} className="flex flex-col md:flex-row items-center gap-3 pt-2 relative z-10">
          <div className="relative flex-1 w-full">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Adresse e-mail du futur caissier..."
              className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white/10 border border-white/20 text-white placeholder-stone-400 font-medium text-xs outline-none focus:ring-2 focus:ring-amber-400/30"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as any)}
              className="px-4 py-3.5 rounded-2xl bg-white/10 border border-white/20 text-white font-bold text-xs outline-none cursor-pointer"
            >
              <option value="CASHIER" className="bg-stone-900 text-white">Rôle Caissier</option>
              <option value="MANAGER" className="bg-stone-900 text-white">Rôle Gérant</option>
            </select>

            <button
              type="submit"
              disabled={sendingInvite || !inviteEmail.trim()}
              className="flex-1 md:flex-initial px-6 py-3.5 bg-white text-stone-900 hover:bg-amber-400 rounded-2xl text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-40 flex items-center justify-center gap-2 shrink-0 shadow-lg"
            >
              {sendingInvite ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Envoi...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Envoyer l'invitation</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Collapsible section for store join code / direct link */}
        <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-stone-300 relative z-10">
          <button
            type="button"
            onClick={() => setShowCodeSection(!showCodeSection)}
            className="flex items-center gap-1.5 hover:text-amber-300 transition-colors font-medium text-[11px]"
          >
            <LinkIcon className="w-3.5 h-3.5" />
            <span>{showCodeSection ? "Masquer le lien direct" : "Option : Générer un lien direct de boutique"}</span>
            {showCodeSection ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {showCodeSection && (
          <div className="p-4 bg-black/30 rounded-2xl border border-white/10 space-y-3 mt-2 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xl font-mono font-bold text-amber-300 bg-amber-400/20 px-3 py-1.5 rounded-xl border border-amber-400/30">
                  {storeDetails?.joinCode || '--------'}
                </span>
                <span className="text-[11px] text-stone-300">
                  Code boutique actif pour inscription directe
                </span>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className="px-3 py-2 bg-stone-800 text-white rounded-xl text-xs border border-white/20 outline-none"
                >
                  <option value={1}>24H</option>
                  <option value={7}>7 Jours</option>
                  <option value={30}>30 Jours</option>
                </select>

                <button
                  type="button"
                  onClick={() => handleGenerateJoinCode(durationDays)}
                  disabled={generatingCode}
                  className="px-3 py-2 bg-stone-700 hover:bg-stone-600 text-white rounded-xl text-xs font-bold transition-all"
                >
                  {generatingCode ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                </button>

                {storeDetails?.joinCode && (
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="px-4 py-2 bg-amber-400 text-stone-900 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-800" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? "Copié" : "Copier le Lien"}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* SEARCH AND TABS CONTROLS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Tabs */}
        <div className="flex items-center gap-1 bg-[#F5F5F0] p-1.5 rounded-2xl overflow-x-auto">
          <button
            onClick={() => setFilterTab('all')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              filterTab === 'all' ? 'bg-white text-[#1A1A19] shadow-sm' : 'text-[#8E9299] hover:text-[#1A1A19]'
            }`}
          >
            Tous ({members.length})
          </button>
          <button
            onClick={() => setFilterTab('cashier')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              filterTab === 'cashier' ? 'bg-white text-[#1A1A19] shadow-sm' : 'text-[#8E9299] hover:text-[#1A1A19]'
            }`}
          >
            Caissiers
          </button>
          <button
            onClick={() => setFilterTab('manager')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              filterTab === 'manager' ? 'bg-white text-[#1A1A19] shadow-sm' : 'text-[#8E9299] hover:text-[#1A1A19]'
            }`}
          >
            Gérants
          </button>
          {pendingCount > 0 && (
            <button
              onClick={() => setFilterTab('pending')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                filterTab === 'pending' ? 'bg-amber-100 text-amber-900 shadow-sm' : 'text-amber-800 hover:text-amber-950'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>Invitations ({pendingCount})</span>
            </button>
          )}
        </div>

        {/* Search */}
        <div className="relative max-w-xs w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Rechercher par nom ou email..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#F5F5F0] border-none font-bold text-xs outline-none focus:ring-2 focus:ring-[#5A5A40]/20"
          />
        </div>
      </div>

      {/* MEMBERS LIST GRID */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-[#5A5A40] animate-spin" />
          <p className="text-xs text-[#8E9299] font-medium">Chargement des membres de l'équipe...</p>
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="p-12 text-center bg-[#F5F5F0]/50 rounded-3xl border border-dashed border-[#E6E6E6] space-y-3">
          <Users className="w-8 h-8 text-[#8E9299] mx-auto opacity-50" />
          <p className="text-xs text-[#8E9299] font-medium">
            Aucun membre ne correspond à vos critères de recherche.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredMembers.map((m) => {
            const roleUpper = (m.role || 'CASHIER').toUpperCase();
            const isCashierRole = roleUpper === 'CASHIER' || roleUpper === 'VENDEUR';
            const isDisabled = m.status === 'disabled';
            const isPending = m.status === 'pending';

            return (
              <div
                key={m.id}
                className={`p-5 rounded-3xl border flex flex-col justify-between gap-4 transition-all shadow-sm ${
                  isPending
                    ? 'bg-amber-50/40 border-amber-200'
                    : isDisabled 
                      ? 'bg-red-50/40 border-red-200 opacity-80' 
                      : 'bg-[#F8F8F6] border-[#E6E6E6] hover:border-[#5A5A40]/30'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xs font-black shrink-0 ${
                      isPending
                        ? 'bg-amber-100 text-amber-800'
                        : isDisabled 
                          ? 'bg-red-100 text-red-700' 
                          : (isCashierRole ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900')
                    }`}>
                      {isPending ? (
                        <Mail className="w-5 h-5 text-amber-700" />
                      ) : isDisabled ? (
                        <Power className="w-5 h-5" />
                      ) : isCashierRole ? (
                        <Lock className="w-5 h-5" />
                      ) : (
                        <Shield className="w-5 h-5" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-[#1A1A19] truncate">{m.name || m.email.split('@')[0]}</h4>
                      <p className="text-[11px] text-[#8E9299] truncate">{m.email}</p>

                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                          isCashierRole ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                        }`}>
                          {isCashierRole ? 'Caissier' : 'Gérant'}
                        </span>

                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                          isPending 
                            ? 'bg-amber-200 text-amber-900' 
                            : isDisabled 
                              ? 'bg-red-100 text-red-800' 
                              : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {isPending ? 'Invitation envoyée' : isDisabled ? 'Désactivé' : 'Actif'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions buttons */}
                  <div className="flex items-center gap-1 shrink-0">
                    {isPending ? (
                      <>
                        <button
                          onClick={() => handleApproveCashier(m)}
                          className="p-2 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded-xl transition-colors"
                          title="Approuver directement"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleSendInvite(m.email, isCashierRole ? 'CASHIER' : 'MANAGER')}
                          className="p-2 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-xl transition-colors"
                          title="Renvoyer l'e-mail d'invitation"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteMember(m)}
                          className="p-2 hover:bg-red-50 text-red-500 rounded-xl transition-colors"
                          title="Annuler l'invitation"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => handleToggleStatus(m)}
                          className={`p-2 rounded-xl transition-colors shadow-sm ${
                            isDisabled ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-red-100 text-red-700 hover:bg-red-200'
                          }`}
                          title={isDisabled ? "Réactiver le membre" : "Désactiver le membre"}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(m)}
                          className="p-2 bg-white hover:bg-stone-50 text-[#5A5A40] rounded-xl transition-colors shadow-sm"
                          title="Modifier le rôle"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteMember(m)}
                          className="p-2 hover:bg-red-50 text-red-500 rounded-xl transition-colors"
                          title="Retirer de la boutique"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {!isPending && (
                  <div className="pt-3 border-t border-[#E6E6E6]/60 flex items-center justify-between text-[10px] text-[#8E9299]">
                    <button
                      onClick={() => handleResetPassword(m.email)}
                      className="flex items-center gap-1 text-[#5A5A40] hover:underline font-bold"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Réinitialiser Mot de passe</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Add / Edit Member */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="max-w-md w-full bg-white rounded-[2.5rem] p-8 shadow-2xl border border-[#E6E6E6] space-y-6 relative overflow-hidden">
            <div className="flex items-center justify-between pb-4 border-b border-[#F5F5F0]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#5A5A40]/10 text-[#5A5A40] flex items-center justify-center">
                  <UserCheck className="w-5 h-5" />
                </div>
                <h3 className="font-serif font-bold text-lg text-[#1A1A19]">
                  {editingMember ? 'Modifier le Membre' : 'Inviter un Membre par E-mail'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-[#8E9299] hover:text-[#1A1A19] rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1.5">
                  Adresse E-mail *
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
                  <input
                    type="email"
                    required
                    disabled={!!editingMember}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="caissier@boutique.com"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40]/20 font-bold text-xs outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1.5">
                  Nom Complet (Facultatif)
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Sera renseigné par le caissier à l'inscription"
                  className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40]/20 font-bold text-xs outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1.5">
                  Attribution du Rôle
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, role: 'CASHIER' })}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                      form.role === 'CASHIER'
                        ? 'border-[#5A5A40] bg-[#5A5A40]/5 text-[#1A1A19]'
                        : 'border-[#E6E6E6] bg-white text-[#8E9299]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-xs text-[#1A1A19]">Caissier</span>
                      <Lock className="w-3.5 h-3.5 text-amber-600" />
                    </div>
                    <p className="text-[10px] text-[#8E9299] leading-tight">Accès terminal Caisse POS uniquement.</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setForm({ ...form, role: 'MANAGER' })}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                      form.role === 'MANAGER'
                        ? 'border-[#5A5A40] bg-[#5A5A40]/5 text-[#1A1A19]'
                        : 'border-[#E6E6E6] bg-white text-[#8E9299]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-xs text-[#1A1A19]">Gérant</span>
                      <Shield className="w-3.5 h-3.5 text-emerald-600" />
                    </div>
                    <p className="text-[10px] text-[#8E9299] leading-tight">Accès complet aux stocks, ventes et équipe.</p>
                  </button>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-3 rounded-2xl text-xs font-bold text-[#8E9299] hover:bg-[#F5F5F0] transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-3 bg-[#1A1A19] hover:bg-black text-white rounded-2xl text-xs font-bold uppercase tracking-widest transition-all shadow-md disabled:opacity-50 flex items-center gap-2"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingMember ? 'Enregistrer' : 'Envoyer Invitation'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmDialog && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="max-w-md w-full bg-white rounded-[2.5rem] p-8 shadow-2xl border border-[#E6E6E6] space-y-6 text-center relative overflow-hidden">
            <div className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto ${
              confirmDialog.type === 'delete' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-700'
            }`}>
              {confirmDialog.type === 'delete' ? <Trash2 className="w-7 h-7" /> : <Power className="w-7 h-7" />}
            </div>

            <div>
              <h3 className="font-serif font-bold text-lg text-[#1A1A19] mb-2">
                {confirmDialog.type === 'delete' ? 'Retirer le membre ?' : (confirmDialog.member.status === 'disabled' ? 'Réactiver le compte ?' : 'Désactiver le compte ?')}
              </h3>
              <p className="text-xs text-[#8E9299] leading-relaxed">
                {confirmDialog.type === 'delete' 
                  ? `Voulez-vous vraiment retirer ${confirmDialog.member.name || confirmDialog.member.email} de votre boutique ?`
                  : `Voulez-vous vraiment ${confirmDialog.member.status === 'disabled' ? 'réactiver' : 'désactiver'} l'accès de ${confirmDialog.member.name || confirmDialog.member.email} ?`
                }
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setConfirmDialog(null)}
                className="px-5 py-3 rounded-2xl text-xs font-bold text-[#8E9299] hover:bg-[#F5F5F0] transition-colors"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={executeConfirmAction}
                className={`px-6 py-3 text-white rounded-2xl text-xs font-bold uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-md flex items-center gap-2 ${
                  confirmDialog.type === 'delete' ? 'bg-red-600 hover:bg-red-700' : 'bg-[#1A1A19] hover:bg-black'
                }`}
              >
                {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin font-bold" />}
                <span>Confirmer</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { TeamRoleManagement as TeamManagementScreen };
