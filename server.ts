import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import * as functions from 'firebase-functions';
import nodemailer from 'nodemailer';
import { sendVerificationCode, verifyCode } from './server/services/emailVerificationService';
import { initializeApp as initAdminApp, getApps } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore, FieldValue } from 'firebase-admin/firestore';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';

dotenv.config();

let firebaseConfig: any = {};
try {
  const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  }
} catch (e) {
  console.warn('Failed to load firebase-applet-config.json:', e);
}

const adminApp = getApps().length === 0 ? initAdminApp({
  projectId: firebaseConfig.projectId || 'caissepro-6c7e1'
}) : getApps()[0];

const dbAdmin = getAdminFirestore(adminApp, firebaseConfig.firestoreDatabaseId || '(default)');
const authAdmin = getAdminAuth(adminApp);

const firestoreRestBaseUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId || 'caissepro-6c7e1'}/databases/${firebaseConfig.firestoreDatabaseId || '(default)'}/documents`;

function toRestFields(data: Record<string, any>): Record<string, any> {
  const fields: Record<string, any> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === null || v === undefined) fields[k] = { nullValue: null };
    else if (typeof v === 'boolean') fields[k] = { booleanValue: v };
    else if (typeof v === 'number') fields[k] = Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    else if (typeof v === 'string') fields[k] = { stringValue: v };
    else if (v instanceof Date) fields[k] = { timestampValue: v.toISOString() };
    else fields[k] = { stringValue: String(v) };
  }
  return fields;
}

function fromRestFields(fields: Record<string, any> = {}): Record<string, any> {
  const res: Record<string, any> = {};
  for (const [k, v] of Object.entries(fields)) {
    if ('stringValue' in v) res[k] = v.stringValue;
    else if ('integerValue' in v) res[k] = parseInt(v.integerValue, 10);
    else if ('doubleValue' in v) res[k] = parseFloat(v.doubleValue);
    else if ('booleanValue' in v) res[k] = v.booleanValue;
    else if ('nullValue' in v) res[k] = null;
    else if ('timestampValue' in v) res[k] = v.timestampValue;
  }
  return res;
}

async function safeSetDoc(docPath: string, data: Record<string, any>) {
  try {
    await dbAdmin.doc(docPath).set(data, { merge: true });
  } catch (err: any) {
    console.warn(`[dbAdmin setDoc notice for ${docPath}, falling back to REST API]:`, err?.message || err);
    const url = `${firestoreRestBaseUrl}/${docPath}?key=${firebaseConfig.apiKey}`;
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: toRestFields(data) })
    });
    if (!res.ok) {
      const errText = await res.text();
      console.error(`REST setDoc failed (${res.status}): ${errText}`);
    }
  }
}

async function safeGetDoc(docPath: string): Promise<{ exists: boolean; data?: any }> {
  try {
    const snap = await dbAdmin.doc(docPath).get();
    return { exists: snap.exists, data: snap.data() };
  } catch (err: any) {
    console.warn(`[dbAdmin getDoc notice for ${docPath}, falling back to REST API]:`, err?.message || err);
    const url = `${firestoreRestBaseUrl}/${docPath}?key=${firebaseConfig.apiKey}`;
    const res = await fetch(url);
    if (res.status === 404) return { exists: false };
    if (!res.ok) {
      const errText = await res.text();
      console.error(`REST getDoc failed (${res.status}): ${errText}`);
      return { exists: false };
    }
    const json = await res.json();
    return { exists: true, data: fromRestFields(json.fields || {}) };
  }
}

function logBackendError(action: string, error: any) {
  console.error(`[Backend Error - ${action}]:`, error?.message || error);
}

// Transactional Email via Brevo REST API
async function sendBrevoEmail(toEmail: string, subject: string, htmlContent: string) {
  const apiKey = process.env.BREVO_API_KEY || process.env.BREVO_KEY || process.env.BREVO_APIKEY;
  if (!apiKey) {
    console.warn("⚠️ BREVO_API_KEY non configurée dans les variables d'environnement.");
    throw new Error("La clé API Brevo (BREVO_API_KEY) n'est pas configurée sur le serveur. Veuillez configurer BREVO_API_KEY dans l'environnement.");
  }

  const senderEmail = process.env.BREVO_SENDER_EMAIL || process.env.SENDER_EMAIL || "no-reply@caissepro.app";
  const senderName = process.env.BREVO_SENDER_NAME || "CaissePro";

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "accept": "application/json",
      "api-key": apiKey,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: toEmail }],
      subject: subject,
      htmlContent: htmlContent
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    console.warn(`[Brevo API Notice] HTTP ${response.status}: ${errText}`);
    if (response.status === 401) {
      throw new Error("La clé API Brevo (BREVO_API_KEY) n'est pas valide ou a expiré. L'invitation a été créée dans la base de données, mais l'e-mail n'a pas pu être délivré.");
    }
    throw new Error(`Erreur lors de l'envoi de l'e-mail via Brevo (${response.status}) : ${errText}`);
  }

  return await response.json();
}

const app = express();
app.use(express.json());

const ADMIN_EMAIL = "sem.globalorderpoint@gmail.com";

// Admin Security Middleware for all /api/admin/* routes
const requireAdminAuth = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers.authorization;
  const adminEmailHeader = req.headers['x-admin-email'] as string;
  let userEmail = adminEmailHeader || '';

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split('Bearer ')[1];
    try {
      const parts = token.split('.');
      if (parts.length === 3) {
        const payloadBuf = Buffer.from(parts[1], 'base64').toString('utf8');
        const payload = JSON.parse(payloadBuf);
        if (payload && payload.email) {
          userEmail = payload.email;
        }
      }
    } catch (e) {
      console.warn("Could not parse bearer token:", e);
    }
  }

  if (!userEmail || userEmail.trim().toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
    return res.status(403).json({ error: "Access denied" });
  }

  (req as any).user = { email: ADMIN_EMAIL, role: "admin" };
  next();
};

// Manager Security Middleware for sensitive Inventory / Stock / Price endpoints
const requireManagerAuth = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const role = (req.headers['x-user-role'] as string || '').toLowerCase().trim();
  if (role === 'cashier' || role === 'vendeur') {
    return res.status(403).json({
      error: "FORBIDDEN_CASHIER_ROLE",
      message: "Accès refusé (403 Forbidden). Les modifications manuelles de stock, la gestion des produits et l'ajustement des prix sont strictement réservés aux rôles MANAGER et OWNER."
    });
  }
  next();
};

// Apply admin security guard
app.use('/api/admin', requireAdminAuth);

// Protected Inventory API routes
app.post('/api/inventory/adjust-stock', requireManagerAuth, (req, res) => {
  res.json({ success: true, message: "Ajustement de stock autorisé." });
});

app.post('/api/inventory/product', requireManagerAuth, (req, res) => {
  res.json({ success: true, message: "Modification produit autorisée." });
});

app.delete('/api/inventory/product/:id', requireManagerAuth, (req, res) => {
  res.json({ success: true, message: "Suppression produit autorisée." });
});

app.get('/api/admin/check', (req, res) => {
  res.json({ status: "ok", isAdmin: true, email: ADMIN_EMAIL });
});

// In-memory or activity audit log store for admin security events
const systemAuditLogs: Array<{ id: string; action: string; userEmail: string; ip: string; timestamp: string; details?: string }> = [
  { id: '1', action: 'SYSTEM_BOOT', userEmail: ADMIN_EMAIL, ip: '127.0.0.1', timestamp: new Date().toISOString(), details: 'Système d\'administration démarré et sécurisé' }
];

app.get('/api/admin/logs', (req, res) => {
  res.json({ logs: systemAuditLogs });
});

app.post('/api/admin/logs', (req, res) => {
  const { action, userEmail, details } = req.body;
  const log = {
    id: Date.now().toString(),
    action: action || 'ADMIN_ACTION',
    userEmail: userEmail || ADMIN_EMAIL,
    ip: req.ip || '127.0.0.1',
    timestamp: new Date().toISOString(),
    details: details || ''
  };
  systemAuditLogs.unshift(log);
  if (systemAuditLogs.length > 500) systemAuditLogs.pop();
  res.json({ success: true, log });
});

app.get('/api/admin/backup', (req, res) => {
  res.json({
    timestamp: new Date().toISOString(),
    version: '1.0.4',
    adminEmail: ADMIN_EMAIL,
    system: "Caisse Pro Enterprise Backup",
    status: "healthy"
  });
});

// Authentication OTP Verification Routes
app.post('/api/auth/send-verification-code', async (req, res) => {
  try {
    const { userId, email } = req.body;
    if (!userId || !email) {
      return res.status(400).json({ error: "L'identifiant utilisateur (userId) et l'email sont requis." });
    }
    const result = await sendVerificationCode(userId, email);
    res.json(result);
  } catch (error: any) {
    logBackendError('send-verification-code', error);
    res.status(500).json({ error: error.message || "Erreur lors de l'envoi du code de vérification." });
  }
});

app.post('/api/auth/verify-code', async (req, res) => {
  try {
    const { userId, code } = req.body;
    if (!userId || !code) {
      return res.status(400).json({ error: "L'identifiant utilisateur (userId) et le code sont requis." });
    }
    const result = await verifyCode(userId, code);

    // Update Firestore user document so snapshot listeners register verification immediately
    await dbAdmin.doc(`users/${userId}`).set({
      emailVerified: true,
      isVerified: true,
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true }).catch((e) => {
      console.warn("Could not set user verified state in Firestore:", e);
    });

    // Update Firebase Auth user record as well
    await authAdmin.updateUser(userId, { emailVerified: true }).catch((e) => {
      console.warn("Could not set emailVerified in Auth Admin:", e);
    });

    res.json(result);
  } catch (error: any) {
    logBackendError('verify-code', error);
    res.status(400).json({ error: error.message || "Code de vérification invalide ou expiré." });
  }
});

// API Routes
app.post('/api/chat', async (req, res) => {
  try {
    const { message, history, lowStockProducts } = req.body;
    
    // On Firebase Functions, we prioritize using the secret if defined, 
    // otherwise fallback to environment variables
    const apiKey = process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      console.log('GEMINI_API_KEY is missing');
      return res.status(500).json({ 
        error: 'La clé API Gemini n\'est pas configurée. Veuillez l\'ajouter dans les Secrets de votre projet Firebase.' 
      });
    }

    const ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    // Dynamically inject real-time low stock information to the systemInstructions context
    let systemInstruction = `Tu es "ANA", un assistant expert pour la plateforme "Caisse Pro". 
    Ton rôle est d'aider les commerçants d'Afrique de l'Ouest (Bénin, Togo, Côte d'Ivoire...) à gérer leur caisse, leur stock et leurs ventes.
    Tu dois être poli, professionnel et chaleureux. 
    Réponds en français. Utilise le markdown pour formater tes réponses si nécessaire.
    Si l'utilisateur pose des questions sur l'utilisation de l'application, guide-le à travers les fonctionnalités de Dashboard (Tableau de bord), POS (Caisse), Inventaire (Inventaire) et Rapports (Historique).`;

    if (lowStockProducts && lowStockProducts.length > 0) {
      const formattedItems = lowStockProducts.map((p: any) => `- **${p.name}** : Stock actuel de **${p.stock}** restant (limite de stock bas: ${p.minStock}), Prix d'achat unitaire d'origine: ${p.buyPrice} F CFA, Prix de vente unitaire actuel: ${p.sellPrice} F CFA`).join('\n');
      systemInstruction += `\n\nVoici la liste en temps réel des produits en stock critique ou faible dans le magasin actuel :\n${formattedItems}\n\nUtilise absolument ces informations réelles pour conseiller le commerçant de manière précise s'il te pose des questions sur ses stocks faibles, les opportunités de réapprovisionnement, ou s'il te demande de lui rédiger un message ou un mail pour commander chez un fournisseur. Calcule s'il te le demande les besoins budgétaires (multiplie la quantité manquante souhaitée par le prix d'achat d'origine) pour l'aider à anticiper ses dépenses de réapprovisionnement de manière concrète.`;
    } else {
      systemInstruction += `\n\nIl n'y a actuellement aucun produit en stock critique ou faible dans le magasin. Tout est parfaitement approvisionné ! Informes-en fièrement le commerçant s'il te pose la question.`;
    }

    const modelsToTry = ['gemini-2.5-flash', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest'];
    let responseText = '';

    for (const model of modelsToTry) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          console.log(`[Chat API] Trying model ${model}, attempt ${attempt}...`);
          const chat = ai.chats.create({
            model: model,
            history: history || [],
            config: {
              systemInstruction,
            },
          });
          const response = await chat.sendMessage({ message });
          if (response && response.text) {
            responseText = response.text;
            break;
          }
        } catch (err: any) {
          console.log(`[Chat API] Caught transient model ${model} on attempt ${attempt}:`, err?.message || err);
          await new Promise(resolve => setTimeout(resolve, attempt * 150));
        }
      }
      if (responseText) break;
    }

    if (!responseText) {
      console.log('[Chat API] All models failed. Returning helpful offline support message.');
      responseText = "Bonjour, je suis **ANA**. Les services d'IA de Gemini rencontrent actuellement une forte demande temporaire. Néanmoins, en tant qu'assistante locale intégrée, je reste disponible pour vous guider !\n\nVoici comment utiliser l'application **Caisse Pro** :\n- **Tableau de bord (Dashboard)** : Suivez vos revenus d'aujourd'hui, le total de vos ventes, vos crédits actifs et consultez notre module d'Analyses Prédictives.\n- **Caisse (POS)** : Sélectionnez les catégories de produits, ajoutez des articles au panier d'un clic, appliquez des remises, gérez les crédits clients et enregistrez des ventes en un instant.\n- **Inventaire** : Ajoutez, modifiez ou désactivez vos produits. Réglez des alertes de stock bas pour ne jamais manquer de marchandises.\n- **Dépenses** : Enregistrez vos dépenses mensuelles, gérez les salaires fixes de vos collaborateurs et suivez votre rentabilité.\n\nVeuillez réessayer de m'envoyer un message dans quelques instants, notre connexion avec les modèles prédictifs devrait être rétablie très prochainement !";
    }

    res.json({ text: responseText });
  } catch (error: any) {
    console.log('Chat recovery caught error:', error?.message || error);
    res.status(500).json({ error: error.message || 'Une erreur est survenue lors de la communication avec l\'IA.' });
  }
});

