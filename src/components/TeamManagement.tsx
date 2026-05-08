import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, addDoc, doc, setDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useOrganization } from '../hooks/useOrganization';
import { Users, UserPlus, Shield, Trash2, Loader2, Mail } from 'lucide-react';
import { cn } from '../lib/utils';
import { handleFirestoreError, OperationType } from '../lib/firebase';

const ROLES = [
  { id: 'cashier', label: 'Caissier', desc: 'Ventes et historique personnel' },
  { id: 'inventory_manager', label: 'Gestionnaire Stock', desc: 'Gestion produits et stocks' },
  { id: 'analyst', label: 'Analyste', desc: 'Rapports et statistiques' },
  { id: 'owner', label: 'Propriétaire', desc: 'Accès complet' }
];

const PERMISSIONS = [
  { id: 'canEditProducts', label: 'Modifier les produits', desc: 'Permettre de modifier le nom, code-barres...' },
  { id: 'canEditPrices', label: 'Modifier les prix', desc: 'Permettre de changer les prix d\'achat et vente' },
  { id: 'canDeleteProducts', label: 'Supprimer les produits', desc: 'Permettre de retirer des produits du catalogue' },
  { id: 'canManageCategories', label: 'Gérer les catégories', desc: 'Ajouter/Modifier/Supprimer des catégories' },
  { id: 'canViewReports', label: 'Voir les rapports', desc: 'Accès au tableau de bord et statistiques' }
];

