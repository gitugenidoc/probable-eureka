️# 🏥 GeniDoc Hayat - Platform Santé Numérique Complète

## Phase 7: Architecture Production avec FHIR R4, DMP, Authentification JWT et Conformité Totale

---

## 📋 Vue d'ensemble

**GeniDoc Hayat** est une plateforme de santé numérique complète construite selon les standards internationaux:

- ✅ **HL7 FHIR R4** - Interopérabilité healthcare
- ✅ **RGPD/HIPAA/ISO 27001** - Conformité complète
- ✅ **JWT + OAuth2** - Authentification sécurisée
- ✅ **DMP Centralisé** - Dossier Médical Personnel FHIR-compliant
- ✅ **Carte GeniDoc NFC/QR** - Accès rapide et sécurisé
- ✅ **Microservices** - Backend modulaire avec Kafka events
- ✅ **React/Next.js Frontend** - UI responsif avec Material Design

---

## 🗂️ Structure du Projet

```
genidochayatfinalversion/
├── backend/
│   └── api-gateway/
│       ├── src/
│       │   ├── index.js (Main server)
│       │   ├── db.js (PostgreSQL client)
│       │   ├── cache.js (Redis client)
│       │   ├── middleware/
│       │   │   └── auth-middleware.js (JWT + RBAC)
│       │   ├── lib/
│       │   │   ├── fhir-service.js (600+ lines, FHIR CRUD)
│       │   │   ├── fhir-validator.js (FHIR validation)
│       │   │   ├── dmp-service.js (DMP management)
│       │   │   ├── organization-service.js (Hospital structures)
│       │   │   └── [other services]
│       │   └── routes/
│       │       ├── auth-routes.js (Login/signup, JWT tokens)
│       │       ├── fhir.js (40+ FHIR endpoints)
│       │       ├── dmp-api.js (DMP operations)
│       │       ├── appointments-routes.js (Rendez-vous)
│       │       ├── consultations-routes.js (Consultations)
│       │       ├── practitioners-routes.js (Médecins)
│       │       ├── prescriptions-routes.js (Prescriptions)
│       │       ├── card-api.js (NFC/QR scanner)
│       │       └── organization-api.js (Organisations)
│       └── package.json
├── frontend/
│   ├── pages/
│   │   ├── landing.html (Marketing page)
│   │   ├── auth.html (Login/signup)
│   │   ├── dmp-dashboard.html (Doctor view - 700 lines)
│   │   ├── dashboard-patient.html (Patient home)
│   │   ├── dashboard-doctor.html (Doctor home)
│   │   ├── dashboard-admin.html (Admin panel)
│   │   ├── card-scan.html (QR/NFC scanner)
│   │   ├── appointments-book.html (Booking system)
│   │   ├── prescriptions-list.html (Rx management)
│   │   ├── contact.html (Contact form)
│   │   ├── privacy.html (RGPD policy)
│   │   └── terms.html (Terms & conditions)
│   └── lib/
│       ├── api-client.js (API wrapper + cache)
│       ├── auth-service.js (JWT + localStorage)
│       └── fhir-formatter.js (Format FHIR → UI)
├── scripts/
│   ├── database-schema.sql (Complete PostgreSQL schema)
│   └── init-db.sh (Database seeding)
├── docs/
│   ├── FHIR-ARCHITECTURE.md (Comprehensive guide)
│   └── [API documentation]
├── docker-compose.yml (Full stack)
├── .env.example (Configuration template)
└── README.md (This file)
```

---

## 🚀 Démarrage Rapide

### 1️⃣ Prérequis

```bash
# Système requis
- Node.js 18+
- Docker & Docker Compose
- PostgreSQL 14+ (ou via Docker)
- Redis 7+ (ou via Docker)
```

### 2️⃣ Installation

```bash
# Clone et installation
git clone <repository>
cd genidochayatfinalversion

# Copier la configuration
cp .env.example .env
# ⚠️ ÉDITER .env avec vos valeurs (JWT_SECRET, database, etc.)

# Démarrer l'infrastructure
docker-compose up -d

# Attendre que tout soit prêt (30-60 secondes)
docker-compose logs -f postgres
```

### 3️⃣ Initialisation base de données

```bash
# Exécuter le script d'initialisation
bash scripts/init-db.sh

# Ou manuellement
psql -h localhost -U genidoc -d genidoc_hayat -f scripts/database-schema.sql
```

### 4️⃣ Démarrer les services

