import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { collection, query, where, onSnapshot, doc, getDoc, collectionGroup } from 'firebase/firestore';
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
    inventory_manager: {
      canEditProducts: true,
      canEditPrices: true,
      canDeleteProducts: true,
      canManageCategories: true,
      canViewReports: true
    },
    cashier: {
      canEditProducts: false,
      canEditPrices: false,
      canDeleteProducts: false,
      canManageCategories: false,
      canViewReports: true
    },
    analyst: {
      canEditProducts: false,
      canEditPrices: false,
      canDeleteProducts: false,
      canManageCategories: false,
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
      console.error("Owned organizations listener error:", error);
    });

    // Organizations where the user is a member (using collectionGroup)
    const qMember = query(collectionGroup(db, 'members'), where('userId', '==', user.uid));
    const unsubscribeMember = onSnapshot(qMember, async (snapshot) => {
      const memberOrgsPromises = snapshot.docs.map(async (memberDoc) => {
        const orgId = memberDoc.data().orgId || memberDoc.ref.parent.parent?.id;
        if (!orgId) return null;
        try {
          const orgSnap = await getDoc(doc(db, 'organizations', orgId));
          return orgSnap.exists() ? { id: orgSnap.id, ...orgSnap.data(), role: memberDoc.data().role } : null;
        } catch (err) {
          console.error(`Error fetching organization ${orgId} for member:`, err);
          return null;
        }
      });
      
      const results = await Promise.all(memberOrgsPromises);
      const memberOrgs = results.filter((o): o is any => o !== null);

      setMemberships(prev => {
        const ownedOrgs = prev.filter(p => p.role === 'owner');
        // Filter out any duplicates that might be in ownedOrgs already
        const uniqueMemberOrgs = memberOrgs.filter(m => !ownedOrgs.some(o => o.id === m.id));
        return [...ownedOrgs, ...uniqueMemberOrgs];
      });
    }, (error) => {
      console.error("Member organizations listener error:", error);
    });

    return () => {
      unsubscribeOwned();
      unsubscribeMember();
    };
  }, [user]);

  const handlePermissionError = (error: any, source: string) => {
    console.error(`${source} listener error (gracefully handled):`, error);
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

  // Auto-select or fallback organization if currentOrgId is empty or invalid
  useEffect(() => {
    if (!user || memberships.length === 0 || !profile) return;
    
    const hasOrg = profile.currentOrgId && memberships.some(m => m.id === profile.currentOrgId);
    if (!hasOrg) {
      if (memberships.length === 1) {
        console.log("[useOrganization] Auto-selecting active organization to:", memberships[0].id);
        setOrgId(memberships[0].id);
      } else if (profile.currentOrgId) {
        // If they had an invalid/deleted org ID, clear it so they can pick one
        console.log("[useOrganization] Clearing invalid organization ID:", profile.currentOrgId);
        setOrgId('');
      }
    }
  }, [user, profile, memberships]);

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
      console.error("Permissions listener error:", error);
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