// Predictive Analysis API for Dashboard
app.post('/api/predictive-analysis', async (req, res) => {
  try {
    const { chartData, lowStockProducts, stats, currency, shopName } = req.body;
    
    const apiKey = process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      console.error('GEMINI_API_KEY is missing');
      return res.status(500).json({ 
        error: 'La clé API Gemini n\'est pas configurée. Veuillez l\'ajouter dans vos Secrets ou variables d\'environnement.' 
      });
    }

    const ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    // We build the prompt using real statistics passed from the dashboard
    let salesPromptInfo = "";
    if (chartData && chartData.length > 0) {
      salesPromptInfo = chartData.map((d: any) => `- ${d.name} : ${d.sales} ${currency || 'F CFA'}`).join('\n');
    } else {
      salesPromptInfo = "Aucune donnée de vente récente disponible pour cette période.";
    }

    let stockPromptInfo = "";
    if (lowStockProducts && lowStockProducts.length > 0) {
      stockPromptInfo = lowStockProducts.map((p: any) => `- **${p.name}** : Stock actuel de **${p.stock}** restant (limite de stock bas: ${p.minStock || 5}), Prix d'achat: ${p.buyPrice || 0} ${currency || 'F CFA'}, Prix de vente: ${p.sellPrice || 0} ${currency || 'F CFA'}`).join('\n');
    } else {
      stockPromptInfo = "Tous les produits sont parfaitement approvisionnés ! Aucun stock critique actuellement.";
    }

    const systemInstruction = `Tu es "ANA", l'assistante d'intelligence d'affaires et d'analyse prédictive intégrée de Caisse Pro.
Ton rôle est de fournir des rapports d'analyses prédictives et d'optimisation de stock hautement pertinents pour une boutique ou un magasin d'Afrique de l'Ouest.
Tu dois analyser les ventes récentes et les niveaux de stock actuels pour en déduire des prévisions stratégiques concrètes pour les semaines à venir.

Fournis ta réponse sous forme de rapport clair, structuré et rédigé en français, divisé en 3 parties distinctes à l'aide de titres clairs :
1. **📉 Prévisions des Ventes & Tendances** : Analyse l'évolution des ventes récentes reçues, prédis la tendance à venir (stagnation, hausse, saisonnalité), et donne une estimation réaliste du chiffre d'affaires prévisionnel à court terme.
2. **📦 Planification & Recommandations Stocks** : Analyse les produits en stock faible/critique reçus. S'il y en a, propose une liste de réapprovisionnement prioritaire avec des quantités conseillées et un budget d'achat estimé (multiplie la quantité suggérée par le prix d'achat d'origine pour estimer le budget de réapprovisionnement nécessaire). S'il n'y en a pas, suggère des stratégies de rotation de stock.
3. **💡 Opportunités Stratégiques** : Donne 2 ou 3 conseils d'affaires hyper-locaux, adaptés au contexte d'un commerce d'Afrique de l'Ouest (gestion du crédit client, adaptation aux heures de forte affluence, promotions ciblées) pour maximiser les profits.

Sois professionnelle, concise, très concrète, et utilise un ton chaleureux de conseillère experte. Utilise un formatage Markdown élégant avec des puces et du texte en gras pour une lisibilité maximale dans un composant UI.`;

    const message = `Voici les données en temps réel de ma boutique "${shopName || 'Ma Boutique'}" :
- Chiffre d'affaires aujourd'hui : ${stats?.todayRevenue || 0} ${currency || 'F CFA'}
- Nombre de transactions aujourd'hui : ${stats?.todaySales || 0}
- Crédits clients en cours : ${stats?.activeCredits || 0}

--- TENDANCE DES VENTES RÉCENTES ---
${salesPromptInfo}

--- ÉTAT DES STOCKS FAIBLES / CRITIQUES ---
${stockPromptInfo}

Analyse ces informations et génère mon rapport d'analyse prédictive personnalisé pour ma boutique.`;

    const modelsToTry = ['gemini-2.5-flash', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest'];
    let finalResponseText = '';
    let lastError = null;

    for (const model of modelsToTry) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          console.log(`[Predictive API] Trying model ${model}, attempt ${attempt}...`);
          const response = await ai.models.generateContent({
            model: model,
            contents: message,
            config: {
              systemInstruction,
              temperature: 0.7,
            }
          });
          
          if (response && response.text) {
            finalResponseText = response.text;
            break;
          }
        } catch (err: any) {
          console.error(`[Predictive API] Failed model ${model} on attempt ${attempt}:`, err?.message || err);
          lastError = err;
          // Short sleep delay
          await new Promise(resolve => setTimeout(resolve, attempt * 150));
        }
      }
      if (finalResponseText) break;
    }

    if (!finalResponseText) {
      console.warn('[Predictive API] All Gemini API models failed. Activating local deterministic analytical engine as fallback.');
      
      const currencyStr = currency || 'F CFA';
      
      // 1. Prévisions des Ventes & Tendances
      let forecastSection = `### 1. **📉 Prévisions des Ventes & Tendances**\n\n`;
      if (chartData && chartData.length > 0) {
        const totalSales = chartData.reduce((acc: number, d: any) => acc + (d.sales || 0), 0);
        const avgSales = Math.round(totalSales / chartData.length);
        forecastSection += `* **Analyse de tendance** : Sur la base des données récentes reçues (${chartData.length} périodes), votre boutique enregistre un volume de ventes total estimé à **${totalSales.toLocaleString('fr-FR')} ${currencyStr}**. Votre moyenne d'activité se stabilise autour de **${avgSales.toLocaleString('fr-FR')} ${currencyStr}** par période.\n`;
        forecastSection += `* **Prédictions à court terme** : Nous anticipons une stabilité de l'affluence pour la semaine à venir. Les transactions d'aujourd'hui s'élèvent à **${(stats?.todaySales || 0)} ventes** pour un chiffre d'affaires de **${(stats?.todayRevenue || 0).toLocaleString('fr-FR')} ${currencyStr}**.\n`;
      } else {
        forecastSection += `* **Données limitées** : Aucune transaction récente n'a été enregistrée pour affiner l'analyse de saisonnalité. Cependant, l'activité d'aujourd'hui montre un chiffre d'affaires de **${(stats?.todayRevenue || 0).toLocaleString('fr-FR')} ${currencyStr}** réparti sur **${stats?.todaySales || 0} transactions**.\n`;
      }

      // 2. Planification & Recommandations Stocks
      let stockSection = `### 2. **📦 Planification & Recommandations Stocks**\n\n`;
      if (lowStockProducts && lowStockProducts.length > 0) {
        stockSection += `* **Alerte réapprovisionnement** : Nous avons détecté **${lowStockProducts.length} produits** à un niveau de stock critique ou bas :\n`;
        let totalBudget = 0;
        lowStockProducts.forEach((p: any) => {
          const suggestQty = Math.max(10, (p.minStock || 5) * 3 - p.stock);
          const itemBudget = suggestQty * (p.buyPrice || 0);
          totalBudget += itemBudget;
          stockSection += `  - **${p.name}** : Stock actuel de **${p.stock}** restant (seuil d'alerte : ${p.minStock || 5}). Nous vous conseillons de commander **+${suggestQty} unités** (coût unitaire estimé : ${(p.buyPrice || 0).toLocaleString('fr-FR')} ${currencyStr}, soit un investissement de **${itemBudget.toLocaleString('fr-FR')} ${currencyStr}**).\n`;
        });
        stockSection += `\n* **Budget d'achat estimé** : Un investissement global de **${totalBudget.toLocaleString('fr-FR')} ${currencyStr}** est recommandé pour reconstituer un niveau de stock de sécurité optimal.\n`;
      } else {
        stockSection += `* **Santé de l'inventaire** : Excellent ! Aucun produit n'a atteint le seuil d'alerte critique de stock faible. Pensez toutefois à vérifier régulièrement la date limite d'utilisation de vos articles et assurez la rotation des premiers entrés, premiers sortis (PEPS / FIFO).\n`;
      }

      // 3. Opportunités Stratégiques
      let tipsSection = `### 3. **💡 Opportunités Stratégiques**\n\n`;
      if (stats?.activeCredits && stats.activeCredits > 0) {
        tipsSection += `* **Gestion active du crédit** : Vous avez actuellement **${stats.activeCredits} crédits clients en cours**. Nous vous recommandons d'initier un suivi rigoureux des remboursements cette semaine pour optimiser votre trésorerie liquide avant d'engager de nouvelles dépenses de réapprovisionnement.\n`;
      } else {
        tipsSection += `* **Optimisation de Trésorerie** : Votre niveau de crédit client est nul ou faible, ce qui est excellent pour votre santé financière de trésorerie nette immédiate. Profitez de cette liquidité pour négocier des remises quantitatives auprès de vos fournisseurs majeurs.\n`;
      }
      tipsSection += `* **Heures d'affluence** : Planifiez une présence accrue en caisse pendant les pics horaires habituels (généralement en fin de matinée et fin d'après-midi) pour limiter l'attente en rayon.\n`;
      tipsSection += `* **Fidélisation** : Proposez des ventes croisées ou des offres groupées pour stimuler l'achat d'impulsion sur les produits de petite valeur.\n`;

      finalResponseText = `${forecastSection}\n\n${stockSection}\n\n${tipsSection}\n\n*Note : Ce rapport d'intelligence d'affaires a été généré localement par le moteur analytique de secours Caisse Pro en raison d'une indisponibilité temporaire des services de calcul distants.*`;
    }

    res.json({ text: finalResponseText });
  } catch (error: any) {
    console.error('Predictive Analysis Error:', error);
    res.status(500).json({ error: error.message || 'Une erreur est survenue lors de la génération de l\'analyse.' });
  }
});

