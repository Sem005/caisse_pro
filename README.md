
# Caisse Pro

**Plateforme de gestion de caisse et de stock pour les commerces de l'Afrique de l'Ouest**

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-green)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-61dafb)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6)](https://www.typescriptlang.org/)
[![Firebase](https://img.shields.io/badge/Firebase-12.12-FFCA28)](https://firebase.google.com/)
[![License](https://img.shields.io/badge/License-MIT-blue)](LICENSE)

---

## 📋 Table des matières

- [À propos](#-à-propos)
- [Fonctionnalités](#-fonctionnalités)
- [Prérequis](#-prérequis)
- [Installation](#-installation)
- [Démarrage](#-démarrage)
- [Construction](#-construction)
- [Configuration](#-configuration)
- [Architecture](#-architecture)
- [Technologies](#-technologies)
- [Contribution](#-contribution)

---

## À propos

**Caisse Pro** est une solution SaaS de gestion de point de vente (POS) spécialement conçue pour les petits et moyens commerces de l'Afrique de l'Ouest (Bénin, Togo, Côte d'Ivoire, etc.). 

La plateforme offre une gestion complète de caisse, d'inventaire, et de ventes avec :
- ✅ Interface mobile-first optimisée
- ✅ Support hors-ligne
- ✅ Scan de codes-barres intégré
- ✅ Multilingue (i18n)
- ✅ Authentification Firebase sécurisée
- ✅ Synchronisation en temps réel avec Firestore
- ✅ Génération de rapports intelligents

---

## ✨ Fonctionnalités

### 🛍️ Gestion de Caisse
- **POS (Point of Sale)** : Interface intuitive de vente
- **Scan de codes-barres** : QR/Code-128/UPC via caméra
- **Panier intelligent** : Ajout, modification, suppression d'articles
- **Multiple moyens de paiement** : Espèces, mobile money, etc.

### 📦 Gestion d'Inventaire
- **Stock en temps réel** : Suivi instantané des niveaux
- **Catégories produits** : Organisation flexible
- **Alertes rupture de stock** : Notifications automatiques
- **Import/Export** : Gestion en masse des produits

### 📊 Rapports & Analyses
- **Historique des ventes** : Traçabilité complète
- **Dashboard analytique** : KPIs et tendances
- **Export rapports** : PDF, CSV

### 💳 Gestion Financière
- **Créances** : Suivi des dettes clients
- **Dépenses** : Enregistrement des frais
- **Abonnement** : Gestion des plans et facturation
- **Audit trail** : Logs complets pour conformité

### 👥 Collaboration
- **Gestion d'équipe** : Rôles et permissions (Admin, Vendeur, Manager)
- **Organisation multi-site** : Gestion multi-filiale
- **Paramètres organisationnels** : Branding et configurations

---

## 📋 Prérequis

- **Node.js** 20+ ([télécharger](https://nodejs.org/))
- **npm** ou **yarn**
- Compte **Firebase** ([créer un projet](https://console.firebase.google.com/))
- Navigateur moderne (Chrome, Firefox, Safari, Edge)

---

## 🚀 Installation

### 1. Cloner le repository

```bash
git git@github.com:Sem005/caisse_pro.git
cd caisse-pro
```

### 2. Installer les dépendances

```bash
npm install
```

### 3. Configurer les variables d'environnement

Créer un fichier `.env.local` à la racine du projet :

```env
# Google Gemini API
GEMINI_API_KEY=your_gemini_api_key_here

# Firebase Configuration
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

> **⚠️ Sécurité** : Ne jamais commit les clés d'API. Utiliser `.env.local` (ignoré par git)

---

## ⚡ Démarrage

### Mode développement

```bash
npm run dev
```

L'application sera accessible sur `http://localhost:3000`

### Mode prévisualisation (production locale)

```bash
npm run build
npm run preview
```

---

##  Construction

### Build production

```bash
npm run build
```

Génère les fichiers optimisés dans `dist/`

### Nettoyage

```bash
npm run clean
```

Supprime le dossier `dist/`

### Linting TypeScript

```bash
npm run lint
```

Vérifie la validité du code TypeScript

---

## ⚙️ Configuration

### Firebase Hosting

Le projet est configuré pour Firebase Hosting. Déployer :

```bash
npm run build
firebase deploy
```

### Firestore Rules

Les règles de sécurité sont dans `firestore.rules`

### Storage Rules

Les règles de stockage sont dans `storage.rules`

---

## 🏛️ Architecture

```
caisse-pro/
├── src/
│   ├── App.tsx                 # Point d'entrée principal
│   ├── main.tsx                # Vite entry point
│   ├── i18n.ts                 # Configuration i18n
│   ├── index.css               # Styles globaux
│   ├── components/             # Composants réutilisables
│   │   ├── Shell.tsx           # Layout principal
│   │   ├── BarcodeScanner.tsx  # Scanner QR/codes-barres
│   │   ├── TeamManagement.tsx  # Gestion équipe
│   │   ├── OrganizationSettings.tsx  # Paramètres org
│   │   └── ...
│   ├── pages/                  # Pages de la SPA
│   │   ├── Login.tsx           # Authentification
│   │   ├── Dashboard.tsx       # Tableau de bord
│   │   ├── POS.tsx             # Point de vente
│   │   ├── Inventory.tsx       # Inventaire
│   │   ├── SalesHistory.tsx    # Historique ventes
│   │   ├── Credits.tsx         # Gestion créances
│   │   ├── Expenses.tsx        # Dépenses
│   │   └── Subscription.tsx    # Abonnements
│   ├── hooks/                  # Custom React hooks
│   │   ├── useAuth.tsx         # Authentification
│   │   ├── useOrganization.tsx # Contexte org
│   │   └── useNotifications.tsx # Notifications
│   └── lib/                    # Utilitaires
│       ├── firebase.ts         # Config Firebase
│       ├── imgbb.ts            # Intégration ImgBB
│       └── utils.ts            # Fonctions utilitaires
├── public/                     # Assets statiques
├── dist/                       # Build output (généré)
├── vite.config.ts              # Config Vite
├── tsconfig.json               # Config TypeScript
├── tailwind.config.js          # Config Tailwind CSS
├── eslint.config.js            # Config ESLint
├── firebase.json               # Config Firebase
├── firestore.rules             # Règles Firestore
├── storage.rules               # Règles Storage
└── package.json                # Dépendances
```

---

## 🛠️ Technologies

### Frontend Framework
- **React 19** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool ultra-rapide

### Styling
- **Tailwind CSS 4** - Utility-first CSS
- **Tailwind Merge** - Résolution de conflits de classes

### Database & Backend
- **Firebase** - BaaS complet
  - Firestore - Base de données NoSQL
  - Authentication - Authentification sécurisée
  - Storage - Stockage de fichiers
  - Hosting - Déploiement

### État & Contexte
- **React Context API** - Gestion d'état
- **Custom Hooks** - Logique réutilisable

### Internationalisation
- **i18next** - Framework i18n
- **react-i18next** - Intégration React
- **i18next-browser-languagedetector** - Détection de langue

### Fonctionnalités
- **html5-qrcode** - Scan QR/codes-barres
- **Recharts** - Graphiques et visualisations
- **React Markdown** - Rendu Markdown
- **Motion** - Animations fluides
- **Sonner** - Notifications toast
- **Lucide React** - 2000+ icônes SVG

### Autres
- **Express** - Serveur backend optionnel
- **@google/genai** - API Gemini AI
- **date-fns** - Manipulation de dates
- **clsx** - Utilitaire conditionnels CSS
- **dotenv** - Variables d'environnement

---

## 📦 Scripts disponibles

| Commande | Description |
|----------|-------------|
| `npm run dev` | Lance le serveur de développement |
| `npm run build` | Build optimisé pour production |
| `npm run preview` | Prévisualise le build production |
| `npm run clean` | Supprime le dossier `dist/` |
| `npm run lint` | Vérifie la validité TypeScript |

---

## 🔐 Sécurité

- **Variables d'environnement** : Clés sensibles en `.env.local`
- **Firestore Rules** : Règles d'accès granulaires
- **Storage Rules** : Permissions de stockage
- **Authentication** : Firebase Auth avec JWT
- **CORS** : Configuré pour les domaines approuvés

---

## 🤝 Contribution

Les contributions sont les bienvenues ! Pour contribuer :

1. Fork le repository
2. Créer une branche (`git checkout -b feature/amelioration`)
3. Commiter les changements (`git commit -m 'Ajout: nouvelle fonctionnalité'`)
4. Push vers la branche (`git push origin feature/amelioration`)
5. Créer une Pull Request

---

## 📄 Licence

Ce projet est sous licence MIT. Voir [LICENSE](LICENSE) pour plus de détails.

---

## 📞 Support

- 📧 Email: support@caissepro.com
- 🐛 Issues: [GitHub Issues](https://github.com/yourusername/caisse-pro/issues)
- 💬 Discussion: [GitHub Discussions](https://github.com/yourusername/caisse-pro/discussions)

---

## 🙏 Remerciements

Merci à tous les contributeurs et utilisateurs qui font de Caisse Pro une solution de gestion de point de vente de qualité pour l'Afrique de l'Ouest.

---

