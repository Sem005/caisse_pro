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

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrg || !inviteData.email) return;

    setSubmitting(true);
    try {
      const usersQ = query(collection(db, 'users'), where('email', '==', inviteData.email));
      const userSnap = await getDocs(usersQ);
      
      if (userSnap.empty) {
        alert("Utilisateur non trouvé. L'utilisateur doit s'être connecté au moins une fois à Caisse Pro.");
        setSubmitting(false);
        return;
      }

      const targetUser = userSnap.docs[0];
      const targetUserId = targetUser.id;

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

  if (loading) return (
    <div className="flex flex-col items-center justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-[#5A5A40] mb-4" />
      <p className="text-xs text-[#8E9299] uppercase tracking-widest font-bold">Chargement de l'équipe...</p>
    </div>
  );

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-2 bg-[#F5F5F0] p-1.5 rounded-2xl border border-[#E6E6E6]">
          <button 
            onClick={() => setActiveView('members')}
            className={cn(
              "px-6 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-[0.2em] transition-all",
              activeView === 'members' 
                ? "bg-white text-[#1A1A19] shadow-md shadow-black/5" 
                : "text-[#8E9299] hover:text-[#5A5A40]"
            )}
          >
            Membres
          </button>
          <button 
            onClick={() => setActiveView('permissions')}
            className={cn(
              "px-6 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-[0.2em] transition-all",
              activeView === 'permissions' 
                ? "bg-white text-[#1A1A19] shadow-md shadow-black/5" 
                : "text-[#8E9299] hover:text-[#5A5A40]"
            )}
          >
            Autorisations
          </button>
        </div>
        
        {activeView === 'members' && (
          <button 
            onClick={() => setShowInvite(true)}
            className="flex items-center gap-3 px-6 py-3 bg-[#1A1A19] text-white rounded-2xl text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black transition-all shadow-xl shadow-black/10 active:scale-95 group"
          >
            <UserPlus className="w-4 h-4 transition-transform group-hover:scale-110" /> 
            Inviter un membre
          </button>
        )}
      </div>

      <div className="bg-white rounded-[40px] border border-[#E6E6E6] overflow-hidden shadow-2xl shadow-black/5">
        {activeView === 'members' ? (
          <div className="divide-y divide-[#F5F5F0]">
            {members.length === 0 ? (
              <div className="p-20 text-center">
                <Users className="w-12 h-12 text-[#E6E6E6] mx-auto mb-4" />
                <p className="text-sm font-bold text-[#1A1A19]">Aucun membre d'équipe</p>
                <p className="text-[10px] text-[#8E9299] uppercase tracking-widest mt-1">Commencez par inviter vos collaborateurs</p>
              </div>
            ) : (
              members.map((member) => (
                <div key={member.id} className="p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 group hover:bg-[#F5F5F0]/20 transition-colors">
                  <div className="flex items-center gap-5">
                    <div className="w-14 h-14 rounded-2xl bg-white border border-[#E6E6E6] flex items-center justify-center font-serif text-xl font-bold text-[#5A5A40] shadow-sm transform transition-transform group-hover:scale-110">
                      {member.name?.[0] || 'M'}
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <p className="font-serif font-bold text-lg text-[#1A1A19]">{member.name}</p>
                        <span className={cn(
                          "px-2.5 py-1 rounded-lg text-[9px] font-bold uppercase tracking-widest",
                          member.role === 'owner' ? "bg-emerald-50 text-emerald-600" : "bg-[#F5F5F0] text-[#8E9299]"
                        )}>
                          {ROLES.find(r => r.id === member.role)?.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-[#8E9299]" />
                        <span className="text-xs text-[#8E9299] font-medium">{member.email}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="flex flex-col md:items-end">
                      <select 
                        value={member.role}
                        onChange={(e) => updateRole(member.id, e.target.value)}
                        disabled={member.role === 'owner'}
                        className="text-[11px] font-bold uppercase tracking-widest border border-[#E6E6E6] bg-white text-[#1A1A19] px-4 py-2 rounded-xl focus:ring-2 focus:ring-[#5A5A40]/10 focus:border-[#5A5A40] outline-none cursor-pointer disabled:opacity-50 disabled:cursor-default"
                      >
                        {ROLES.map(r => (
                          <option key={r.id} value={r.id}>{r.label}</option>
                        ))}
                      </select>
                      <span className="text-[9px] text-[#8E9299] mt-2 font-medium bg-[#F5F5F0] px-2 py-0.5 rounded uppercase tracking-tighter">
                        {ROLES.find(r => r.id === member.role)?.desc}
                      </span>
                    </div>
                    
                    {member.role !== 'owner' && (
                      <button 
                        onClick={() => removeMember(member.id)}
                        className="p-3 text-[#1A1A19]/20 hover:text-red-500 hover:bg-red-50 rounded-2xl transition-all active:scale-90"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F5F5F0]/30 border-b border-[#E6E6E6]">
                  <th className="px-8 py-6 text-[10px] font-bold uppercase tracking-[0.2em] text-[#8E9299]">Permission</th>
                  {ROLES.filter(r => r.id !== 'owner').map(role => (
                    <th key={role.id} className="px-8 py-6 text-[10px] font-bold uppercase tracking-[0.2em] text-[#8E9299] text-center">
                      {role.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F5F0]">
                {PERMISSIONS.map(perm => (
                  <tr key={perm.id} className="hover:bg-[#F5F5F0]/20 transition-all">
                    <td className="px-8 py-6">
                      <p className="text-sm font-bold text-[#1A1A19]">{perm.label}</p>
                      <p className="text-[10px] text-[#8E9299] font-medium mt-0.5">{perm.desc}</p>
                    </td>
                    {ROLES.filter(r => r.id !== 'owner').map(role => {
                      const isAllowed = roleConfigs[role.id]?.[perm.id] ?? (
                        role.id === 'inventory_manager' ? (perm.id !== 'canViewReports') :
                        role.id === 'cashier' ? false :
                        role.id === 'analyst' ? (perm.id === 'canViewReports') : false
                      );
                      return (
                        <td key={role.id} className="px-8 py-6 text-center">
                          <button
                            onClick={() => togglePermission(role.id, perm.id)}
                            className={cn(
                              "w-12 h-6 rounded-full transition-all relative",
                              isAllowed ? "bg-[#5A5A40]" : "bg-[#E6E6E6]"
                            )}
                          >
                            <div className={cn(
                              "absolute top-1 w-4 h-4 rounded-full bg-white transition-all shadow-sm",
                              isAllowed ? "left-7" : "left-1"
                            )} />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="p-8 bg-[#F5F5F0]/30 border-t border-[#E6E6E6]">
              <div className="flex items-center gap-3 text-[10px] text-[#8E9299] font-bold uppercase tracking-widest leading-relaxed">
                <Shield className="w-4 h-4 text-[#5A5A40]" />
                <span>Le rôle <strong className="text-[#1A1A19]">Propriétaire</strong> conserve toujours l'accès complet et ne peut pas être restreint.</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {showInvite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1A19]/60 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white rounded-[48px] p-10 w-full max-w-xl animate-in zoom-in-95 duration-300 shadow-2xl relative">
            <button 
              onClick={() => setShowInvite(false)}
              className="absolute top-8 right-8 p-2 text-[#8E9299] hover:text-[#1A1A19] transition-colors"
            >
              <Trash2 className="w-5 h-5 rotate-45" />
            </button>
            <div className="mb-10 text-center">
              <h3 className="text-3xl font-serif font-bold text-[#1A1A19] mb-3">Nouvelle invitation</h3>
              <p className="text-[#8E9299] text-sm">Ajoutez un nouveau collaborateur à votre boutique</p>
            </div>
            
            <form onSubmit={handleInvite} className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#8E9299]">Email professionnel</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
                    <input 
                      required
                      type="email"
                      value={inviteData.email}
                      onChange={e => setInviteData({...inviteData, email: e.target.value})}
                      className="w-full pl-12 pr-4 py-4 rounded-2xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40] focus:bg-white outline-none text-sm font-medium transition-all"
                      placeholder="exemple@email.com"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#8E9299]">Nom complet</label>
                  <input 
                    value={inviteData.name}
                    onChange={e => setInviteData({...inviteData, name: e.target.value})}
                    className="w-full px-5 py-4 rounded-2xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40] focus:bg-white outline-none text-sm font-medium transition-all"
                    placeholder="Jean Dupont"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#8E9299] mb-4">Attribuer un rôle</label>
                <div className="grid grid-cols-1 gap-3">
                  {ROLES.filter(r => r.id !== 'owner').map(r => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setInviteData({...inviteData, role: r.id})}
                      className={cn(
                        "p-6 rounded-3xl border-2 text-left transition-all relative flex items-center gap-5",
                        inviteData.role === r.id 
                          ? "border-[#5A5A40] bg-[#5A5A40]/5 shadow-sm" 
                          : "border-[#F5F5F0] hover:border-[#E6E6E6]"
                      )}
                    >
                      <div className={cn(
                        "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-colors",
                        inviteData.role === r.id ? "bg-[#5A5A40] text-white" : "bg-white border border-[#E6E6E6] text-[#8E9299]"
                      )}>
                        <Shield className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-1">
                          <span className="text-[11px] font-bold uppercase tracking-widest">{r.label}</span>
                          {inviteData.role === r.id && <div className="w-2 h-2 rounded-full bg-[#5A5A40] animate-pulse" />}
                        </div>
                        <p className="text-xs text-[#8E9299] truncate">{r.desc}</p>
                      </div>
                      <div className={cn(
                        "w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all",
                        inviteData.role === r.id ? "border-[#5A5A40] bg-[#5A5A40]" : "border-[#E6E6E6]"
                      )}>
                        {inviteData.role === r.id && <div className="w-2 h-2 rounded-full bg-white" />}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-4 pt-4">
                <button 
                  type="button"
                  onClick={() => setShowInvite(false)}
                  className="flex-1 py-5 rounded-[24px] text-[11px] font-bold uppercase tracking-[0.2em] text-[#8E9299] bg-[#F5F5F0] hover:bg-[#E6E6E6] transition-all"
                >
                  Fermer
                </button>
                <button 
                  disabled={submitting}
                  className="flex-2 py-5 bg-[#1A1A19] text-white rounded-[24px] text-[11px] font-bold uppercase tracking-[0.2em] hover:bg-black transition-all flex items-center justify-center gap-3 shadow-2xl shadow-black/20"
                >
                  {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Envoyer l'invitation <UserPlus className="w-4 h-4" /></>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