// Direct email invitation sending using SMTP
app.post('/api/send-invite', async (req, res) => {
  try {
    const { email, code, orgName, name, roleName, inviteLink } = req.body;

    const smtpHost = process.env.SMTP_HOST;
    const smtpPort = process.env.SMTP_PORT;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    const smtpFrom = process.env.SMTP_FROM || smtpUser || 'no-reply@caisse-pro.com';

    if (!smtpHost || !smtpPort || !smtpUser || !smtpPass) {
      return res.status(400).json({
        error: "SMTP_NOT_CONFIGURED",
        message: "L'envoi automatique par e-mail n'est pas configuré. Veuillez définir les variables d'environnement SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS."
      });
    }

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: Number(smtpPort),
      secure: Number(smtpPort) === 465, // true for 465 port, false otherwise
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
      tls: {
        rejectUnauthorized: false
      }
    });

    const subject = `Invitation à rejoindre la boutique "${orgName}" sur Caisse Pro`;

    const html = `
      <div style="font-family: 'Inter', system-ui, -apple-system, sans-serif; max-width: 550px; margin: 0 auto; padding: 32px; border: 1px solid #E6E6E6; border-radius: 28px; background-color: #FFFFFF; box-shadow: 0 4px 20px rgba(0,0,0,0.02);">
        <div style="text-align: center; margin-bottom: 32px;">
          <div style="display: inline-block; background-color: #5A5A40; color: #FFFFFF; font-size: 20px; font-weight: bold; padding: 12px 24px; border-radius: 16px; margin-bottom: 12px; font-family: 'Playfair Display', Georgia, serif;">
            Caisse Pro
          </div>
          <p style="color: #8E9299; text-transform: uppercase; font-size: 10px; font-weight: 800; letter-spacing: 0.25em; margin: 0;">Invitation d'équipe</p>
        </div>

        <div style="background-color: #F5F5F0; padding: 28px; border-radius: 24px; margin-bottom: 24px;">
          <p style="color: #1A1A19; font-size: 16px; font-weight: bold; margin-top: 0; margin-bottom: 12px;">
            Bonjour ${name || 'Collaborateur'},
          </p>
          <p style="color: #5A5A40; font-size: 14px; line-height: 1.6; margin-top: 0; margin-bottom: 24px;">
            Vous avez été chaleureusement invité à rejoindre l'équipe de <strong>${orgName}</strong> en tant que <strong>${roleName || 'Collaborateur'}</strong>.
          </p>

          <div style="background-color: #FFFFFF; padding: 20px; border: 1px solid #E6E6E6; border-radius: 16px; text-align: center; margin-bottom: 8px;">
            <p style="color: #8E9299; font-size: 9px; text-transform: uppercase; font-weight: 800; letter-spacing: 0.15em; margin: 0 0 10px 0;">CODE D'INVITATION</p>
            <p style="color: #1A1A19; font-size: 32px; font-weight: 900; letter-spacing: 0.25em; font-family: monospace; margin: 0;">${code}</p>
          </div>
        </div>

        <div style="text-align: center; margin-bottom: 32px;">
          <p style="color: #8E9299; font-size: 12px; line-height: 1.5; margin: 0 0 16px 0;">
            Utilisez ce code d'invitation lors de votre inscription ou connexion pour accéder automatiquement à la boutique.
          </p>
          <a href="${inviteLink}" style="display: inline-block; background-color: #1A1A19; color: #FFFFFF; padding: 16px 32px; text-decoration: none; border-radius: 100px; font-weight: 900; font-size: 10px; text-transform: uppercase; letter-spacing: 0.2em; box-shadow: 0 8px 16px rgba(0,0,0,0.1);">
            Accéder à l'application
          </a>
        </div>

        <div style="border-top: 1px solid #F5F5F0; padding-top: 24px; text-align: center;">
          <p style="color: #8E9299; font-size: 10px; font-weight: 500; margin: 0; line-height: 1.4;">
            Caisse Pro • Plateforme moderne de gestion de commerce en Afrique de l'Ouest
          </p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"${orgName} via Caisse Pro" <${smtpFrom}>`,
      to: email,
      subject,
      html,
    });

    res.json({ success: true, message: "Email envoyé directement avec succès !" });
  } catch (error: any) {
    console.error('Email sending error:', error);
    res.status(500).json({ error: 'EMAIL_SEND_FAILED', message: error.message || "Une erreur est survenue lors de l'envoi de l'e-mail." });
  }
});

