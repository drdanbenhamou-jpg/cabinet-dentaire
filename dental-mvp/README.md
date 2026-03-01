# 🦷 CabinetSync – Estimation Remboursement Mutuelle Dentaire

MVP fonctionnel pour cabinet dentaire permettant aux patients de déposer leur tableau de garanties mutuelle et d'obtenir une estimation de remboursement personnalisée.

---

## 📋 Fonctionnalités

### Côté Patient
- Dépôt du tableau de garanties (PDF, JPG, PNG, HEIC — max 20 MB)
- Formulaire minimal (email obligatoire, reste optionnel)
- Consentement RGPD explicite
- Lien sécurisé par token (7 jours)
- Page d'estimation claire avec code couleur (vert/orange/rouge)
- Téléchargement PDF

### Côté Dentiste (Dashboard protégé)
- Liste dossiers patients avec statut et score de confiance
- Visualisation de l'extraction IA (JSON + résumé)
- Validation/correction manuelle de l'extraction
- Saisie du plan de traitement (lignes d'actes, catégories, prix)
- Calcul automatique estimation MIN/MAX + reste à charge
- Génération PDF professionnel
- Suppression RGPD des dossiers

### IA & Extraction
- Provider LLM abstrait (OpenAI / Anthropic / Mock)
- Schéma JSON normalisé avec Zod validation
- Score de confiance multi-facteurs
- Liste d'incertitudes à vérifier
- Mode fallback manuel si IA incertaine

---

## 🚀 Installation Locale

### Prérequis
- Node.js 20+
- PostgreSQL 14+ (ou Docker)
- npm ou yarn

### 1. Cloner et installer

```bash
git clone <repo>
cd dental-mvp
npm install
```

### 2. Configuration

```bash
cp .env.example .env
# Éditer .env avec vos valeurs
```

Variables **obligatoires** :
```env
DATABASE_URL="postgresql://dental:dental_password@localhost:5432/dental_mvp"
JWT_SECRET="votre_secret_aleatoire_256bits"  # openssl rand -base64 32
NEXT_PUBLIC_BASE_URL="http://localhost:3000"
```

Variables **optionnelles** :
```env
LLM_PROVIDER="mock"          # mock (défaut), openai, anthropic
OPENAI_API_KEY="sk-..."      # si LLM_PROVIDER=openai
ANTHROPIC_API_KEY="sk-ant-..." # si LLM_PROVIDER=anthropic
EMAIL_ENABLED="false"        # true pour activer l'envoi email
```

### 3. Base de données

**Option A : Docker (recommandé)**
```bash
docker compose up db -d
```

**Option B : PostgreSQL local**
```bash
createdb dental_mvp
```

### 4. Migrations & Seed

```bash
npm run db:migrate     # Crée les tables
npm run db:generate    # Génère le client Prisma
npm run db:seed        # Crée le compte dentiste
```

**Compte dentiste créé :**
- Email: `dentiste@cabinet.fr`
- Mot de passe: `ChangeMe123!`

### 5. Lancer en développement

```bash
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000)

---

## 🌐 Routes & Pages

| Route | Description |
|-------|-------------|
| `/` | Page publique patient – upload document |
| `/dossier/[token]` | Page patient – voir son estimation |
| `/confidentialite` | Politique de confidentialité RGPD |
| `/dentiste` | Login dentiste |
| `/dentiste/dossiers` | Dashboard – liste dossiers |
| `/dentiste/dossiers/[id]` | Dossier détail (IA, devis, résultat) |
| `/api/patients/upload` | POST – upload document patient |
| `/api/patients/dossier/[token]` | GET – données dossier (patient) |
| `/api/auth/login` | POST – authentification dentiste |
| `/api/auth/logout` | POST – déconnexion |
| `/api/dentist/dossiers` | GET – liste dossiers (dentiste) |
| `/api/dentist/dossiers/[id]` | GET/DELETE – dossier détail |
| `/api/dentist/dossiers/[id]/extraction` | PATCH – corrections manuelles |
| `/api/dentist/dossiers/[id]/plan` | GET/POST – plan de traitement |
| `/api/pdf/[token]` | GET – télécharger PDF estimation |

---

## 🐳 Déploiement Docker Complet

```bash
docker compose up -d
docker compose exec app npx prisma migrate deploy
docker compose exec app npm run db:seed
```

---

## ☁️ Déploiement Cloud (Railway / Render)

### Railway
```bash
# Créer un projet Railway avec PostgreSQL
# Ajouter les variables d'environnement depuis .env.example
# Connecter le repo GitHub → deploy automatique
```

### Render
1. New Web Service → connecter repo
2. Build Command: `npm install && npx prisma generate && npm run build`
3. Start Command: `npx prisma migrate deploy && npm start`
4. Ajouter PostgreSQL comme service associé

---

## 🧪 Tests

```bash
# Tests unitaires
npm test

# Tests avec coverage
npm test -- --coverage
```

**Ce qui est testé :**
- Calcul estimation (plafonds, forfaits, % BRSS, RAC)
- Validation schémas Zod (GuaranteesSchema, PatientUploadSchema)
- Couleurs RAC selon seuils

---

## 🔒 Sécurité & RGPD

Voir `RGPD_CHECKLIST.md` pour la checklist complète.

Points clés :
- Mots de passe hashés bcrypt (factor 12)
- JWT HttpOnly cookie, expiration 8h
- Token patient expirable (7 jours)
- Suppression RGPD avec pseudonymisation
- Purge automatique 90 jours (cron à configurer)
- Pas de log du contenu des documents
- Fichiers stockés avec noms obfusqués

---

## 🤖 Providers LLM

| Provider | Config | Qualité | Coût |
|----------|--------|---------|------|
| `mock` | Aucune | Données fictives | Gratuit |
| `openai` | `OPENAI_API_KEY` | Très bon | ~0.01€/extraction |
| `anthropic` | `ANTHROPIC_API_KEY` | Excellent | ~0.015€/extraction |

Pour changer de provider sans modifier le code :
```env
LLM_PROVIDER="openai"
OPENAI_MODEL="gpt-4o"  # ou gpt-4o-mini pour moins cher
```

---

## 📧 Emails

| Provider | Config |
|----------|--------|
| `smtp` | `SMTP_HOST`, `SMTP_PORT`, etc. |
| `resend` | `RESEND_API_KEY` |
| `sendgrid` | `SENDGRID_API_KEY` |

Pour le développement : [Mailtrap](https://mailtrap.io) ou MailHog local.

---

## 📁 Structure du Projet

```
dental-mvp/
├── prisma/
│   ├── schema.prisma          # Modèle de données
│   └── seed.ts                # Compte dentiste initial
├── src/
│   ├── app/                   # Next.js App Router
│   │   ├── api/               # Routes API
│   │   ├── dossier/[token]/   # Page patient
│   │   ├── dentiste/          # Dashboard dentiste
│   │   └── confidentialite/   # Politique RGPD
│   ├── lib/
│   │   ├── db.ts              # Prisma client
│   │   ├── schemas.ts         # Zod schemas
│   │   ├── email/             # Service email
│   │   ├── estimate/          # Moteur calcul remboursement
│   │   ├── llm/               # Provider LLM abstrait
│   │   ├── ocr/               # Extraction IA
│   │   ├── pdf/               # Génération PDF
│   │   ├── security/          # JWT, bcrypt, tokens
│   │   └── storage/           # Stockage fichiers
│   └── types/                 # Types TypeScript
├── tests/
│   └── unit/                  # Tests unitaires Jest
├── docker-compose.yml
├── Dockerfile
├── RGPD_CHECKLIST.md
└── README.md
```

---

## ⚠️ Limitations MVP

1. **OCR** : Pour PDF textuels uniquement en mode local. Pour images/PDF scannés : configurer un service OCR externe (Google Vision, AWS Textract, ou Tesseract.js).
2. **BRSS** : Les bases de remboursement SS ne sont pas disponibles sans API externe → fourchette large pour les remboursements en %BRSS.
3. **Viewer document** : La visualisation inline du document patient est absente en MVP (stockage opaque pour sécurité).
4. **Purge automatique** : Le cron de 90 jours est à configurer séparément (ex: cron job Railway, GitHub Actions).

---

## 💳 Stripe – Paiements en plusieurs fois

L'appli supporte les paiements **3x, 6x, 10x** via Stripe Checkout.

### Configuration

1. Crée un compte sur [stripe.com](https://stripe.com) (gratuit)
2. Va dans **Dashboard → Développeurs → Clés API**
3. Copie tes clés dans `.env` :

```env
STRIPE_SECRET_KEY="sk_test_..."       # Clé secrète (test)
STRIPE_PUBLISHABLE_KEY="pk_test_..."  # Clé publique
STRIPE_WEBHOOK_SECRET="whsec_..."     # Pour les webhooks
```

### Webhooks (pour confirmer les paiements)

```bash
# Installer Stripe CLI
brew install stripe/stripe-cli/stripe

# Écouter en local (dev)
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

### Mode simulation

Sans clé Stripe configurée, l'appli tourne en **mode simulation** :
- L'échéancier est calculé normalement
- Le bouton de paiement affiche un message de simulation
- Aucun paiement réel n'est effectué
- Parfait pour tester

### Flux patient

1. Patient voit son estimation → clique "Payer en plusieurs fois"
2. Choisit 3x, 6x ou 10x
3. Voit l'échéancier détaillé mois par mois
4. Clique "Payer le 1er versement" → Stripe Checkout
5. Retour sur la page avec confirmation

### ⚠️ Note juridique

Vérifiez la réglementation sur le crédit à la consommation en France. Pour des montants > 200€ en plusieurs fois, des obligations légales peuvent s'appliquer (Loi Lagarde). Consultez un conseiller juridique.

---

- [ ] Intégration OCR cloud (Google Vision / AWS Textract)
- [ ] Viewer PDF inline dans le dashboard
- [ ] Calcul échéancier (3x/6x/10x)
- [ ] Export dossier patient (portabilité RGPD)
- [ ] Multi-cabinet (tenant)
- [ ] Intégration Alma/Stripe pour paiement réel
- [ ] Corrections manuelles extraction UI complète
- [ ] Notifications email dentiste à chaque étape
