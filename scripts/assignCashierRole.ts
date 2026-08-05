import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Script de vérification et d'attribution forcée du rôle CAISSIER (CASHIER)
 * Usage: npx tsx scripts/assignCashierRole.ts semkolawole604@gmail.com [storeId]
 */

async function main() {
  const targetEmail = process.argv[2] || 'semkolawole604@gmail.com';
  const forceStoreId = process.argv[3] || null;

  console.log(`=== Vérification du compte : ${targetEmail} ===`);

  // Load config
  let config: any = {};
  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    }
  } catch (e) {}

  const projectId = config.projectId || process.env.FIREBASE_PROJECT_ID || 'caissepro-6c7e1';
  const databaseId = config.firestoreDatabaseId || '(default)';

  if (getApps().length === 0) {
    initializeApp({ projectId });
  }

  const auth = getAuth();
  const db = getFirestore(databaseId);

  let uid: string | null = null;
  let authUser = null;

  // 1. Chercher dans Firebase Auth
  try {
    authUser = await auth.getUserByEmail(targetEmail);
    uid = authUser.uid;
    console.log(`✅ Utilisateur trouvé dans Auth : UID = ${uid}`);
    console.log(`   Custom Claims actuels :`, authUser.customClaims || 'Aucun');
  } catch (err: any) {
    console.log(`⚠️ Utilisateur non trouvé dans Firebase Auth (${err.message})`);
  }

  // 2. Chercher dans la collection Firestore "users"
  if (!uid) {
    const usersSnap = await db.collection('users').where('email', '==', targetEmail.toLowerCase()).limit(1).get();
    if (!usersSnap.empty) {
      uid = usersSnap.docs[0].id;
      console.log(`✅ Document utilisateur trouvé dans Firestore users : UID = ${uid}`);
    }
  }

  if (!uid) {
    console.error(`❌ Impossible de trouver l'utilisateur avec l'email : ${targetEmail}`);
    console.log(`👉 L'utilisateur doit créer un compte / se connecter au moins une fois pour générer son identifiant UID.`);
    process.exit(1);
  }

  // 3. Lire le document utilisateur actuel dans Firestore
  const userRef = db.doc(`users/${uid}`);
  const userSnap = await userRef.get();
  const currentData = userSnap.exists ? userSnap.data() : {};

  console.log(`\n--- Données actuelles dans Firestore (users/${uid}) ---`);
  console.log(`   Rôle actuel : ${currentData?.role || 'Non défini'}`);
  console.log(`   Statut actuel : ${currentData?.status || 'Non défini'}`);
  console.log(`   Boutique actuelle (storeId) : ${currentData?.storeId || currentData?.currentOrgId || 'Aucune'}`);

  const activeStoreId = forceStoreId || currentData?.storeId || currentData?.currentOrgId;

  // 4. FORCER L'ATTRIBUTION DU RÔLE CAISSIER
  console.log(`\n⏳ Application du rôle CAISSIER (CASHIER)...`);

  // Update users/{uid}
  const userUpdate: any = {
    email: targetEmail.toLowerCase(),
    role: 'CASHIER',
    status: 'active',
    emailVerified: true,
    isVerified: true,
    updatedAt: FieldValue.serverTimestamp()
  };
  if (activeStoreId) {
    userUpdate.storeId = activeStoreId;
    userUpdate.currentOrgId = activeStoreId;
  }

  await userRef.set(userUpdate, { merge: true });
  console.log(`✅ Document users/${uid} mis à jour avec role: "CASHIER" et status: "active"`);

  // Update organizations/{storeId}/members/{uid} if storeId is known
  if (activeStoreId) {
    const memberRef = db.doc(`organizations/${activeStoreId}/members/${uid}`);
    await memberRef.set({
      orgId: activeStoreId,
      storeId: activeStoreId,
      userId: uid,
      email: targetEmail.toLowerCase(),
      role: 'cashier',
      status: 'active',
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
    console.log(`✅ Document membre organizations/${activeStoreId}/members/${uid} mis à jour avec role: "cashier"`);
  }

  // Update Custom Claims in Firebase Auth
  if (authUser) {
    try {
      await auth.setCustomUserClaims(uid, {
        role: 'CASHIER',
        status: 'active',
        storeId: activeStoreId || null
      });
      console.log(`✅ Custom Claims Firebase Auth mis à jour : { role: "CASHIER", status: "active" }`);
    } catch (claimErr: any) {
      console.warn(`⚠️ Warning Custom Claims :`, claimErr.message);
    }
  }

  console.log(`\n🎉 SUCCÈS : Le rôle CAISSIER (CASHIER) est désormais attribué à ${targetEmail}.`);
}

main().catch(err => {
  console.error("Erreur d'exécution du script :", err);
  process.exit(1);
});