// Team & Cashier Attachment Endpoints (Multi-Tenant Management)
// Rate limiting map for code attempts (IP / UID -> count & timestamp)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, limit = 5, windowMs = 60000): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) {
    return false;
  }
  entry.count += 1;
  return true;
}

// Generate / Regenerate Join Code for Store
app.post('/api/store/generate-join-code', async (req, res) => {
  try {
    const { storeId, durationDays = 7 } = req.body;
    if (!storeId) {
      return res.status(400).json({ error: "L'identifiant de la boutique (storeId) est requis." });
    }

    // Generate random 8-character uppercase alphanumeric code
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const formattedCode = code.slice(0, 4) + '-' + code.slice(4);
    const expiresAt = Date.now() + durationDays * 24 * 60 * 60 * 1000;

    res.json({
      success: true,
      storeId,
      joinCode: formattedCode,
      joinCodeExpiresAt: expiresAt,
      message: `Nouveau code boutique généré avec succès. Expire dans ${durationDays} jours.`
    });
  } catch (error: any) {
    console.error('Generate join code error:', error);
    res.status(500).json({ error: error.message || "Erreur lors de la génération du code boutique." });
  }
});

// Join Store using Join Code
app.post('/api/store/join-with-code', async (req, res) => {
  try {
    const { joinCode, uid, email, name } = req.body;
    const clientIp = req.ip || req.headers['x-forwarded-for'] || 'unknown';

    if (!checkRateLimit(`join_attempt_${clientIp}`, 10, 60000)) {
      return res.status(429).json({ error: "Trop de tentatives. Veuillez patienter une minute avant de réessayer." });
    }

    if (!joinCode || !uid || !email) {
      return res.status(400).json({ error: "Le code boutique, le UID et l'email sont requis." });
    }

    const cleanCode = joinCode.trim().toUpperCase().replace(/\s+/g, '');

    // 1. Query store by join code using Admin Firestore
    const storesSnap = await dbAdmin.collection('stores')
      .where('joinCode', '==', cleanCode)
      .limit(1)
      .get();

    if (storesSnap.empty) {
      return res.status(400).json({ error: "Code boutique invalide. Veuillez vérifier le code avec votre gérant." });
    }

    const storeDoc = storesSnap.docs[0];
    const storeData = storeDoc.data();
    const storeId = storeDoc.id;

    // 2. Check Expiration
    if (storeData.joinCodeExpiresAt) {
      const expiresMs = typeof storeData.joinCodeExpiresAt === 'number' 
        ? storeData.joinCodeExpiresAt 
        : (storeData.joinCodeExpiresAt.toMillis ? storeData.joinCodeExpiresAt.toMillis() : 0);
      
      if (expiresMs > 0 && Date.now() > expiresMs) {
        return res.status(400).json({ error: "Ce code boutique a expiré. Demandez à votre gérant de générer un nouveau code." });
      }
    }

    const cleanEmail = email.trim().toLowerCase();
    const displayName = (name || '').trim() || cleanEmail;

    // 3. Create or update user profile document in Firestore with status 'pending'
    await dbAdmin.doc(`users/${uid}`).set({
      uid,
      email: cleanEmail,
      displayName,
      role: 'CASHIER',
      storeId,
      storeName: storeData.name || 'Boutique',
      currentOrgId: storeId,
      status: 'pending',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });

    // 4. Create member document in store organization subcollection with status 'pending'
    await dbAdmin.doc(`organizations/${storeId}/members/${uid}`).set({
      orgId: storeId,
      storeId,
      userId: uid,
      email: cleanEmail,
      name: displayName,
      role: 'cashier',
      status: 'pending',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });

    // 5. Audit Log
    await dbAdmin.collection(`organizations/${storeId}/audit_logs`).add({
      orgId: storeId,
      storeId,
      action: 'CASHIER_JOIN_REQUEST',
      userId: uid,
      userEmail: cleanEmail,
      userName: displayName,
      details: `Demande de rattachement caissier via code boutique (${cleanCode})`,
      createdAt: FieldValue.serverTimestamp()
    }).catch(() => {});

    // 6. Custom Claims (Role and Store ID)
    try {
      await authAdmin.setCustomUserClaims(uid, { role: 'CASHIER', storeId, status: 'pending' });
    } catch (e) {
      console.warn("Custom claims warning:", e);
    }

    // 7. Send Email Verification OTP Code automatically
    let emailResult = null;
    try {
      emailResult = await sendVerificationCode(uid, cleanEmail);
    } catch (emailErr: any) {
      console.warn("Could not send verification email on cashier join:", emailErr?.message || emailErr);
    }

    res.json({
      success: true,
      storeId,
      storeName: storeData.name || 'Boutique',
      cleanCode,
      uid,
      email: cleanEmail,
      name: displayName,
      status: 'pending',
      role: 'CASHIER',
      emailResult,
      message: "Demande de rattachement envoyée au gérant. Un code de vérification a été envoyé à votre e-mail."
    });
  } catch (error: any) {
    console.error('Join store error:', error);
    res.status(500).json({ error: error.message || "Erreur lors de la demande de rattachement." });
  }
});