export default function TeamManagement() {
  const { currentOrg } = useOrganization();
  const [members, setMembers] = useState<any[]>([]);
  const [roleConfigs, setRoleConfigs] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteData, setInviteData] = useState({ email: '', role: 'cashier', name: '' });
  const [submitting, setSubmitting] = useState(false);
  const [activeView, setActiveView] = useState<'members' | 'permissions'>('members');

  useEffect(() => {
    if (!currentOrg) return;

    const unsubMembers = onSnapshot(collection(db, 'organizations', currentOrg.id, 'members'), (snapshot) => {
      setMembers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    });

    const unsubConfigs = onSnapshot(collection(db, 'organizations', currentOrg.id, 'role_configs'), (snapshot) => {
      const configs: Record<string, any> = {};
      snapshot.docs.forEach(doc => {
        configs[doc.id] = doc.data();
      });
      setRoleConfigs(configs);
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

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrg || !inviteData.email) return;

    setSubmitting(true);
    try {
      // Find user by email
      const usersQ = query(collection(db, 'users'), where('email', '==', inviteData.email));
      const userSnap = await getDocs(usersQ);
      
      if (userSnap.empty) {
        alert("Utilisateur non trouvé. L'utilisateur doit s'être connecté au moins une fois à Caisse Pro.");
        setSubmitting(false);
        return;
      }

      const targetUser = userSnap.docs[0];
      const targetUserId = targetUser.id;

      // Check if already a member
      if (members.some(m => m.id === targetUserId)) {
        alert("Cet utilisateur est déjà membre de l'équipe.");
        setSubmitting(false);
        return;
      }

      await setDoc(doc(db, 'organizations', currentOrg.id, 'members', targetUserId), {
        userId: targetUserId,
        email: inviteData.email,
        name: inviteData.name || targetUser.data().name || 'Membre',
        role: inviteData.role,
        orgId: currentOrg.id,
        createdAt: new Date().toISOString()
      });

      setShowInvite(false);
      setInviteData({ email: '', role: 'cashier', name: '' });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'members');
    } finally {
      setSubmitting(false);
    }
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

  const removeMember = async (memberId: string) => {
    if (!currentOrg || !window.confirm("Supprimer ce membre ?")) return;
    try {
      await deleteDoc(doc(db, 'organizations', currentOrg.id, 'members', memberId));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'members');
    }
  };

  if (loading) return <Loader2 className="w-6 h-6 animate-spin mx-auto" />;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4 bg-[#F5F5F0] p-1 rounded-2xl">
          <button 
            onClick={() => setActiveView('members')}
            className={cn(
              "px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all",
              activeView === 'members' ? "bg-white text-[#5A5A40] shadow-sm" : "text-[#8E9299] hover:text-[#5A5A40]"
            )}
          >
            Membres
          </button>
          <button 
            onClick={() => setActiveView('permissions')}
            className={cn(
              "px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all",
              activeView === 'permissions' ? "bg-white text-[#5A5A40] shadow-sm" : "text-[#8E9299] hover:text-[#5A5A40]"
            )}
          >
            Autorisations
          </button>
        </div>
        
        {activeView === 'members' && (
          <button 
            onClick={() => setShowInvite(true)}
            className="flex items-center gap-2 px-4 py-2 bg-[#5A5A40] text-white rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-[#4A4A30] transition-all"
          >
            <UserPlus className="w-4 h-4" /> Ajouter
          </button>
        )}
      </div>

      <div className="bg-white rounded-[32px] border border-[#E6E6E6] overflow-hidden">
        {activeView === 'members' ? (
          <div className="divide-y divide-[#E6E6E6]">
            {members.map((member) => (
              <div key={member.id} className="p-6 flex items-center justify-between group">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#F5F5F0] flex items-center justify-center font-serif text-lg font-bold text-[#5A5A40]">
                    {member.name?.[0] || 'M'}
                  </div>
                  <div>
                    <p className="font-bold text-[#1A1A19]">{member.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Mail className="w-3 h-3 text-[#8E9299]" />
                      <span className="text-[10px] text-[#8E9299] font-medium">{member.email}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex flex-col items-end">
                    <select 
                      value={member.role}
                      onChange={(e) => updateRole(member.id, e.target.value)}
                      disabled={member.role === 'owner'}
                      className="text-[10px] font-bold uppercase tracking-widest border-none bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full focus:ring-0 cursor-pointer disabled:opacity-50 disabled:cursor-default"
                    >
                      {ROLES.map(r => (
                        <option key={r.id} value={r.id}>{r.label}</option>
                      ))}
                    </select>
                    <span className="text-[8px] text-[#8E9299] mt-1 italic">
                      {ROLES.find(r => r.id === member.role)?.desc}
                    </span>
                  </div>
                  
                  {member.role !== 'owner' && (
                    <button 
                      onClick={() => removeMember(member.id)}
                      className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F5F5F0]/50 border-b border-[#E6E6E6]">
                  <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-[#8E9299]">Permission</th>
                  {ROLES.filter(r => r.id !== 'owner').map(role => (
                    <th key={role.id} className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-[#8E9299] text-center">
                      {role.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E6E6]">
                {PERMISSIONS.map(perm => (
                  <tr key={perm.id} className="hover:bg-[#F5F5F0]/20 transition-all">
                    <td className="px-6 py-4">
                      <p className="text-xs font-bold text-[#1A1A19]">{perm.label}</p>
                      <p className="text-[10px] text-[#8E9299] italic">{perm.desc}</p>
                    </td>
                    {ROLES.filter(r => r.id !== 'owner').map(role => {
                      const isAllowed = roleConfigs[role.id]?.[perm.id] ?? (
                        role.id === 'inventory_manager' ? (perm.id !== 'canViewReports') :
                        role.id === 'cashier' ? false :
                        role.id === 'analyst' ? (perm.id === 'canViewReports') : false
                      );
                      return (
                        <td key={role.id} className="px-6 py-4 text-center">
                          <button
                            onClick={() => togglePermission(role.id, perm.id)}
                            className={cn(
                              "w-10 h-5 rounded-full transition-all relative",
                              isAllowed ? "bg-[#5A5A40]" : "bg-[#E6E6E6]"
                            )}
                          >
                            <div className={cn(
                              "absolute top-1 w-3 h-3 rounded-full bg-white transition-all",
                              isAllowed ? "left-6" : "left-1"
                            )} />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="p-6 bg-[#F5F5F0]/30">
              <p className="text-xs text-[#8E9299] italic">
                Note: Le rôle <strong>Propriétaire</strong> conserve toujours l'accès complet et ne peut pas être restreint.
              </p>
            </div>
          </div>
        )}
      </div>

      {showInvite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-[40px] p-8 w-full max-w-md animate-in zoom-in-95 duration-200">
            <h3 className="text-2xl font-serif font-bold text-[#1A1A19] mb-6">Ajouter un membre</h3>
            <form onSubmit={handleInvite} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-2">Email de l'utilisateur</label>
                <input 
                  required
                  type="email"
                  value={inviteData.email}
                  onChange={e => setInviteData({...inviteData, email: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl bg-[#F5F5F0] border-none text-sm"
                  placeholder="exemple@email.com"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-2">Nom (facultatif)</label>
                <input 
                  value={inviteData.name}
                  onChange={e => setInviteData({...inviteData, name: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl bg-[#F5F5F0] border-none text-sm"
                  placeholder="Nom complet"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-2">Rôle</label>
                <div className="grid grid-cols-1 gap-2">
                  {ROLES.filter(r => r.id !== 'owner').map(r => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setInviteData({...inviteData, role: r.id})}
                      className={cn(
                        "p-4 rounded-2xl border text-left transition-all",
                        inviteData.role === r.id 
                          ? "border-[#5A5A40] bg-[#5A5A40]/5" 
                          : "border-[#E6E6E6] hover:border-[#8E9299]"
                      )}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-bold uppercase tracking-widest">{r.label}</span>
                        {inviteData.role === r.id && <Shield className="w-4 h-4 text-[#5A5A40]" />}
                      </div>
                      <p className="text-xs text-[#8E9299]">{r.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button 
                  type="button"
                  onClick={() => setShowInvite(false)}
                  className="flex-1 py-4 rounded-2xl text-[10px] font-bold uppercase tracking-widest text-[#8E9299] hover:bg-[#F5F5F0] transition-all"
                >
                  Annuler
                </button>
                <button 
                  disabled={submitting}
                  className="flex-1 py-4 bg-[#5A5A40] text-white rounded-2xl text-[10px] font-bold uppercase tracking-widest hover:bg-[#4A4A30] transition-all flex items-center justify-center gap-2"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Confirmer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
