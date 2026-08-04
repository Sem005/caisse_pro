import React, { useState } from 'react';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { collection, query, where, getDocs, doc, setDoc, serverTimestamp, addDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { Lock, Mail, User, Key, Building2, ArrowRight, Loader2, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

interface CashierSignupScreenProps {
  onBackToLogin?: () => void;
}

export default function CashierSignupScreen({ onBackToLogin }: CashierSignupScreenProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanCode = joinCode.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode) {
      setError("Veuillez saisir le code boutique fourni par votre gérant.");
      return;
    }

    if (password.length < 6) {
      setError("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }

    setLoading(true);
    try {
      // 1. Verify Store Code in Firestore
      const storesRef = collection(db, 'stores');
      const q = query(storesRef, where('joinCode', '==', cleanCode));
      const querySnap = await getDocs(q);

      if (querySnap.empty) {
        throw new Error("Code boutique invalide. Veuillez vérifier le code avec votre gérant.");
      }

      const storeDoc = querySnap.docs[0];
      const storeData = storeDoc.data();
      const storeId = storeDoc.id;

      // Check expiration if set
      if (storeData.joinCodeExpiresAt) {
        const expiresMs = typeof storeData.joinCodeExpiresAt === 'number' 
          ? storeData.joinCodeExpiresAt 
          : (storeData.joinCodeExpiresAt.toMillis ? storeData.joinCodeExpiresAt.toMillis() : 0);
        
        if (expiresMs > 0 && Date.now() > expiresMs) {
          throw new Error("Ce code boutique a expiré. Demandez à votre gérant de générer un nouveau code.");
        }
      }

      // 2. Call server backend check for rate-limiting
      try {
        await fetch('/api/store/join-with-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ joinCode: cleanCode, uid: 'pending_register', email, name })
        });
      } catch (apiErr) {
        console.warn("Backend rate check notice:", apiErr);
      }

      // 3. Create Firebase Auth user
      const userCredential = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      const user = userCredential.user;

      if (name.trim()) {
        await updateProfile(user, { displayName: name.trim() });
      }

      // 4. Create User document in Firestore with status: 'pending'
      const cleanEmail = email.trim().toLowerCase();
      const userRef = doc(db, 'users', user.uid);
      await setDoc(userRef, {
        uid: user.uid,
        email: cleanEmail,
        displayName: name.trim() || cleanEmail,
        role: 'CASHIER',
        storeId,
        storeName: storeData.name || 'Boutique',
        currentOrgId: storeId,
        status: 'pending',
        pinCode: pinCode.trim() || null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }, { merge: true });

      // 5. Create Member document in Store Organization subcollection with status: 'pending'
      const memberRef = doc(db, 'organizations', storeId, 'members', user.uid);
      await setDoc(memberRef, {
        orgId: storeId,
        storeId,
        userId: user.uid,
        email: cleanEmail,
        name: name.trim() || cleanEmail,
        role: 'cashier',
        status: 'pending',
        pinCode: pinCode.trim() || null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }, { merge: true });

      // Audit Log for pending join request
      await addDoc(collection(db, 'organizations', storeId, 'audit_logs'), {
        orgId: storeId,
        storeId,
        action: 'CASHIER_JOIN_REQUEST',
        userId: user.uid,
        userEmail: cleanEmail,
        userName: name.trim() || cleanEmail,
        details: `Nouvelle demande de rattachement caissier en attente (Code: ${cleanCode})`,
        createdAt: serverTimestamp()
      }).catch(() => {});

      toast.success("Inscription réussie ! Votre compte est en attente de validation par le gérant.");
    } catch (err: any) {
      console.error("Cashier signup error:", err);
      if (err.code === 'auth/email-already-in-use') {
        setError("Cette adresse e-mail est déjà utilisée. Connectez-vous ou réinitialisez votre mot de passe.");
      } else {
        setError(err.message || "Erreur lors de l'inscription caissier.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="text-center mb-4">
        <span className="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-amber-100 text-amber-900 mb-1">
          Rattachement Caissier
        </span>
        <h3 className="text-lg font-serif font-bold text-[#1A1A19]">Rejoindre une Boutique</h3>
        <p className="text-xs text-[#8E9299]">Saisissez le code fourni par votre gérant</p>
      </div>

      {error && (
        <div className="p-3 rounded-2xl bg-red-50 text-red-600 text-xs font-bold leading-relaxed border border-red-100">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1">
            Code Boutique (Fourni par le Gérant) *
          </label>
          <div className="relative">
            <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
            <input
              type="text"
              required
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="ex: 8K92-PX4A"
              className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F5F5F0] border-2 border-transparent focus:border-[#5A5A40] outline-none font-mono font-bold text-sm tracking-widest uppercase"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1">
            Nom et Prénom *
          </label>
          <div className="relative">
            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="votre Nom complet"
              className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F5F5F0] border-none focus:ring-2 focus:ring-[#5A5A40]/20 outline-none font-bold text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1">
            Adresse Email *
          </label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="caissier@boutique.com"
              className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F5F5F0] border-none focus:ring-2 focus:ring-[#5A5A40]/20 outline-none text-sm font-medium"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1">
            Mot de passe *
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F5F5F0] border-none focus:ring-2 focus:ring-[#5A5A40]/20 outline-none text-sm font-medium"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-widest text-[#8E9299] mb-1">
            Code PIN Caisse (4 chiffres) — Optionnel
          </label>
          <div className="relative">
            <Key className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E9299]" />
            <input
              type="password"
              maxLength={4}
              value={pinCode}
              onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
              placeholder="1234"
              className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#F5F5F0] border-none focus:ring-2 focus:ring-[#5A5A40]/20 outline-none font-mono font-bold text-sm tracking-widest"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full mt-4 bg-[#5A5A40] hover:bg-black text-white py-4 rounded-2xl font-bold uppercase tracking-widest text-xs shadow-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <span>Envoyer la demande de rattachement</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      {onBackToLogin && (
        <button
          type="button"
          onClick={onBackToLogin}
          className="w-full text-center text-xs font-bold text-[#8E9299] hover:text-[#1A1A19] pt-2"
        >
          Retour à la connexion classique
        </button>
      )}
    </div>
  );
}