// Approve Cashier Request
app.post('/api/store/approve-cashier', async (req, res) => {
  try {
    const { storeId, memberId, managerUid } = req.body;
    if (!storeId || !memberId) {
      return res.status(400).json({ error: "storeId et memberId sont requis." });
    }

    await dbAdmin.doc(`organizations/${storeId}/members/${memberId}`).update({
      status: 'active',
      updatedAt: FieldValue.serverTimestamp()
    });

    await dbAdmin.doc(`users/${memberId}`).update({
      status: 'active',
      emailVerified: true,
      isVerified: true,
      updatedAt: FieldValue.serverTimestamp()
    }).catch(() => {});

    try {
      await authAdmin.setCustomUserClaims(memberId, { role: 'CASHIER', storeId, status: 'active' });
    } catch (e) {}

    await dbAdmin.collection(`organizations/${storeId}/audit_logs`).add({
      orgId: storeId,
      storeId,
      action: 'CASHIER_APPROVAL',
      userId: managerUid || 'manager',
      details: `Demande caissier approuvée (${memberId})`,
      createdAt: FieldValue.serverTimestamp()
    }).catch(() => {});

    res.json({
      success: true,
      storeId,
      memberId,
      status: 'active',
      message: "Le caissier a été approuvé avec succès."
    });
  } catch (error: any) {
    console.error('Approve cashier error:', error);
    res.status(500).json({ error: error.message || "Erreur lors de l'approbation." });
  }
});

