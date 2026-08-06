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
  sendPasswordResetEmail,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { ADMIN_EMAIL, isAdminEmail } from '../config/admin';

interface AuthContextType {
  user: User | null;
  profile: any | null;
  isAdmin: boolean;
  loading: boolean;
  signIn: () => Promise<void>;
  signInEmail: (email: string, pass: string) => Promise<void>;
  signUpEmail: (email: string, pass: string, name: string) => Promise<User>;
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
          
          const isUserAdmin = isAdminEmail(user.email);
          if (isMounted) setIsAdmin(isUserAdmin);
          
          const docRef = doc(db, 'users', user.uid);
          // One-time update of lastLogin when auth state changes
          setDoc(docRef, { lastLogin: serverTimestamp() }, { merge: true }).catch(() => {});

          unsubscribeProfile = onSnapshot(docRef, async (docSnap) => {
            if (!isMounted) return;
            
            let profileData = docSnap.exists() ? docSnap.data() : null;
            let userRole = isUserAdmin ? 'admin' : (profileData?.role || 'user');
            
            let initialOrgId = profileData ? profileData.currentOrgId || '' : '';

            if (!profileData) {
              const defaultDisplayName = user.displayName || (user.email ? user.email.toLowerCase() : 'Utilisateur');
              const isGoogleUser = user.providerData?.some(p => p.providerId === 'google.com');
              const isVerifiedInitial = isGoogleUser || isUserAdmin;

              const newProfile = {
                uid: user.uid,
                email: user.email ? user.email.toLowerCase() : '',
                displayName: defaultDisplayName,
                name: defaultDisplayName,
                role: userRole,
                status: 'active',
                currentOrgId: initialOrgId,
                emailVerified: isVerifiedInitial,
                isVerified: isVerifiedInitial,
                createdAt: serverTimestamp(),
                lastLogin: serverTimestamp(),
              };
              await setDoc(docRef, newProfile);
              if (isMounted) setProfile(newProfile);
            } else {
              // Only apply updates if properties actually differ or are missing
              const updates: any = {};
              if (profileData.role !== userRole) {
                updates.role = userRole;
              }
              if (profileData.email !== (user.email ? user.email.toLowerCase() : '')) {
                updates.email = user.email ? user.email.toLowerCase() : '';
              }
              if (!profileData.uid) {
                updates.uid = user.uid;
              }
              if ((!profileData.displayName || profileData.displayName === 'Utilisateur') && (user.displayName || user.email)) {
                updates.displayName = user.displayName || user.email;
              }
              if ((!profileData.name || profileData.name === 'Utilisateur') && (user.displayName || user.email)) {
                updates.name = user.displayName || user.email;
              }

              if (Object.keys(updates).length > 0) {
                await setDoc(docRef, updates, { merge: true });
              }
              if (isMounted) setProfile({ ...profileData, ...updates, role: userRole });
            }
            if (isMounted) setLoading(false);
          }, (err) => {
            console.warn("Profile listener warning (fallback profile loaded):", err?.message || err);
            if (isMounted) {
              const defaultName = user.displayName || user.email || 'Utilisateur';
              setProfile(prev => prev || {
                uid: user.uid,
                email: user.email ? user.email.toLowerCase() : '',
                displayName: defaultName,
                name: defaultName,
                role: isUserAdmin ? 'admin' : 'user',
                status: 'active',
                currentOrgId: '',
              });
              setLoading(false);
            }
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
    
    // Explicitly set unverified state in Firestore for newly registered accounts
    try {
      const docRef = doc(db, 'users', res.user.uid);
      await setDoc(docRef, {
        emailVerified: false,
        isVerified: false,
      }, { merge: true });
    } catch (e) {
      console.warn('Could not set initial unverified status:', e);
    }

    try {
      await fetch('/api/auth/send-verification-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: res.user.uid, email: res.user.email }),
      });
    } catch (e) {
      console.error('Erreur lors de l\'envoi du code OTP Brevo:', e);
    }

    return res.user;
  };

  const logout = () => signOut(auth);

  const sendVerification = async () => {
    if (auth.currentUser) {
      const res = await fetch('/api/auth/send-verification-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: auth.currentUser.uid, email: auth.currentUser.email }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Échec de l\'envoi du code de vérification.');
      }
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

  const effectiveUser = React.useMemo(() => {
    if (!user) return null;
    
    const isGoogle = user.providerData?.some(p => p.providerId === 'google.com');
    const isVerifiedInStorage = localStorage.getItem(`user_verified_${user.uid}`) === 'true';

    // The user is considered verified if:
    // 1. Firebase Auth says emailVerified is true (e.g. Google login or native verified)
    // 2. Or user signed in with Google OAuth
    // 3. Or user is an Admin
    // 4. Or Firestore profile explicitly has emailVerified === true or isVerified === true
    // 5. Or localStorage recorded a successful previous verification
    const isVerified = Boolean(
      user.emailVerified || 
      isGoogle || 
      isAdmin || 
      profile?.emailVerified === true || 
      profile?.isVerified === true ||
      isVerifiedInStorage
    );

    if (isVerified && user.uid) {
      localStorage.setItem(`user_verified_${user.uid}`, 'true');
    }

    return new Proxy(user, {
      get(target, prop, receiver) {
        if (prop === 'emailVerified') {
          return isVerified;
        }
        const val = Reflect.get(target, prop, receiver);
        return typeof val === 'function' ? val.bind(target) : val;
      }
    });
  }, [user, profile, isAdmin]);

  return (
    <AuthContext.Provider value={{ 
      user: effectiveUser, 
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
