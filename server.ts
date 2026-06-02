import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import * as functions from 'firebase-functions';
import nodemailer from 'nodemailer';

dotenv.config();

const app = express();
app.use(express.json());

// API Routes
app.post('/api/chat', async (req, res) => {
  try {
    const { message, history, lowStockProducts } = req.body;
    
    // On Firebase Functions, we prioritize using the secret if defined, 
    // otherwise fallback to environment variables
    const apiKey = process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      console.error('GEMINI_API_KEY is missing');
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

    const modelName = 'gemini-3.5-flash';
    const chat = ai.chats.create({
      model: modelName,
      history: history || [],
      config: {
        systemInstruction,
      },
    });

    const response = await chat.sendMessage({ message });
    
    if (!response || !response.text) {
      throw new Error('Réponse vide du modèle');
    }

    res.json({ text: response.text });
  } catch (error: any) {
    console.error('Chat error:', error);
    res.status(500).json({ error: error.message || 'Une erreur est survenue lors de la communication avec l\'IA.' });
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