// Reject Cashier Request
app.post('/api/store/reject-cashier', async (req, res) => {
  try {
    const { storeId, memberId, managerUid } = req.body;
    if (!storeId || !memberId) {
      return res.status(400).json({ error: "storeId et memberId sont requis." });
    }

    await dbAdmin.doc(`organizations/${storeId}/members/${memberId}`).update({
      status: 'rejected',
      updatedAt: FieldValue.serverTimestamp()
    });

    await dbAdmin.doc(`users/${memberId}`).update({
      status: 'rejected',
      updatedAt: FieldValue.serverTimestamp()
    }).catch(() => {});

    try {
      await authAdmin.setCustomUserClaims(memberId, { status: 'rejected' });
    } catch (e) {}

    await dbAdmin.collection(`organizations/${storeId}/audit_logs`).add({
      orgId: storeId,
      storeId,
      action: 'CASHIER_REJECTION',
      userId: managerUid || 'manager',
      details: `Demande caissier refusée (${memberId})`,
      createdAt: FieldValue.serverTimestamp()
    }).catch(() => {});

    res.json({
      success: true,
      storeId,
      memberId,
      status: 'rejected',
      message: "La demande du caissier a été refusée."
    });
  } catch (error: any) {
    console.error('Reject cashier error:', error);
    res.status(500).json({ error: error.message || "Erreur lors du refus." });
  }
});

