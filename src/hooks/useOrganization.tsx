import React, { createContext, useContext, useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from './useAuth';

interface OrganizationContextType {
  currentOrg: any | null;
  memberships: any[];
  loading: boolean;
  setOrgId: (id: string) => void;
}

const OrganizationContext = createContext<OrganizationContextType | undefined>(undefined);

export function OrganizationProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, updateProfile } = useAuth();
  const [currentOrg, setCurrentOrg] = useState<any | null>(null);
  const [memberships, setMemberships] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Load all organizations owned by the user
  useEffect(() => {
    if (!user) {
      setMemberships([]);
      return;
    }

    const q = query(collection(db, 'organizations'), where('ownerId', '==', user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const orgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setMemberships(orgs);
    });

    return () => unsubscribe();
  }, [user]);

  // Load current selected organization
  useEffect(() => {
    const loadOrg = async () => {
      // Si l'auth est encore en train de charger, on attend
      // Si l'utilisateur n'est pas connecté, on arrête le chargement de l'org
      if (!user) {
        setMemberships([]);
        setCurrentOrg(null);
        setLoading(false);
        return;
      }

      // Si l'utilisateur est connecté mais que le profil n'est pas encore là, 
      // on attend que useAuth finisse de créer/charger le profil
      if (!profile) {
        return;
      }

      setLoading(true); // Re-passer en chargement pendant qu'on cherche l'org
      try {
        if (profile.currentOrgId) {
          const orgRef = doc(db, 'organizations', profile.currentOrgId);
          const snap = await getDoc(orgRef);
          if (snap.exists()) {
            setCurrentOrg({ id: snap.id, ...snap.data() });
          }
        } else {
          setCurrentOrg(null);
        }
      } catch (error) {
        console.error("Organization load error:", error);
      } finally {
        setLoading(false);
      }
    };

    loadOrg();
  }, [user, profile]);

  const setOrgId = async (id: string) => {
    await updateProfile({ currentOrgId: id });
  };

  return (
    <OrganizationContext.Provider value={{ currentOrg, memberships, loading, setOrgId }}>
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
