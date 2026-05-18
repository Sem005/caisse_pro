import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Gemini API Initialization
  const genAI = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY || '',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  // API Routes
  app.post('/api/chat', async (req, res) => {
    try {
      const { message } = req.body;
      
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        console.error('GEMINI_API_KEY is missing');
        return res.status(500).json({ error: 'La clé API Gemini n\'est pas configurée. Veuillez l\'ajouter dans les Secrets de l\'application.' });
      }

      // Re-initialize or use the provided one to ensure fresh environment variables
      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const modelName = 'gemini-flash-latest';
      const chat = ai.chats.create({
        model: modelName,
        config: {
          systemInstruction: `Tu es "ANA", un assistant expert pour la plateforme "Caisse Pro". 
          Ton rôle est d'aider les commerçants d'Afrique de l'Ouest (Bénin, Togo, Côte d'Ivoire...) à gérer leur caisse, leur stock et leurs ventes.
          Tu dois être poli, professionnel et chaleureux. 
          Réponds en français. Utilise le markdown pour formater tes réponses si nécessaire.
          Si l'utilisateur pose des questions sur l'utilisation de l'application, guide-le à travers les fonctionnalités de Dashboard (Tableau de bord), POS (Caisse), Inventaire (Inventaire) et Rapports (Historique).`,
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

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files from the dist directory
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