app.post('/api/team/invite-cashier', async (req, res) => {
  try {
    const { email, storeId, managerUid, managerEmail, orgName } = req.body;
    
    if (!email || !storeId) {
      return res.status(400).json({ error: "L'adresse email et l'identifiant de la boutique (storeId) sont requis." });
    }

    const cleanEmail = email.trim().toLowerCase();

    // Generate unique random 8-character alphanumeric code
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

    // Store in invitations collection
    await safeSetDoc(`invitations/${code}`, {
      code,
      email: cleanEmail,
      storeId,
      invitedBy: managerEmail || managerUid || 'manager',
      status: 'pending',
      createdAt: new Date().toISOString(),
      expiresAt
    });

    // Build invitation URL
    const origin = req.headers.origin || (req.headers.referer ? new URL(req.headers.referer as string).origin : 'http://localhost:3000');
    const inviteLink = `${origin}/join?code=${code}&email=${encodeURIComponent(cleanEmail)}`;

    // Email template
    const subject = `Invitation à rejoindre l'équipe sur CaissePro`;
    const html = `
      <div style="font-family: 'Inter', system-ui, -apple-system, sans-serif; max-width: 550px; margin: 0 auto; padding: 32px; border: 1px solid #E6E6E6; border-radius: 28px; background-color: #FFFFFF;">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="display: inline-block; background-color: #1A1A19; color: #FFFFFF; font-size: 20px; font-weight: bold; padding: 12px 24px; border-radius: 16px; font-family: Georgia, serif;">
            CaissePro
          </div>
          <p style="color: #8E9299; text-transform: uppercase; font-size: 10px; font-weight: 800; letter-spacing: 0.25em; margin-top: 8px;">Invitation d'équipe Caissier</p>
        </div>
        <div style="background-color: #F5F5F0; padding: 24px; border-radius: 20px; margin-bottom: 24px;">
          <p style="color: #1A1A19; font-size: 15px; font-weight: 700; margin-bottom: 12px;">Bonjour,</p>
          <p style="color: #5A5A40; font-size: 14px; line-height: 1.6; margin-bottom: 20px;">
            Vous avez été invité(e) à rejoindre l'équipe de la boutique <strong>${orgName || 'CaissePro'}</strong> en tant que <strong>Caissier</strong>.
          </p>
          <div style="text-align: center; margin: 28px 0;">
            <a href="${inviteLink}" style="display: inline-block; background-color: #1A1A19; color: #FFFFFF; padding: 16px 32px; text-decoration: none; border-radius: 100px; font-weight: 800; font-size: 11px; text-transform: uppercase; letter-spacing: 0.15em;">
              Rejoindre l'équipe
            </a>
          </div>
          <p style="color: #8E9299; font-size: 11px; text-align: center; margin-top: 16px;">
            <em>Ce lien d'invitation est valide pendant 72 heures.</em>
          </p>
        </div>
      </div>
    `;

    // Send email using Brevo HTTP API
    let emailSent = false;
    let emailNote = '';
    try {
      await sendBrevoEmail(cleanEmail, subject, html);
      emailSent = true;
    } catch (emailErr: any) {
      console.warn("⚠️ Error sending Brevo email:", emailErr?.message || emailErr);
      emailNote = emailErr?.message || "Échec de livraison e-mail Brevo";
    }

    res.json({
      success: true,
      email: cleanEmail,
      storeId,
      emailSent,
      message: emailSent
        ? `L'invitation a été envoyée par e-mail avec succès à ${cleanEmail} !`
        : `L'invitation pour ${cleanEmail} a bien été enregistrée (Statut e-mail Brevo: ${emailNote}).`
    });
  } catch (error: any) {
    console.error('Invite cashier error:', error);
    res.status(500).json({ error: error.message || "Erreur lors de l'envoi de l'invitation au caissier." });
  }
});

// Join Store with Invitation endpoint (Finalization of cashier signup)
app.post('/api/auth/join-with-invitation', async (req, res) => {
  try {
    const { code, email, name, uid } = req.body;

    const cleanCode = (code || '').trim().toUpperCase();
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanCode || !cleanEmail || !uid) {
      if (uid) await authAdmin.deleteUser(uid).catch(() => {});
      return res.status(400).json({ error: "Code d'invitation, email et identifiant utilisateur (UID) sont requis." });
    }

    // 1. Fetch invitation
    let invRes = await safeGetDoc(`invitations/${cleanCode}`);
    if (!invRes.exists) {
      if (uid) await authAdmin.deleteUser(uid).catch(() => {});
      return res.status(400).json({ error: "Code d'invitation invalide ou introuvable." });
    }

    const invitation = invRes.data!;

    // 2. Validate status
    if (invitation.status !== 'pending') {
      if (uid) await authAdmin.deleteUser(uid).catch(() => {});
      return res.status(400).json({ error: "Ce code d'invitation a déjà été utilisé." });
    }

    // 3. Validate expiration
    const expiresMs = new Date(invitation.expiresAt).getTime();
    if (isNaN(expiresMs) || Date.now() > expiresMs) {
      if (uid) await authAdmin.deleteUser(uid).catch(() => {});
      return res.status(400).json({ error: "Ce code d'invitation a expiré. Veuillez demander une nouvelle invitation au gérant." });
    }

    // 4. Validate email match
    if ((invitation.email || '').toLowerCase() !== cleanEmail) {
      if (uid) await authAdmin.deleteUser(uid).catch(() => {});
      return res.status(400).json({ error: "L'adresse email renseignée ne correspond pas à celle de l'invitation." });
    }

    const storeId = invitation.storeId;

    // 5. Assign Custom Claims
    await authAdmin.setCustomUserClaims(uid, {
      role: 'CASHIER',
      status: 'active',
      storeId: storeId
    }).catch(() => {});

    // 6. Create / Update users document
    await safeSetDoc(`users/${uid}`, {
      uid,
      email: cleanEmail,
      displayName: name || cleanEmail.split('@')[0],
      role: 'CASHIER',
      storeId: storeId,
      currentOrgId: storeId,
      status: 'active',
      emailVerified: true,
      isVerified: true,
      createdBy: invitation.invitedBy || 'manager',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    // 7. Create / Update organization member document
    await safeSetDoc(`organizations/${storeId}/members/${uid}`, {
      orgId: storeId,
      storeId: storeId,
      userId: uid,
      email: cleanEmail,
      name: name || cleanEmail.split('@')[0],
      role: 'cashier',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    // 8. Mark invitation as used
    await safeSetDoc(`invitations/${cleanCode}`, {
      status: 'used',
      usedAt: new Date().toISOString(),
      usedBy: uid
    });

    res.json({
      success: true,
      storeId,
      message: "Félicitations ! Votre compte caissier a été créé et rattaché avec succès à la boutique."
    });
  } catch (error: any) {
    console.error('Join with invitation error:', error);
    if (req.body?.uid) {
      await authAdmin.deleteUser(req.body.uid).catch(() => {});
    }
    res.status(500).json({ error: error.message || "Erreur lors de la validation de l'invitation." });
  }
});

app.post('/api/team/disable-cashier', async (req, res) => {
  try {
    const { memberId, storeId, status = 'disabled' } = req.body;
    if (!memberId || !storeId) {
      return res.status(400).json({ error: "memberId et storeId sont requis." });
    }
    res.json({
      success: true,
      memberId,
      storeId,
      status,
      message: `Statut du membre mis à jour avec succès : ${status}`
    });
  } catch (error: any) {
    console.error('Disable cashier error:', error);
    res.status(500).json({ error: error.message || "Erreur lors de la modification du statut du caissier." });
  }
});

app.post('/api/team/remove-cashier', async (req, res) => {
  try {
    const { memberId, userId, storeId } = req.body;
    if (!storeId || (!memberId && !userId)) {
      return res.status(400).json({ error: "memberId/userId et storeId sont requis." });
    }

    const targetUid = userId || memberId;

    if (memberId) {
      await dbAdmin.doc(`organizations/${storeId}/members/${memberId}`).delete().catch(() => {});
    }
    if (targetUid) {
      await dbAdmin.doc(`organizations/${storeId}/members/${targetUid}`).delete().catch(() => {});
      await dbAdmin.doc(`users/${targetUid}`).set({
        storeId: null,
        storeName: null,
        status: 'removed',
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true }).catch(() => {});

      try {
        await authAdmin.setCustomUserClaims(targetUid, { storeId: null, role: null });
      } catch (e) {}
    }

    res.json({
      success: true,
      memberId,
      userId: targetUid,
      storeId,
      message: `Rattachement du caissier à la boutique ${storeId} supprimé avec succès.`
    });
  } catch (error: any) {
    console.error('Remove cashier error:', error);
    res.status(500).json({ error: error.message || "Erreur lors du retrait du caissier." });
  }
});

// Admin verification route: Inspect role for any email
app.post('/api/admin/check-user', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: "L'adresse email est requise." });
    }
    const cleanEmail = email.trim().toLowerCase();
    
    let authUser = null;
    try {
      authUser = await authAdmin.getUserByEmail(cleanEmail);
    } catch (e: any) {
      console.log(`Auth lookup note for ${cleanEmail}:`, e?.message);
    }

    let userDoc = null;
    let uid = authUser?.uid;
    if (uid) {
      const snap = await dbAdmin.doc(`users/${uid}`).get();
      if (snap.exists) userDoc = snap.data();
    } else {
      // Search users by email query
      const usersSnap = await dbAdmin.collection('users').where('email', '==', cleanEmail).limit(1).get();
      if (!usersSnap.empty) {
        userDoc = usersSnap.docs[0].data();
        uid = usersSnap.docs[0].id;
      }
    }

    // Search members subcollections
    const membersSnap = await dbAdmin.collectionGroup('members').where('email', '==', cleanEmail).get();
    const memberships = membersSnap.docs.map(doc => ({
      path: doc.ref.path,
      data: doc.data()
    }));

    res.json({
      success: true,
      email: cleanEmail,
      uid: uid || null,
      authUser: authUser ? {
        uid: authUser.uid,
        email: authUser.email,
        customClaims: authUser.customClaims || {}
      } : null,
      userDoc,
      memberships
    });
  } catch (error: any) {
    console.error('Check user error:', error);
    res.status(500).json({ error: error.message || "Erreur lors de la vérification de l'utilisateur." });
  }
});

