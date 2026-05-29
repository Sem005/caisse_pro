# --- Étape 1 : Construction (Build) ---
FROM node:20-alpine AS builder

WORKDIR /app

# Copier les fichiers de dépendances de manière à profiter du cache Docker
COPY package*.json ./

# Installer toutes les dépendances (y compris les devDependencies indispensables au build)
RUN npm ci

# Copier le reste du code de l'application
COPY . .

# Construire l'interface React + compiler le serveur Express (Vite + esbuild)
RUN npm run build

# --- Étape 2 : Production ---
FROM node:20-alpine AS runner

WORKDIR /app

# Définir l'environnement en production
ENV NODE_ENV=production
ENV PORT=3000

# Copier à nouveau package.json pour installer les dépendances de production uniquement
COPY package*.json ./

# Installer uniquement les dépendances nécessaires à l'exécution (sans les outils de dev)
RUN npm ci --omit=dev

# Copier les fichiers compilés de l'étape précédente (builder)
COPY --from=builder /app/dist ./dist

# Exposer le port de l'application (3000 par défaut)
EXPOSE 3000

# Lancer le serveur de production
CMD ["npm", "start"]
