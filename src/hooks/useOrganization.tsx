import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { collection, query, where, onSnapshot, doc, getDoc, updateDoc, setDoc, serverTimestamp, collectionGroup } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from './useAuth';

interface OrganizationContextType {
  currentOrg: any | null;
  memberships: any[];
  userRole: string | null;
  rolePermissions: any | null;
  loading: boolean;
  setOrgId: (id: string) => void;
}

const OrganizationContext = createContext<OrganizationContextType | undefined>(undefined);

export function OrganizationProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, updateProfile } = useAuth();
  const [currentOrg, setCurrentOrg] = useState<any | null>(null);
  const [memberships, setMemberships] = useState<any[]>([]);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [rolePermissions, setRolePermissions] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const membershipsRef = useRef(memberships);
  useEffect(() => {
    membershipsRef.current = memberships;
  }, [memberships]);

  // Default permissions for when they haven't been customized yet
  const DEFAULT_PERMISSIONS: Record<string, any> = {
    owner: {
      canEditProducts: true,
      canEditPrices: true,
      canDeleteProducts: true,
      canManageCategories: true,
      canViewReports: true
    },
    admin: {
      canEditProducts: true,
      canEditPrices: true,
      canDeleteProducts: true,
      canManageCategories: true,
      canViewReports: true
    }
  };

  // Load all organizations the user belongs to (as owner or member)
  useEffect(() => {
    if (!user) {
      setMemberships([]);
      return;
    }

    // Organizations owned by the user
    const qOwned = query(collection(db, 'organizations'), where('ownerId', '==', user.uid));
    
    const unsubscribeOwned = onSnapshot(qOwned, (snapshot) => {
      const ownedOrgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), role: 'owner' }));
      setMemberships(prev => {
        // Keep unique by ID, prioritize owned
        const memberOrgs = prev.filter(p => !ownedOrgs.some(o => o.id === p.id));
        return [...ownedOrgs, ...memberOrgs];
      });
    }, (error) => {
      console.warn("Owned organizations listener notice:", error?.message || error);
    });

    // Organizations where the user is a member (using collectionGroup by userId or email)
    const qMemberUid = query(collectionGroup(db, 'members'), where('userId', '==', user.uid));
    const qMemberEmail = user.email ? query(collectionGroup(db, 'members'), where('email', '==', user.email.toLowerCase())) : null;

    const processMemberSnapshot = async (snapshot: any) => {
      const memberOrgsPromises = snapshot.docs.map(async (memberDoc: any) => {
        const data = memberDoc.data();
        const orgId = data.orgId || memberDoc.ref.parent.parent?.id;
        if (!orgId) return null;

        // Auto-link UID and ensure member document at organizations/{orgId}/members/{user.uid} exists
        if (user.email && data.email === user.email.toLowerCase()) {
          try {
            const uidMemberRef = doc(db, 'organizations', orgId, 'members', user.uid);
            await setDoc(uidMemberRef, {
              ...data,
              orgId,
              storeId: orgId,
              userId: user.uid,
              role: data.role || 'cashier',
              updatedAt: serverTimestamp()
            }, { merge: true });

            const userProfileRef = doc(db, 'users', user.uid);
            await setDoc(userProfileRef, {
              uid: user.uid,
              email: user.email.toLowerCase(),
              role: (data.role || 'CASHIER').toUpperCase(),
              storeId: orgId,
              currentOrgId: orgId,
              status: 'active',
              updatedAt: serverTimestamp()
            }, { merge: true });
          } catch (e) {
            console.warn("Notice auto-linking member UID and profile:", e);
          }
        }

        try {
          const orgSnap = await getDoc(doc(db, 'organizations', orgId));
          return orgSnap.exists() ? { id: orgSnap.id, ...orgSnap.data(), role: data.role } : null;
        } catch (err: any) {
          console.warn(`Notice fetching organization ${orgId} for member:`, err?.message || err);
          return null;
        }
      });
      
      const results = await Promise.all(memberOrgsPromises);
      const memberOrgs = results.filter((o): o is any => o !== null);

      setMemberships(prev => {
        const ownedOrgs = prev.filter(p => p.role === 'owner');
        const existingIds = new Set(ownedOrgs.map(o => o.id));
        const newMemberships = [...ownedOrgs];

        for (const m of memberOrgs) {
          if (!existingIds.has(m.id)) {
            existingIds.add(m.id);
            newMemberships.push(m);
          }
        }
        return newMemberships;
      });
    };

    const unsubscribeMemberUid = onSnapshot(qMemberUid, processMemberSnapshot, (error) => {
      console.warn("Member UID listener notice:", error?.message || error);
    });

    const unsubscribeMemberEmail = qMemberEmail ? onSnapshot(qMemberEmail, processMemberSnapshot, (error) => {
      console.warn("Member email listener notice:", error?.message || error);
    }) : () => {};

    return () => {
      unsubscribeOwned();
      unsubscribeMemberUid();
      unsubscribeMemberEmail();
    };
  }, [user]);

  const handlePermissionError = (error: any, source: string) => {
    console.warn(`${source} listener notice (gracefully handled):`, error?.message || error);
    if (error?.message?.includes('permission') || error?.code === 'permission-denied') {
      const currentId = profile?.currentOrgId;
      if (!currentId) return;
      
      const availableOrgs = membershipsRef.current;
      const fallbackOrg = availableOrgs.find(m => m.id !== currentId);
      if (fallbackOrg && fallbackOrg.id !== currentId) {
        console.warn("[useOrganization] Switching to different organization due to permission error:", fallbackOrg.id);
        setOrgId(fallbackOrg.id).catch(err => {
          console.error("Failed to set fallback organization:", err);
          setOrgId('');
        });
      } else {
        console.warn("[useOrganization] Clearing currentOrgId due to permission error and no fallback organization available");
        setOrgId('').catch(err => console.error("Failed to clear organization ID:", err));
      }
    }
  };

  // Load current selected organization and user role
  useEffect(() => {
    if (!user || !profile) {
      if (!user) {
        setMemberships([]);
        setCurrentOrg(null);
        setUserRole(null);
        setRolePermissions(null);
        setLoading(false);
      }
      return;
    }

    if (!profile.currentOrgId) {
      setCurrentOrg(null);
      setUserRole(null);
      setRolePermissions(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    const initialMembership = membershipsRef.current.find(m => m.id === profile.currentOrgId);
    setUserRole(initialMembership?.role || null);
    
    const orgRef = doc(db, 'organizations', profile.currentOrgId);
    
    // 1. Listen to Organization Document
    const unsubscribeOrg = onSnapshot(orgRef, (snap) => {
      if (snap.exists()) {
        setCurrentOrg({ id: snap.id, ...snap.data() });
      } else {
        setCurrentOrg(null);
      }
    }, (error) => {
      handlePermissionError(error, "Organization");
    });

    // 2. Listen to User's Member Document
    const memberRef = doc(db, 'organizations', profile.currentOrgId, 'members', user.uid);
    const unsubscribeRole = onSnapshot(memberRef, (snap) => {
      if (snap.exists()) {
        setUserRole(snap.data().role);
        setLoading(false);
      } else {
        // Fallback 1: Check memberships ref
        const membership = membershipsRef.current.find(m => m.id === profile.currentOrgId);
        if (membership && membership.role) {
          setUserRole(membership.role);
          setLoading(false);
        } else {
          // Fallback 2: Check if owner in organization record directly
          getDoc(orgRef).then(orgSnap => {
            if (orgSnap.exists() && orgSnap.data().ownerId === user.uid) {
              setUserRole('owner');
            } else {
              setUserRole(null);
            }
            setLoading(false);
          }).catch((err) => {
            console.error("Error checking owner fallback:", err);
            setUserRole(null);
            setLoading(false);
          });
        }
      }
    }, (error) => {
      handlePermissionError(error, "Role");
      const membership = membershipsRef.current.find(m => m.id === profile.currentOrgId);
      if (membership && membership.role) {
        setUserRole(membership.role);
      }
      setLoading(false);
    });

    return () => {
      unsubscribeOrg();
      unsubscribeRole();
    };
  }, [user, profile?.currentOrgId]);

  // Keep userRole in sync with memberships if it loads asynchronously later
  useEffect(() => {
    if (!profile?.currentOrgId || memberships.length === 0) return;
    
    const membership = memberships.find(m => m.id === profile.currentOrgId);
    if (membership && membership.role) {
      setUserRole(membership.role);
    }
  }, [memberships, profile?.currentOrgId]);

  // Auto-select or fallback organization if currentOrgId is unassigned or invalid
  useEffect(() => {
    if (!user || memberships.length === 0 || !profile) return;
    
    // Initial auto-select if profile.currentOrgId is completely unassigned (undefined)
    if (profile.currentOrgId === undefined) {
      if (memberships.length > 0) {
        console.log("[useOrganization] Initializing default organization to:", memberships[0].id);
        setOrgId(memberships[0].id);
      }
      return;
    }

    // If currentOrgId points to a non-existent / deleted organization, clear it to ''
    if (profile.currentOrgId && !memberships.some(m => m.id === profile.currentOrgId)) {
      console.log("[useOrganization] Clearing invalid organization ID:", profile.currentOrgId);
      setOrgId('');
    }
  }, [user, profile?.currentOrgId, memberships]);

  // Load role permissions whenever current organization or user role changes
  useEffect(() => {
    if (!profile?.currentOrgId || !userRole) {
      setRolePermissions(null);
      return;
    }

    const permsRef = doc(db, 'organizations', profile.currentOrgId, 'role_configs', userRole);
    const unsubscribePerms = onSnapshot(permsRef, (snap) => {
      if (snap.exists()) {
        setRolePermissions(snap.data());
      } else {
        setRolePermissions(DEFAULT_PERMISSIONS[userRole] || null);
      }
    }, (error) => {
      console.warn("Permissions listener notice:", error?.message || error);
      setRolePermissions(DEFAULT_PERMISSIONS[userRole] || null);
    });

    return () => {
      unsubscribePerms();
    };
  }, [profile?.currentOrgId, userRole]);

  const setOrgId = async (id: string) => {
    await updateProfile({ currentOrgId: id });
  };

  return (
    <OrganizationContext.Provider value={{ currentOrg, memberships, userRole, rolePermissions, loading, setOrgId }}>
      {children}
    </OrganizationContext.Provider>
  );
}

export function useOrganization() {
  const context = useContext(OrganizationContext);
  if (context === undefined) {
    throw new Error('useOrganization must be used within an OrganizationProvider');
  }
  return context;
}