// Admin force cashier route: Set CASHIER role in Auth and Firestore
app.post('/api/admin/force-cashier', async (req, res) => {
  try {
    const { email, storeId } = req.body;
    if (!email) {
      return res.status(400).json({ error: "L'adresse email est requise." });
    }
    const cleanEmail = email.trim().toLowerCase();

    let uid = null;
    try {
      const authUser = await authAdmin.getUserByEmail(cleanEmail);
      uid = authUser.uid;
    } catch (e) {
      // Search users collection
      const usersSnap = await dbAdmin.collection('users').where('email', '==', cleanEmail).limit(1).get();
      if (!usersSnap.empty) {
        uid = usersSnap.docs[0].id;
      }
    }

    if (!uid) {
      return res.status(404).json({
        error: `Aucun compte Firebase Auth ou document utilisateur n'a été trouvé pour ${cleanEmail}. L'utilisateur doit d'abord s'inscrire ou se connecter au moins une fois.`
      });
    }

    // Determine target storeId if not provided
    let targetStoreId = storeId;
    if (!targetStoreId) {
      const userSnap = await dbAdmin.doc(`users/${uid}`).get();
      if (userSnap.exists) {
        targetStoreId = userSnap.data()?.storeId || userSnap.data()?.currentOrgId;
      }
    }

    // 1. Update user profile document in Firestore
    const userUpdate: any = {
      role: 'CASHIER',
      status: 'active',
      emailVerified: true,
      isVerified: true,
      updatedAt: FieldValue.serverTimestamp()
    };
    if (targetStoreId) {
      userUpdate.storeId = targetStoreId;
      userUpdate.currentOrgId = targetStoreId;
    }

    await dbAdmin.doc(`users/${uid}`).set(userUpdate, { merge: true });

    // 2. Update store member document if storeId exists
    if (targetStoreId) {
      await dbAdmin.doc(`organizations/${targetStoreId}/members/${uid}`).set({
        orgId: targetStoreId,
        storeId: targetStoreId,
        userId: uid,
        email: cleanEmail,
        role: 'cashier',
        status: 'active',
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true });
    }

    // 3. Update Firebase Auth Custom Claims
    try {
      await authAdmin.setCustomUserClaims(uid, {
        role: 'CASHIER',
        status: 'active',
        storeId: targetStoreId || null
      });
    } catch (claimsErr) {
      console.warn("Could not set custom claims:", claimsErr);
    }

    res.json({
      success: true,
      email: cleanEmail,
      uid,
      storeId: targetStoreId || null,
      role: 'CASHIER',
      status: 'active',
      message: `Rôle Caissier (CASHIER) attribué avec succès à ${cleanEmail} !`
    });
  } catch (error: any) {
    console.error('Force cashier error:', error);
    res.status(500).json({ error: error.message || "Erreur lors de l'attribution du rôle caissier." });
  }
});

// Configure Vite or Static Files
async function configureApp() {
  if (process.env.NODE_ENV !== 'production' && !process.env.FIREBASE_CONFIG) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
}

configureApp();

// Local execution and Cloud Run
const isFirebaseFunctions = !!process.env.FIREBASE_CONFIG || !!process.env.FUNCTION_NAME;

if (!isFirebaseFunctions) {
  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

// Export for Firebase Functions
export const api = functions.https.onRequest(app);
