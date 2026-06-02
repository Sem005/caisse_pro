import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  User, 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile as firebaseUpdateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, onSnapshot, collection, query, where, getDocs, deleteDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

interface AuthContextType {
  user: User | null;
  profile: any | null;
  isAdmin: boolean;
  loading: boolean;
  signIn: () => Promise<void>;
  signInEmail: (email: string, pass: string) => Promise<void>;
  signUpEmail: (email: string, pass: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: any) => Promise<void>;
  sendVerification: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<any | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;
    let isMounted = true;
    
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (!isMounted) return;
      
      console.log("Auth state changed:", user?.email);
      
      // Cleanup previous profile listener
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }
      
      try {
        if (user) {
          setUser(user);
          setLoading(true);
          
          const adminRef = doc(db, 'admins', user.uid);
          const adminSnap = await getDoc(adminRef);
          if (isMounted) setIsAdmin(adminSnap.exists());
          
          const docRef = doc(db, 'users', user.uid);
          unsubscribeProfile = onSnapshot(docRef, async (docSnap) => {
            if (!isMounted) return;
            
            let profileData = docSnap.exists() ? docSnap.data() : null;
            
            let initialOrgId = profileData ? profileData.currentOrgId || '' : '';

            if (!profileData) {
              const newProfile = {
                email: user.email ? user.email.toLowerCase() : '',
                name: user.displayName || 'Utilisateur',
                currentOrgId: initialOrgId,
                createdAt: serverTimestamp(),
              };
              await setDoc(docRef, newProfile);
              if (isMounted) setProfile(newProfile);
            } else if (initialOrgId && initialOrgId !== profileData.currentOrgId) {
              const updatedProfile = { currentOrgId: initialOrgId };
              await setDoc(docRef, updatedProfile, { merge: true });
              if (isMounted) setProfile({ ...profileData, ...updatedProfile });
            } else {
              if (isMounted) setProfile(profileData);
            }
            if (isMounted) setLoading(false);
          }, (err) => {
            console.error("Profile listener error:", err);
            if (isMounted) setLoading(false);
          });
        } else {
          setUser(null);
          setProfile(null);
          setIsAdmin(false);
          setLoading(false);
        }
      } catch (error) {
        console.error("Auth init error:", error);
        if (isMounted) setLoading(false);
      }
    });

    return () => {
      isMounted = false;
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  const signIn = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const signInEmail = async (email: string, pass: string) => {
    await signInWithEmailAndPassword(auth, email, pass);
  };

  const signUpEmail = async (email: string, pass: string, name: string) => {
    const res = await createUserWithEmailAndPassword(auth, email, pass);
    await firebaseUpdateProfile(res.user, { displayName: name });
    // Profile will be created by the useEffect hook
  };

  const logout = () => signOut(auth);

  const sendVerification = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const refreshUser = async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      setUser(auth.currentUser);
    }
  };

  const updateProfile = async (data: any) => {
    if (!user) return;
    const docRef = doc(db, 'users', user.uid);
    await setDoc(docRef, data, { merge: true });
    setProfile((prev: any) => ({ ...prev, ...data }));
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      profile, 
      isAdmin, 
      loading, 
      signIn, 
      signInEmail, 
      signUpEmail, 
      logout, 
      updateProfile,
      sendVerification,
      resetPassword,
      refreshUser
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
