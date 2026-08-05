import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, setDoc, updateDoc, deleteDoc, addDoc, getDocs, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { useAuth } from '../hooks/useAuth';
import { isManagerOrOwner } from '../lib/permissions';
import { Users, UserPlus, Shield, Key, Trash2, Edit2, Check, X, Loader2, Mail, UserCheck, Lock, Power, RefreshCw, ShoppingBag, History, Copy, Clock, CheckCircle2, XCircle, Store } from 'lucide-react';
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
  const [generatingCode, setGeneratingCode] = useState(false);
  const [durationDays, setDurationDays] = useState(7);
  const [copied, setCopied] = useState(false);
  const [quickEmailInput, setQuickEmailInput] = useState('semkolawole604@gmail.com');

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
    role: 'CASHIER', // CASHIER or MANAGER
    pinCode: '',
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
            pinCode: u.pinCode || null,
            createdAt: u.createdAt,
            updatedAt: u.updatedAt
          });
        } else {
          const existing = merged.get(key);
          merged.set(key, {
            ...existing,
            status: existing.status || u.status || 'pending',
            pinCode: existing.pinCode || u.pinCode || null,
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

      // Always save directly from client SDK using user's authenticated token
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
      console.error("Generate join code error:", err);
      toast.error(err.message || "Erreur lors de la génération du code.");
    } finally {
      setGeneratingCode(false);
    }
  };

  const handleCopyCode = () => {
    if (!storeDetails?.joinCode) return;
    navigator.clipboard.writeText(storeDetails.joinCode);
    setCopied(true);
    toast.success("Code boutique copié dans le presse-papier !");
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

      await fetch('/api/store/approve-cashier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: currentOrg.id, memberId: member.id, managerUid: user?.uid })
      }).catch(() => {});

      await addDoc(collection(db, 'organizations', currentOrg.id, 'audit_logs'), {
        orgId: currentOrg.id,
        storeId: currentOrg.id,
        action: 'CASHIER_APPROVAL',
        userId: user?.uid || '',
        userEmail: user?.email || '',
        userName: user?.displayName || 'Gérant',
        details: `Demande caissier approuvée pour ${member.name || member.email}`,
        createdAt: serverTimestamp()
      });

      toast.success(`Caissier ${member.name || member.email} approuvé avec succès !`);
    } catch (err: any) {
      toast.error("Erreur lors de l'approbation du caissier.");
    }
  };

  const handleRejectCashier = async (member: any) => {
    if (!currentOrg?.id) return;
    try {
      const memberRef = doc(db, 'organizations', currentOrg.id, 'members', member.id);
      await setDoc(memberRef, {
        status: 'rejected',
        updatedAt: serverTimestamp()
      }, { merge: true });

      const targetUid = member.userId || member.id;
      const userRef = doc(db, 'users', targetUid);
      await setDoc(userRef, {
        status: 'rejected',
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(() => {});

      await fetch('/api/store/reject-cashier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId: currentOrg.id, memberId: member.id, managerUid: user?.uid })
      }).catch(() => {});

      await addDoc(collection(db, 'organizations', currentOrg.id, 'audit_logs'), {
        orgId: currentOrg.id,
        storeId: currentOrg.id,
        action: 'CASHIER_REJECTION',
        userId: user?.uid || '',
        userEmail: user?.email || '',
        userName: user?.displayName || 'Gérant',
        details: `Demande caissier refusée pour ${member.name || member.email}`,
        createdAt: serverTimestamp()
      });

      toast.info(`La demande de ${member.name || member.email} a été refusée.`);
    } catch (err: any) {
      toast.error("Erreur lors du refus de la demande.");
    }
  };

  const handleQuickAssignCashier = async (emailToAssign: string) => {
    if (!currentOrg?.id) {
      toast.error("Aucune boutique sélectionnée.");
      return;
    }
    const cleanEmail = emailToAssign.trim().toLowerCase();
    if (!cleanEmail) {
      toast.error("Saisissez une adresse email valide.");
      return;
    }

    try {
      const emailMemberId = cleanEmail.replace(/[^a-z0-9]/g, '_');
      
      // Update store member doc by email key
      const memberRef = doc(db, 'organizations', currentOrg.id, 'members', emailMemberId);
      await setDoc(memberRef, {
        orgId: currentOrg.id,
        storeId: currentOrg.id,
        userId: emailMemberId,
        email: cleanEmail,
        name: cleanEmail.split('@')[0],
        role: 'cashier',
        status: 'active',
        updatedAt: serverTimestamp()
      }, { merge: true });

      // Update users collection by email key
      const userDocRef = doc(db, 'users', emailMemberId);
      await setDoc(userDocRef, {
        uid: emailMemberId,
        email: cleanEmail,
        role: 'CASHIER',
        storeId: currentOrg.id,
        currentOrgId: currentOrg.id,
        status: 'active',
        updatedAt: serverTimestamp()
      }, { merge: true });

      // Search if a user document exists with this email directly
      const q = query(collection(db, 'users'), where('email', '==', cleanEmail));
      const querySnap = await getDocs(q);
      for (const uDoc of querySnap.docs) {
        await setDoc(uDoc.ref, {
          role: 'CASHIER',
          storeId: currentOrg.id,
          currentOrgId: currentOrg.id,
          status: 'active',
          updatedAt: serverTimestamp()
        }, { merge: true });

        // Also add member doc under user's actual UID
        const uidMemberRef = doc(db, 'organizations', currentOrg.id, 'members', uDoc.id);
        await setDoc(uidMemberRef, {
          orgId: currentOrg.id,
          storeId: currentOrg.id,
          userId: uDoc.id,
          email: cleanEmail,
          role: 'cashier',
          status: 'active',
          updatedAt: serverTimestamp()
        }, { merge: true });
      }

      toast.success(`Rôle Caissier (CASHIER) attribué avec succès à ${cleanEmail} !`);
    } catch (err: any) {
      console.error("Erreur d'attribution directe :", err);
      toast.error("Erreur lors de l'attribution du rôle : " + (err?.message || err));
    }
  };

  const handleOpenAdd = () => {
    setEditingMember(null);
    setForm({ name: '', email: '', role: 'CASHIER', pinCode: '' });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (m: any) => {
    setEditingMember(m);
    setForm({
      name: m.name || '',
      email: m.email || '',
      role: (m.role || 'CASHIER').toUpperCase(),
      pinCode: m.pinCode || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrg || !form.name.trim() || !form.email.trim()) {
      toast.error("Veuillez remplir le nom et l'adresse email.");
      return;
    }

    setSubmitting(true);
    try {
      const targetRole = form.role.toLowerCase(); // 'cashier' or 'manager' or 'owner'
      const cleanEmail = form.email.trim().toLowerCase();
      
      if (editingMember) {
        // Update member document safely with setDoc merge
        const memberRef = doc(db, 'organizations', currentOrg.id, 'members', editingMember.id);
        await setDoc(memberRef, {
          name: form.name.trim(),
          role: targetRole,
          pinCode: form.pinCode.trim() || null,
          updatedAt: serverTimestamp()
        }, { merge: true });

        if (editingMember.userId && editingMember.userId !== editingMember.id) {
          const userMemberRef = doc(db, 'organizations', currentOrg.id, 'members', editingMember.userId);
          await setDoc(userMemberRef, {
            name: form.name.trim(),
            role: targetRole,
            pinCode: form.pinCode.trim() || null,
            updatedAt: serverTimestamp()
          }, { merge: true }).catch(() => {});
        }

        // Audit Log
        await addDoc(collection(db, 'organizations', currentOrg.id, 'audit_logs'), {
          orgId: currentOrg.id,
          storeId: currentOrg.id,
          action: 'ROLE_CHANGE',
          userId: user?.uid || '',
          userEmail: user?.email || '',
          userName: user?.displayName || 'Gérant',
          userRole: userRole || 'MANAGER',
          details: `Mise à jour du membre ${form.name}: rôle=${targetRole}`,
          createdAt: serverTimestamp()
        });

        toast.success("Membre de l'équipe mis à jour avec succès !");
      } else {
        // Call Backend API to invite & create cashier
        try {
          await fetch('/api/team/invite-cashier', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: cleanEmail,
              name: form.name.trim(),
              role: form.role,
              storeId: currentOrg.id,
              pinCode: form.pinCode.trim() || null,
              managerUid: user?.uid,
              managerEmail: user?.email,
              orgName: currentOrg.name
            })
          });
        } catch (apiErr) {
          console.warn("API invite-cashier warning:", apiErr);
        }

        // Add member document in store subcollection
        const memberId = cleanEmail.replace(/[^a-z0-9]/g, '_');
        const memberRef = doc(db, 'organizations', currentOrg.id, 'members', memberId);

        await setDoc(memberRef, {
          orgId: currentOrg.id,
          storeId: currentOrg.id,
          userId: memberId,
          email: cleanEmail,
          name: form.name.trim(),
          role: targetRole,
          status: 'active',
          pinCode: form.pinCode.trim() || null,
          createdBy: user?.uid || '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });

        // Also ensure user document exists / updated with storeId & status
        const userRef = doc(db, 'users', memberId);
        await setDoc(userRef, {
          uid: memberId,
          email: cleanEmail,
          displayName: form.name.trim(),
          role: form.role === 'MANAGER' ? 'MANAGER' : 'CASHIER',
          storeId: currentOrg.id,
          currentOrgId: currentOrg.id,
          createdBy: user?.uid || '',
          status: 'active',
          pinCode: form.pinCode.trim() || null,
          updatedAt: serverTimestamp()
        }, { merge: true });

        // Audit Log
        await addDoc(collection(db, 'organizations', currentOrg.id, 'audit_logs'), {
          orgId: currentOrg.id,
          storeId: currentOrg.id,
          action: 'ROLE_CHANGE',
          userId: user?.uid || '',
          userEmail: user?.email || '',
          userName: user?.displayName || 'Gérant',
          userRole: userRole || 'MANAGER',
          details: `Nouveau caissier/collaborateur ajouté: ${form.name} (${cleanEmail})`,
          createdAt: serverTimestamp()
        });

        toast.success(`Collaborateur ${form.name} rattaché à la boutique !`);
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

        fetch('/api/team/disable-cashier', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ memberId: member.id, storeId: currentOrg.id, status: newStatus })
        }).catch(() => {});

        toast.success(`Compte ${member.name || member.email} ${newStatus === 'disabled' ? 'désactivé' : 'réactivé'} !`);
      } else if (type === 'delete') {
        const memberId = member.id;
        const targetUserId = member.userId || member.id;

        // Delete from store members subcollection
        await deleteDoc(doc(db, 'organizations', currentOrg.id, 'members', memberId)).catch(() => {});
        if (targetUserId && targetUserId !== memberId) {
          await deleteDoc(doc(db, 'organizations', currentOrg.id, 'members', targetUserId)).catch(() => {});
        }

        // Clear storeId and mark as removed in global users collection
        if (targetUserId) {
          const userRef = doc(db, 'users', targetUserId);
          await setDoc(userRef, {
            storeId: null,
            storeName: null,
            status: 'removed',
            updatedAt: serverTimestamp()
          }, { merge: true }).catch(() => {});
        }

        // Call backend API to clean up server-side and reset claims
        fetch('/api/team/remove-cashier', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ memberId, userId: targetUserId, storeId: currentOrg.id })
        }).catch(() => {});

        await addDoc(collection(db, 'organizations', currentOrg.id, 'audit_logs'), {
          orgId: currentOrg.id,
          storeId: currentOrg.id,
          action: 'ROLE_CHANGE',
          userId: user?.uid || '',
          userEmail: user?.email || '',
          userName: user?.displayName || 'Gérant',
          userRole: userRole || 'MANAGER',
          details: `Membre ${member.name || member.email} retiré de la boutique`,
          createdAt: serverTimestamp()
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
      toast.error(error.message || "Erreur lors de l'envoi de la réinitialisation.");
    }
  };

  if (!isManager) return null;

  const pendingMembers = members.filter(m => m.status === 'pending');
  const activeOrDisabledMembers = members.filter(m => m.status !== 'pending');

  const codeExpiresDate = storeDetails?.joinCodeExpiresAt 
    ? new Date(typeof storeDetails.joinCodeExpiresAt === 'number' ? storeDetails.joinCodeExpiresAt : storeDetails.joinCodeExpiresAt.toMillis ? storeDetails.joinCodeExpiresAt.toMillis() : Date.now())
    : null;

  const isCodeExpired = codeExpiresDate ? Date.now() > codeExpiresDate.getTime() : false;

  return (
    <div className="bg-white p-8 sm:p-10 rounded-[40px] border border-[#E6E6E6] shadow-xl shadow-black/[0.02] space-y-8 relative overflow-hidden mt-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#F5F5F0]">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#5A5A40] flex items-center justify-center text-white shadow-lg shadow-[#5A5A40]/20">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-serif font-bold text-[#1A1A19]">Gestion de l'Équipe & Code Boutique</h3>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">Rattachement par Code & Validation Gérant</p>
          </div>
        </div>

        <button
          onClick={handleOpenAdd}
          className="flex items-center gap-2 bg-stone-100 text-stone-700 px-4 py-2.5 rounded-2xl text-[10px] font-bold uppercase tracking-widest hover:bg-stone-200 transition-all border border-stone-200"
        >
          <UserPlus className="w-4 h-4" />
          <span>Ajout Manuel</span>
        </button>
      </div>

      {/* STORE JOIN CODE SECTION */}
      <div className="p-6 bg-amber-50/60 rounded-3xl border border-amber-200/80 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-md">
              <Key className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-base font-bold text-amber-950 font-serif">Code de Rattachement Boutique</h4>
              <p className="text-xs text-amber-800">Donnez ce code unique aux futurs caissiers pour qu'ils s'inscrivent.</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value))}
              className="px-3 py-2 bg-white rounded-xl text-xs font-bold text-amber-900 border border-amber-300 outline-none"
            >
              <option value={1}>Valide 24 Heures</option>
              <option value={3}>Valide 3 Jours</option>
              <option value={7}>Valide 7 Jours</option>
              <option value={30}>Valide 30 Jours</option>
            </select>

            <button
              onClick={() => handleGenerateJoinCode(durationDays)}
              disabled={generatingCode}
              className="px-4 py-2 bg-amber-900 hover:bg-black text-white rounded-xl text-xs font-bold uppercase tracking-widest transition-all flex items-center gap-2 shadow-md disabled:opacity-50"
            >
              {generatingCode ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>{storeDetails?.joinCode ? "Régénérer" : "Générer Code"}</span>
            </button>
          </div>
        </div>

        {storeDetails?.joinCode ? (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-amber-200 shadow-sm">
            <div className="flex items-center gap-4">
              <span className="text-2xl font-mono font-black text-amber-950 tracking-wider bg-amber-100/60 px-4 py-2 rounded-xl border border-amber-300/60">
                {storeDetails.joinCode}
              </span>
              <div>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                  isCodeExpired ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  <Clock className="w-3 h-3" />
                  {isCodeExpired 
                    ? 'Code Expiré - Régénérez-le' 
                    : `Expire le ${codeExpiresDate?.toLocaleDateString('fr-FR')} à ${codeExpiresDate?.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`}
                </span>
              </div>
            </div>

            <button
              onClick={handleCopyCode}
              className="w-full sm:w-auto px-5 py-2.5 bg-amber-100 hover:bg-amber-200 text-amber-950 rounded-xl text-xs font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? "Copié !" : "Copier le Code"}</span>
            </button>
          </div>
        ) : (
          <div className="text-center py-4 bg-white/60 rounded-2xl border border-amber-200">
            <p className="text-xs text-amber-800 font-medium">Aucun code boutique actif. Cliquez sur "Générer Code" pour autoriser de nouveaux caissiers à s'inscrire.</p>
          </div>
        )}
      </div>

      {/* QUICK ROLE ASSIGNMENT TOOL */}
      <div className="p-6 bg-slate-50 rounded-3xl border border-slate-200/80 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-800 text-white flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 font-serif">Attribution Rapide du Rôle Caissier</h4>
            <p className="text-xs text-slate-500">Forcer l'attribution du rôle Caissier (CASHIER) sur un compte utilisateur spécifique.</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
          <div className="relative flex-1 w-full">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="email"
              value={quickEmailInput}
              onChange={(e) => setQuickEmailInput(e.target.value)}
              placeholder="ex: semkolawole604@gmail.com"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-300 font-bold text-xs outline-none focus:border-slate-800"
            />
          </div>
          <button
            onClick={() => handleQuickAssignCashier(quickEmailInput)}
            className="w-full sm:w-auto px-5 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2 shrink-0 shadow-md"
          >
            <Shield className="w-4 h-4 text-emerald-400" />
            <span>Attribuer le Rôle Caissier</span>
          </button>
        </div>
      </div>

      {/* PENDING APPROVAL REQUESTS SECTION */}
      {pendingMembers.length > 0 && (
        <div className="p-6 bg-amber-50/40 rounded-3xl border border-amber-200 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Clock className="w-5 h-5 text-amber-600" />
              <h4 className="text-base font-bold text-stone-900 font-serif">
                Demandes de Rattachement en Attente ({pendingMembers.length})
              </h4>
            </div>
            <span className="px-3 py-1 bg-amber-200 text-amber-900 rounded-full text-[10px] font-bold uppercase tracking-wider">
              Action requise
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingMembers.map((m) => (
              <div key={m.id} className="bg-white p-5 rounded-2xl border border-amber-300 shadow-sm space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h5 className="text-sm font-bold text-stone-900">{m.name || 'Caissier'}</h5>
                    <p className="text-xs text-stone-500">{m.email}</p>
                    {m.createdAt && (
                      <p className="text-[10px] text-stone-400 mt-1">
                        Inscrit le {new Date(m.createdAt.toMillis ? m.createdAt.toMillis() : Date.now()).toLocaleDateString('fr-FR')}
                      </p>
                    )}
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-black uppercase tracking-wider">
                    En attente
                  </span>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-stone-100">
                  <button
                    onClick={() => handleApproveCashier(m)}
                    className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approuver</span>
                  </button>

                  <button
                    onClick={() => handleRejectCashier(m)}
                    className="flex-1 py-2.5 bg-red-100 hover:bg-red-200 text-red-700 rounded-xl text-xs font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-1.5"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Refuser</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ACTIVE TEAM MEMBERS LIST */}
      <div className="space-y-4">
        <h4 className="text-base font-bold text-stone-900 font-serif">Membres Actifs de l'Équipe</h4>

        {loading ? (
          <div className="py-12 flex justify-center items-center">
            <Loader2 className="w-6 h-6 text-[#5A5A40] animate-spin" />
          </div>
        ) : activeOrDisabledMembers.length === 0 ? (
          <div className="p-8 text-center bg-[#F5F5F0]/50 rounded-2xl border border-dashed border-[#E6E6E6]">
            <p className="text-sm text-[#8E9299] font-medium">
              Aucun autre membre actif pour le moment.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeOrDisabledMembers.map((m) => {
            const roleUpper = (m.role || 'CASHIER').toUpperCase();
            const isCashierRole = roleUpper === 'CASHIER' || roleUpper === 'VENDEUR';
            const isDisabled = m.status === 'disabled';

            return (
              <div
                key={m.id}
                className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 transition-all shadow-sm ${
                  isDisabled ? 'bg-red-50/40 border-red-200 opacity-80' : 'bg-[#F8F8F6] border-[#E6E6E6] hover:border-[#5A5A40]/30'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                      isDisabled 
                        ? 'bg-red-100 text-red-700' 
                        : (isCashierRole ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800')
                    }`}>
                      {isDisabled ? <Power className="w-5 h-5" /> : (isCashierRole ? <Lock className="w-5 h-5" /> : <Shield className="w-5 h-5" />)}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-[#1A1A19] truncate">{m.name || 'Collaborateur'}</h4>
                      <p className="text-[11px] text-[#8E9299] truncate">{m.email}</p>
                      
                      <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                          isCashierRole ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                        }`}>
                          {isCashierRole ? 'Caissier' : 'Gérant'}
                        </span>

                        <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                          isDisabled ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {isDisabled ? 'DÉSACTIVÉ' : 'ACTIF'}
                        </span>

                        {m.pinCode && (
                          <span className="text-[9px] text-stone-500 font-mono font-bold flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-stone-200">
                            <Key className="w-3 h-3 text-[#5A5A40]" /> PIN: ****
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleToggleStatus(m)}
                      className={`p-2 rounded-xl transition-colors shadow-sm ${
                        isDisabled ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-red-100 text-red-700 hover:bg-red-200'
                      }`}
                      title={isDisabled ? "Réactiver le caissier" : "Désactiver le caissier"}
                    >
                      <Power className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleOpenEdit(m)}
                      className="p-2 bg-white hover:bg-stone-50 text-[#5A5A40] rounded-xl transition-colors shadow-sm"
                      title="Modifier le rôle / PIN"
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
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E6E6E6]/60 flex items-center justify-between text-[10px] text-[#8E9299]">
                  <button
                    onClick={() => handleResetPassword(m.email)}
                    className="flex items-center gap-1 text-[#5A5A40] hover:underline font-bold"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Réinitialiser Mot de passe</span>
                  </button>

                  <button
                    onClick={() => navigate('/sales')}
                    className="flex items-center gap-1 text-stone-600 hover:text-stone-900 font-bold"
                  >
                    <History className="w-3 h-3" />
                    <span>Historique Ventes</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>

      {/* Modal Add/Edit Member */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="max-w-md w-full bg-white rounded-[2.5rem] p-8 shadow-2xl border border-[#E6E6E6] space-y-6 relative overflow-hidden">
            <div className="flex items-center justify-between pb-4 border-b border-[#F5F5F0]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#5A5A40]/10 text-[#5A5A40] flex items-center justify-center">
                  <UserCheck className="w-5 h-5" />
                </div>
                <h3 className="font-serif font-bold text-lg text-[#1A1A19]">
                  {editingMember ? 'Modifier le Caissier' : 'Inviter / Créer un Caissier'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-[#8E9299] hover:text-[#1A1A19] rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1.5">
                  Nom Complet du Caissier
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="ex: Moussa Traoré"
                  className="w-full px-4 py-3 rounded-xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40]/20 font-bold text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1.5">
                  Adresse E-mail du Caissier
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
                  <input
                    type="email"
                    required
                    disabled={!!editingMember}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="moussa@boutique.com"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40]/20 font-bold text-sm outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1.5">
                  Rôle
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
                    <p className="text-[10px] text-[#8E9299] leading-tight">Accès Caisse POS uniquement.</p>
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
                      <span className="font-bold text-xs text-[#1A1A19]">Gérant Secondaire</span>
                      <Shield className="w-3.5 h-3.5 text-emerald-600" />
                    </div>
                    <p className="text-[10px] text-[#8E9299] leading-tight">Accès complet aux stocks et ventes.</p>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1.5">
                  Code PIN Caisse (4 chiffres) — Optionnel
                </label>
                <div className="relative">
                  <Key className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
                  <input
                    type="password"
                    maxLength={4}
                    value={form.pinCode}
                    onChange={(e) => setForm({ ...form, pinCode: e.target.value.replace(/\D/g, '') })}
                    placeholder="1234"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40]/20 font-mono font-bold text-sm tracking-widest outline-none"
                  />
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-3 rounded-xl text-xs font-bold text-[#8E9299] hover:bg-[#F5F5F0] transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-3 bg-[#5A5A40] text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-md disabled:opacity-50 flex items-center gap-2"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Inviter & Enregistrer</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Toggle & Delete */}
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
                {confirmDialog.type === 'delete' ? 'Retirer le collaborateur ?' : (confirmDialog.member.status === 'disabled' ? 'Réactiver le compte ?' : 'Désactiver le compte ?')}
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
                className="px-5 py-3 rounded-xl text-xs font-bold text-[#8E9299] hover:bg-[#F5F5F0] transition-colors"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={executeConfirmAction}
                className={`px-6 py-3 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-md flex items-center gap-2 ${
                  confirmDialog.type === 'delete' ? 'bg-red-600 hover:bg-red-700' : 'bg-[#5A5A40] hover:bg-black'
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
