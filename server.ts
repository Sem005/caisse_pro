import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
      const { message, history } = req.body;
      
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: 'GEMINI_API_KEY is not configured' });
      }

      const model = 'gemini-3-flash-preview';
      const chat = genAI.chats.create({
        model: model,
        config: {
          systemInstruction: `Tu es "ANA", un assistant expert pour la plateforme "Caisse Pro". 
          Ton rôle est d'aider les commerçants d'Afrique de l'Ouest (Bénin, Togo, Côte d'Ivoire...) à gérer leur caisse, leur stock et leurs ventes.
          Tu dois être poli, professionnel et chaleureux. 
          Réponds en français. Utilise le markdown pour formater tes réponses si nécessaire.
          Si l'utilisateur pose des questions sur l'utilisation de l'application, guide-le à travers les fonctionnalités de Dashboard, POS, Inventaire et Rapports.`,
        },
      });

      // Simple implementation of history if needed, but for now we just send the message
      // Actually, gemini-api allows passing history to chats.create
      
      const response = await chat.sendMessage({ message });
      res.json({ text: response.text });
    } catch (error: any) {
      console.error('Chat error:', error);
      res.status(500).json({ error: error.message || 'Internal Server Error' });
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
