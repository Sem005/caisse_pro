import React, { createContext, useContext, useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, doc, getDoc } from 'firebase/firestore';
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
      canViewReports: false
    },
    cashier: {
      canEditProducts: false,
      canEditPrices: false,
      canDeleteProducts: false,
      canManageCategories: false,
      canViewReports: false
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
        const others = prev.filter(p => p.role !== 'owner');
        return [...ownedOrgs, ...others];
      });
    });

    return () => {
      unsubscribeOwned();
    };
  }, [user]);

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

    setLoading(true);
    let unsubscribeOrg: (() => void) | null = null;
    let unsubscribeRole: (() => void) | null = null;
    let unsubscribePerms: (() => void) | null = null;

    if (profile.currentOrgId) {
      const orgRef = doc(db, 'organizations', profile.currentOrgId);
      unsubscribeOrg = onSnapshot(orgRef, (snap) => {
        if (snap.exists()) {
          setCurrentOrg({ id: snap.id, ...snap.data() });
        } else {
          setCurrentOrg(null);
        }
      }, (error) => {
        console.error("Organization listener error:", error);
      });

      const memberRef = doc(db, 'organizations', profile.currentOrgId, 'members', user.uid);
      unsubscribeRole = onSnapshot(memberRef, (snap) => {
        let role = null;
        if (snap.exists()) {
          role = snap.data().role;
          setUserRole(role);
        } else {
          // Check if owner
          getDoc(orgRef).then(orgSnap => {
            if (orgSnap.exists() && orgSnap.data().ownerId === user.uid) {
              setUserRole('owner');
              setupPermsListener('owner');
            } else {
              setUserRole(null);
              setRolePermissions(null);
              setLoading(false);
            }
          });
          return;
        }

        if (role) setupPermsListener(role);
      }, (error) => {
        console.error("Role listener error:", error);
        setLoading(false);
      });

      const setupPermsListener = (role: string) => {
        if (unsubscribePerms) unsubscribePerms();
        
        const permsRef = doc(db, 'organizations', profile.currentOrgId!, 'role_configs', role);
        unsubscribePerms = onSnapshot(permsRef, (snap) => {
          if (snap.exists()) {
            setRolePermissions(snap.data());
          } else {
            setRolePermissions(DEFAULT_PERMISSIONS[role] || null);
          }
          setLoading(false);
        });
      };
    } else {
      setCurrentOrg(null);
      setUserRole(null);
      setRolePermissions(null);
      setLoading(false);
    }

    return () => {
      if (unsubscribeOrg) unsubscribeOrg();
      if (unsubscribeRole) unsubscribeRole();
      if (unsubscribePerms) unsubscribePerms();
    };
  }, [user, profile]);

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
