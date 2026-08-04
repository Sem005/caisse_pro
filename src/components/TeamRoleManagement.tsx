import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, setDoc, updateDoc, deleteDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { useAuth } from '../hooks/useAuth';
import { isManagerOrOwner } from '../lib/permissions';
import { Users, UserPlus, Shield, Key, Trash2, Edit2, Check, X, Loader2, Mail, UserCheck, Lock } from 'lucide-react';
import { toast } from 'sonner';

export default function TeamRoleManagement() {
  const { currentOrg, userRole } = useOrganization();
  const { user } = useAuth();
  const isManager = isManagerOrOwner(userRole);

  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<any | null>(null);

  const [form, setForm] = useState({
    name: '',
    email: '',
    role: 'CASHIER', // CASHIER or MANAGER
    pinCode: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!currentOrg) return;

    const q = collection(db, 'organizations', currentOrg.id, 'members');
    const unsubscribe = onSnapshot(q, (snap) => {
      const list: any[] = [];
      snap.forEach(d => {
        list.push({ id: d.id, ...d.data() });
      });
      setMembers(list);
      setLoading(false);
    }, (error) => {
      console.warn("Notice loading members:", error?.message || error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentOrg]);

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
      
      if (editingMember) {
        // Update member
        const memberRef = doc(db, 'organizations', currentOrg.id, 'members', editingMember.id);
        await updateDoc(memberRef, {
          name: form.name.trim(),
          role: targetRole,
          pinCode: form.pinCode.trim() || null,
          updatedAt: serverTimestamp()
        });

        // Audit Log
        await addDoc(collection(db, 'organizations', currentOrg.id, 'audit_logs'), {
          orgId: currentOrg.id,
          action: 'ROLE_CHANGE',
          userId: user?.uid || '',
          userEmail: user?.email || '',
          userName: user?.displayName || 'Gérant',
          userRole: userRole || 'MANAGER',
          details: `Mise à jour rôle membre ${form.name}: ${editingMember.role} -> ${targetRole}`,
          createdAt: serverTimestamp()
        });

        toast.success("Membre de l'équipe mis à jour avec succès !");
      } else {
        // Add new member (using email or synthetic id if new account)
        const memberId = form.email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
        const memberRef = doc(db, 'organizations', currentOrg.id, 'members', memberId);

        await setDoc(memberRef, {
          orgId: currentOrg.id,
          userId: memberId,
          email: form.email.trim().toLowerCase(),
          name: form.name.trim(),
          role: targetRole,
          pinCode: form.pinCode.trim() || null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });

        // Audit Log
        await addDoc(collection(db, 'organizations', currentOrg.id, 'audit_logs'), {
          orgId: currentOrg.id,
          action: 'ROLE_CHANGE',
          userId: user?.uid || '',
          userEmail: user?.email || '',
          userName: user?.displayName || 'Gérant',
          userRole: userRole || 'MANAGER',
          details: `Nouveau membre ajouté à l'équipe ${form.name} (${form.email}) avec le rôle ${targetRole.toUpperCase()}`,
          createdAt: serverTimestamp()
        });

        toast.success("Nouveau membre ajouté à l'équipe !");
      }

      setIsModalOpen(false);
    } catch (error: any) {
      handleFirestoreError(error, OperationType.WRITE, 'members');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteMember = async (memberId: string, memberName: string) => {
    if (!currentOrg || !window.confirm(`Voulez-vous vraiment retirer ${memberName} de l'équipe ?`)) return;

    try {
      await deleteDoc(doc(db, 'organizations', currentOrg.id, 'members', memberId));

      await addDoc(collection(db, 'organizations', currentOrg.id, 'audit_logs'), {
        orgId: currentOrg.id,
        action: 'ROLE_CHANGE',
        userId: user?.uid || '',
        userEmail: user?.email || '',
        userName: user?.displayName || 'Gérant',
        userRole: userRole || 'MANAGER',
        details: `Membre ${memberName} retiré de l'équipe`,
        createdAt: serverTimestamp()
      });

      toast.success("Membre retiré de l'équipe.");
    } catch (error: any) {
      handleFirestoreError(error, OperationType.DELETE, 'members');
    }
  };

  if (!isManager) return null;

  return (
    <div className="bg-white p-8 sm:p-10 rounded-[40px] border border-[#E6E6E6] shadow-xl shadow-black/[0.02] space-y-8 relative overflow-hidden mt-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#F5F5F0]">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#5A5A40] flex items-center justify-center text-white shadow-lg shadow-[#5A5A40]/20">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-serif font-bold text-[#1A1A19]">Gestion des Rôles & Permissions</h3>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">Séparation stricte Caisse / Gestion de Stock</p>
          </div>
        </div>

        <button
          onClick={handleOpenAdd}
          className="flex items-center gap-2 bg-[#5A5A40] text-white px-5 py-3 rounded-2xl text-[11px] font-bold uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-lg shadow-[#5A5A40]/20"
        >
          <UserPlus className="w-4 h-4" />
          <span>Ajouter un Collaborateur</span>
        </button>
      </div>

      {/* Members List */}
      {loading ? (
        <div className="py-12 flex justify-center items-center">
          <Loader2 className="w-6 h-6 text-[#5A5A40] animate-spin" />
        </div>
      ) : members.length === 0 ? (
        <div className="p-8 text-center bg-[#F5F5F0]/50 rounded-2xl border border-dashed border-[#E6E6E6]">
          <p className="text-sm text-[#8E9299] font-medium">
            Aucun membre d'équipe enregistré. Vous êtes actuellement le seul administrateur.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {members.map((m) => {
            const roleUpper = (m.role || 'CASHIER').toUpperCase();
            const isCashierRole = roleUpper === 'CASHIER' || roleUpper === 'VENDEUR';
            return (
              <div
                key={m.id}
                className="p-5 rounded-2xl bg-[#F8F8F6] border border-[#E6E6E6] flex items-center justify-between gap-4 hover:border-[#5A5A40]/30 transition-all shadow-sm"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                    isCashierRole ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                  }`}>
                    {isCashierRole ? <Lock className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-[#1A1A19] truncate">{m.name || 'Collaborateur'}</h4>
                    <p className="text-[11px] text-[#8E9299] truncate">{m.email}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                        isCashierRole ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                      }`}>
                        {isCashierRole ? 'Caissier (CASHIER)' : 'Gérant (MANAGER)'}
                      </span>
                      {m.pinCode && (
                        <span className="text-[9px] text-stone-500 font-mono font-bold flex items-center gap-1">
                          <Key className="w-3 h-3 text-[#5A5A40]" /> PIN configuré
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => handleOpenEdit(m)}
                    className="p-2 hover:bg-white text-[#5A5A40] rounded-xl transition-colors shadow-sm"
                    title="Modifier le rôle / PIN"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteMember(m.id, m.name || m.email)}
                    className="p-2 hover:bg-red-50 text-red-500 rounded-xl transition-colors"
                    title="Supprimer du compte"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
                  {editingMember ? 'Modifier le Rôle du Membre' : 'Ajouter un Collaborateur'}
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
                  Nom Complet
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="ex: Amina Diallo"
                  className="w-full px-4 py-3 rounded-xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40]/20 font-bold text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1.5">
                  Adresse E-mail
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
                  <input
                    type="email"
                    required
                    disabled={!!editingMember}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="amina@boutique.com"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40]/20 font-bold text-sm outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1.5">
                  Rôle & Droits d'Accès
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
                    <p className="text-[10px] text-[#8E9299] leading-tight">Ventes POS uniquement. Stock non modifiable.</p>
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
                    <p className="text-[10px] text-[#8E9299] leading-tight">Gestion des stocks, prix, rapports complets.</p>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-[#8E9299] mb-1.5">
                  Code PIN Employé (4 chiffres) — Optionnel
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
                  <span>Enregistrer</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