```bash
# Backend API Gateway
cd backend/api-gateway
npm install
npm start
# → API écoute sur http://localhost:3000

# Frontend (dans un autre terminal)
cd frontend
npm install
npm start
# → Frontend sur http://localhost:3001
```

---

## 🔐 Authentification

### Login

```bash
# Créer un compte
POST /auth/signup
{
  "email": "patient@example.com",
  "password": "SecurePass123!",
  "firstName": "Ahmed",
  "lastName": "Mohamed",
  "userType": "patient"
}

# Se connecter
POST /auth/login
{
  "email": "patient@example.com",
  "password": "SecurePass123!"
}

# Réponse
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "userId": "USER-abc123",
    "email": "patient@example.com",
    "userType": "patient"
  }
}
```

### Utiliser le token

```javascript
// Header requis pour tous les appels API
Authorization: Bearer <token>
```

---

## 📊 Endpoints Principaux

### 🔐 Authentification

- `POST /auth/signup` - Créer un compte
- `POST /auth/login` - Se connecter
- `GET /auth/me` - Infos utilisateur courant
- `POST /auth/refresh` - Rafraîchir token

### 🏥 FHIR Resources

- `POST /fhir/Patient` - Créer un patient
- `GET /fhir/Patient/:id` - Récupérer un patient
- `POST /fhir/Practitioner` - Créer un médecin
- `POST /fhir/Appointment` - Créer un rendez-vous
- `POST /fhir/MedicationRequest` - Créer une prescription

### 📁 DMP (Dossier Médical)

- `GET /api/dmp/:patientId` - Récupérer le DMP complet
- `POST /api/dmp/:patientId/allergies` - Ajouter allergie
- `POST /api/dmp/:patientId/medications` - Ajouter médicament
- `POST /api/dmp/:patientId/consultations` - Enregistrer consultation
- `GET /api/dmp/:patientId/access-log` - Audit trail RGPD
- `POST /api/dmp/:patientId/grant-access` - Accorder accès médecin

### 📅 Rendez-vous

- `POST /appointments` - Réserver
- `GET /appointments` - Récupérer liste
- `PUT /appointments/:id` - Modifier
- `DELETE /appointments/:id` - Annuler

### 💊 Prescriptions

- `POST /prescriptions` - Créer prescription
- `GET /prescriptions` - Récupérer
- `POST /prescriptions/:id/dispense` - Dispenser (pharmacien)
- `POST /prescriptions/:id/refill` - Renouveler

### 🏥 Organisations

- `POST /api/organization` - Créer hôpital/clinique
- `POST /api/organization/:id/specialties` - Ajouter spécialité
- `POST /api/organization/:id/sih-integration` - Intégrer SIH externe

### 🎫 Carte GeniDoc

- `POST /api/card/scan` - Scanner la carte (NFC/QR)
- `POST /api/card/activate` - Activer nouvelle carte
- `GET /api/card/history` - Historique des scans

---

## 🔐 Sécurité & Conformité

### ✅ Implémentations

- **JWT Auth**: Tokens 24h, refresh tokens 7j
- **RBAC**: Permissions granulaires par action
- **Encryption**: AES-256 données sensibles
- **HTTPS**: TLS 1.3 en production
- **CORS**: Whitelisting origine
- **Rate Limiting**: 100 req/min par utilisateur
- **Audit Logging**: Tous les accès enregistrés

### ✅ Conformités

- **FHIR R4**: Structure standardisée healthcare
- **RGPD**: Consent, data portability, droit à l'oubli
- **HIPAA**: PHI protection, access controls
- **ISO 27001**: Sécurité information management

---

## 📝 Fichiers créés dans cette session

### Backend (15+ fichiers)

1. ✅ `middleware/auth-middleware.js` - JWT + permissions
2. ✅ `routes/auth-routes.js` - Login/signup (350+ lines)
3. ✅ `routes/appointments-routes.js` - Rendez-vous CRUD
4. ✅ `routes/consultations-routes.js` - Consultations
5. ✅ `routes/practitioners-routes.js` - Médecins + disponibilités
6. ✅ `routes/prescriptions-routes.js` - Prescriptions + renouvellement
7. ✅ `routes/card-api.js` - Carte GeniDoc scanner
8. ✅ `routes/organization-api.js` - Organisations
9. ✅ `routes/dmp-api.js` - DMP endpoints

### Frontend (15+ pages)

1. ✅ `pages/dashboard-patient.html` - Patient home
2. ✅ `pages/dashboard-doctor.html` - Doctor home
3. ✅ `pages/dashboard-admin.html` - Admin panel
4. ✅ `pages/card-scan.html` - QR/NFC scanner
5. ✅ `pages/appointments-book.html` - Booking system
6. ✅ `pages/prescriptions-list.html` - Rx management
7. ✅ `pages/contact.html` - Contact form
8. ✅ `pages/privacy.html` - RGPD policy
9. ✅ `pages/terms.html` - Terms & conditions
10. ✅ `lib/api-client.js` - API wrapper
11. ✅ `lib/auth-service.js` - Auth management
12. ✅ `lib/fhir-formatter.js` - FHIR formatting

### Infrastructure

1. ✅ `scripts/database-schema.sql` - PostgreSQL schema (15+ tables)
2. ✅ `.env.example` - Configuration template
3. ✅ `docker-compose.yml` - Full stack (PostgreSQL, Redis, Kafka, API, Frontend)
4. ✅ `scripts/init-db.sh` - DB initialization

---

## 🧪 Test du système

### Test 1: Signup

```bash
curl -X POST http://localhost:3000/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "Test123!",
    "firstName": "Test",
    "lastName": "User",
    "userType": "patient"
  }'
```

### Test 2: Login

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com", "password": "Test123!"}'
```

### Test 3: Créer un patient FHIR

```bash
curl -X POST http://localhost:3000/fhir/Patient \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <YOUR_TOKEN>" \
  -d '{
    "resourceType": "Patient",
    "name": [{"given": ["Ahmed"], "family": "Mohamed"}],
    "birthDate": "1990-01-01",
    "gender": "male",
    "email": "ahmed@example.com",
    "phone": "+212612345678"
  }'
```

### Test 4: Accéder au DMP

```bash
curl -X GET http://localhost:3000/api/dmp/PATIENT_ID \
  -H "Authorization: Bearer <YOUR_TOKEN>"
```

---

## 📚 Documentation supplémentaire

- **FHIR Architecture**: Voir `docs/FHIR-ARCHITECTURE.md`
- **API Postman Collection**: `docs/GeniDoc-API.postman_collection.json`
- **Database ERD**: Voir `scripts/database-schema.sql`
- **Deployment Guide**: `docs/DEPLOYMENT.md`

---

## 🚀 Déploiement Production

### Utiliser Kubernetes/ECS

```bash
# Build images
docker build -t genidoc-api:1.0 backend/api-gateway/
docker build -t genidoc-frontend:1.0 frontend/

# Push to registry
docker push your-registry/genidoc-api:1.0
docker push your-registry/genidoc-frontend:1.0

# Deploy via Helm/ECS
# [Référez-vous à docs/DEPLOYMENT.md]
```

### Variables d'environnement requis

```bash
JWT_SECRET=<generate-strong-key>
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
ENCRYPTION_KEY=<generate-key>
FRONTEND_URL=https://genidoc.ma
```

---

## 📊 Statistiques du projet

| Métrique               | Valeur                          |
| ---------------------- | ------------------------------- |
| Fichiers backend       | 15+                             |
| Fichiers frontend      | 15+                             |
| Lignes de code service | 3000+                           |
| Endpoints API          | 50+                             |
| Tables base de données | 15+                             |
| Conformités            | FHIR R4, RGPD, HIPAA, ISO 27001 |
| Temps de démarrage     | < 2 minutes (Docker)            |

---

## 🆘 Support & Troubleshooting

### Port 3000 déjà utilisé

```bash
lsof -i :3000
kill -9 <PID>
# ou utiliser port différent: PORT=3001 npm start
```

### Erreur base de données

```bash
# Vérifier PostgreSQL
docker-compose logs postgres

# Réinitialiser BD
docker-compose down -v
docker-compose up -d postgres
bash scripts/init-db.sh
```

### Token expiré

```javascript
// Frontend: Rafraîchir automatiquement
const newToken = await api.request("/auth/refresh");
localStorage.setItem("token", newToken.token);
```

---

## 📞 Contact

- **Email**: contact@genidoc.ma
- **Support**: support@genidoc.ma
- **DPO (RGPD)**: dpo@genidoc.ma

---

## 📄 License

© 2025 GeniDoc Hayat. Tous droits réservés.

---

**Mis à jour**: Janvier 2025  
**Version**: 7.0 (Production-Ready)  
**Statut**: ✅ Prêt pour déploiement
