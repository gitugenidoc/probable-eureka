# Architecture HL7 FHIR - GeniDoc Hayat

**Version:** 1.0.0  
**Date:** Mai 2026  
**Conforme:** HL7 FHIR R4, RGPD, HIPAA, ISO 27001

---

## 📋 Table des matières

1. [Vue d'ensemble](#vue-densemble)
2. [Architecture](#architecture)
3. [Ressources FHIR](#ressources-fhir)
4. [API Endpoints](#api-endpoints)
5. [DMP - Dossier Médical Personnel](#dmp--dossier-médical-personnel)
6. [Interopérabilité](#interopérabilité)
7. [Sécurité & Conformité](#sécurité--conformité)
8. [Exemples d'utilisation](#exemples-dutilisation)

---

## Vue d'ensemble

GeniDoc Hayat est une plateforme de santé **interopérable** basée sur **HL7 FHIR R4** qui permet à différents systèmes d'information hospitaliers (SIH) de communiquer et partager les données médicales des patients de manière sécurisée et conforme.

### Objectifs principaux

- ✅ **Centralisation du DMP** - Un dossier médical unique et accessible
- ✅ **Interopérabilité** - Communication avec Cardio, Pharmacie, Facturation, SIH
- ✅ **Sécurité** - Chiffrement, authentification, audit trail
- ✅ **Conformité** - RGPD, HIPAA, ISO 27001
- ✅ **Accessibilité** - Les médecins accèdent au DMP via carte GeniDoc

---

## Architecture

### Flux de données global

```
┌─────────────────────────────────────────────────────────────┐
│                  GeniDoc Hayat Platform                      │
│  (FHIR API Gateway + DMP Central + Card System)             │
└─────────────────────────────────────────────────────────────┘
         ↑                ↑                ↑                ↑
         │                │                │                │
    ┌────────┐      ┌──────────┐     ┌──────────┐      ┌─────────┐
    │ Cardio │      │ Pharmacy │     │ Billing  │      │SIH Spec.│
    │  SIH   │      │   SIH    │     │   SIH    │      │Systems  │
    └────────┘      └──────────┘     └──────────┘      └─────────┘
    (HL7 FHIR)      (HL7 FHIR)       (HL7 FHIR)        (HL7 FHIR)

    Patient → Scan GeniDoc Card → Médecin accède au DMP complet
```

### Composants principaux

#### 1. **FHIR API Gateway** (`backend/api-gateway/src/routes/fhir.js`)

- Endpoints RESTful FHIR-compliant
- CRUD complet pour 6 ressources principales
- Validation FHIR automatique
- Authentification SMART on FHIR + OAuth2

#### 2. **Services métier** (`backend/api-gateway/src/lib/`)

- `fhir-service.js` - Gestion dynamique des ressources FHIR
- `dmp-service.js` - Gestion du Dossier Médical Personnel
- `organization-service.js` - Structure hospitalière multi-spécialités
- `fhir-validator.js` - Validation + conformité réglementaire

#### 3. **Frontend DMP** (`frontend/pages/dmp-dashboard.html`)

- Interface médecin pour consulter le DMP complet
- Onglets organisés par catégorie (allergies, médicaments, consultations, etc.)
- Contrôle d'accès granulaire par spécialité

#### 4. **Authentification carte GeniDoc**

- Scanner NFC/QR code de la carte du patient
- Liaison patient-médecin-DMP
- Audit trail complet

---

## Ressources FHIR

### 1. **Patient**

Représente les données démographiques du patient.

**Profil:** `http://hl7.org/fhir/StructureDefinition/Patient`

**Champs clés:**

- `identifier` - ID GeniDoc + Numéro national
- `name` - Nom et prénoms
- `birthDate` - Date de naissance
- `gender` - Genre
- `telecom` - Téléphone, email
- `address` - Adresse complète
- `communication` - Langues parlées

**Exemple d'utilisation:**

```json
POST /fhir/Patient
{
  "firstName": "John",
  "lastName": "Smith",
  "nationalId": "AA123456",
  "gender": "male",
  "birthDate": "1985-03-15",
  "phone": "+212612345678",
  "email": "john@example.com",
  "language": "fr"
}
```

---

### 2. **Practitioner**

Représente un médecin ou professionnel de santé.

**Profil:** `http://hl7.org/fhir/StructureDefinition/Practitioner`

**Champs clés:**

- `identifier` - Numéro de licence médicale
- `name` - Nom du médecin
- `qualification` - Diplômes et certifications
- `specialties` - Spécialités (Cardiologie, Pharmacie, etc.)
- `communication` - Langues parlées

**Exemple:**

```json
POST /fhir/Practitioner
{
  "firstName": "Dr Mohammed",
  "lastName": "Ahmed",
  "license": "LIC-CARDIO-12345",
  "specialties": ["Cardiology", "Internal Medicine"],
  "email": "dr.ahmed@cardio-clinic.ma",
  "phone": "+212612123456"
}
```

---

### 3. **Organization**

Représente un hôpital, clinique, ou cabinet médical.

**Profil:** `http://hl7.org/fhir/StructureDefinition/Organization`

**Champs clés:**

- `name` - Nom de l'organisation
- `type` - Type (Hospital, Clinic, Laboratory)
- `specialties` - Spécialités disponibles
- `accreditation` - Certifications (ISO 27001, RGPD, HIPAA)
- `partOf` - Référence au réseau GeniDoc Hayat

---

### 4. **Appointment**

Représente un rendez-vous médical.

**Profil:** `http://hl7.org/fhir/StructureDefinition/Appointment`

**Champs clés:**

- `status` - proposed, pending, booked, arrived, fulfilled, cancelled, no-show
- `start` / `end` - Horaire du rendez-vous
- `participant` - Patient + Médecin/Specialist
- `reason` - Raison de la visite
- `specialty` - Spécialité impliquée

---

### 5. **MedicationRequest**

Représente une prescription (ordonnance).

**Profil:** `http://hl7.org/fhir/StructureDefinition/MedicationRequest`

**Champs clés:**

- `subject` - Référence au Patient
- `medication` - Médicament prescrit
- `dosageInstruction` - Posologie (dose, fréquence, route)
- `requester` - Médecin prescripteur
- `dispenseRequest` - Quantité, durée
- `substitution` - Permis ou non

---

### 6. **Invoice**

Représente une facture/facturation médicale.

**Profil:** `http://hl7.org/fhir/StructureDefinition/Invoice`

**Champs clés:**

- `subject` - Patient facturé
- `issuer` - Organisation facturaatrice
- `lineItem` - Détail des actes/services
- `totalNet` - Montant HT
- `totalGross` - Montant TTC
- `status` - draft, issued, balanced, cancelled

---

## API Endpoints

### Authentification

**POST /auth/token**

```bash
curl -X POST http://localhost:3000/auth/token \
  -H "Content-Type: application/json" \
  -d '{
    "username": "user@example.com",
    "password": "password",
    "grant_type": "password"
  }'

Response:
{
  "access_token": "eyJhbGc...",
  "token_type": "Bearer",
  "expires_in": 3600
}
```

---

### Patient Endpoints

#### Créer un Patient

```bash
POST /fhir/Patient
Authorization: Bearer {token}
Content-Type: application/fhir+json

{
  "firstName": "John",
  "lastName": "Smith",
  "nationalId": "AA123456",
  "gender": "male",
  "birthDate": "1985-03-15"
}

Response: 201 Created
{
  "resourceType": "Patient",
  "id": "patient-abc123",
  "meta": {...}
}
```

#### Récupérer un Patient

```bash
GET /fhir/Patient/{id}
Authorization: Bearer {token}

Response: 200 OK
```

#### Rechercher des Patients

```bash
GET /fhir/Patient?name=John&birthDate=1985&page=1&limit=20
Authorization: Bearer {token}

Response: 200 OK
{
  "resourceType": "Bundle",
  "type": "searchset",
  "total": 5,
  "entry": [...]
}
```

#### Mettre à jour un Patient

```bash
PUT /fhir/Patient/{id}
Authorization: Bearer {token}
{
  "phone": "+212612345678",
  ...
}

Response: 200 OK
```

#### Supprimer un Patient

```bash
DELETE /fhir/Patient/{id}
Authorization: Bearer {token}

Response: 200 OK
```

---

### DMP Endpoints

#### Récupérer le DMP complet

```bash
GET /api/dmp/{patientId}
Authorization: Bearer {token}

Response: 200 OK
{
  "id": "dmp-xyz789",
  "patientId": "patient-abc123",
  "sections": {
    "identity": {...},
    "allergies": [...],
    "medications": [...],
    "consultations": [...],
    "examinations": [...],
    "documents": [...]
  }
}
```

#### Ajouter une allergie

```bash
POST /api/dmp/{patientId}/allergies
{
  "substance": "Pénicilline",
  "severity": "severe",
  "manifestation": "Réaction anaphylactique"
}
```

#### Ajouter une consultation

```bash
POST /api/dmp/{patientId}/consultations
{
  "date": "2026-05-05",
  "practitionerId": "practitioner-xyz",
  "specialty": "Cardiology",
  "diagnosis": "Hypertension",
  "findings": "TA: 160/100"
}
```

#### Historique d'accès (Audit)

```bash
GET /api/dmp/{patientId}/access-log
Authorization: Bearer {token}

Response: 200 OK
[
  {
    "timestamp": "2026-05-05T10:30:00Z",
    "practitioner": "practitioner-xyz",
    "action": "READ",
    "status": "success"
  }
]
```

---

## DMP - Dossier Médical Personnel

### Structure du DMP

Le DMP centralise **toutes les données médicales** du patient :

```
DMP (Dossier Médical Personnel)
├── Identité (nom, genre, birthDate, contacts)
├── Allergies (substance, sévérité, manifestations)
├── Médicaments actifs (posologie, prescripteur, raison)
├── Consultations (date, diagnostic, médecin, spécialité)
├── Examen résultats (type, date, interprétation)
├── Vaccinations (vaccin, date, prochaine dose)
├── Documents (rapports, scans, prescriptions)
└── Audit Log (historique d'accès par médecin)
```

### Accès au DMP

**Via carte GeniDoc:**

1. Patient porte sa carte GeniDoc
2. Médecin scanne la carte (NFC/QR)
3. Carte redirige vers `/dmp-dashboard.html?patientId={patientId}`
4. Système vérifie les permissions du médecin
5. DMP s'affiche avec audit trail

### Permissions d'accès

**Par spécialité:**

- Cardiologue → Accès aux consultations cardiologiques
- Pharmacien → Accès aux prescriptions
- Radiologue → Accès aux résultats d'imagerie
- Médecin généraliste → Accès complet (avec consentement patient)

**Audit Trail:**

- Chaque accès est enregistré
- Consultable par le patient
- Conforme RGPD (droit d'accès)

---

## Interopérabilité

### Intégration avec SIH partenaires

GeniDoc Hayat peut synchroniser avec des SIH spécialisés :

#### 1. **SIH Cardiologie**

```bash
POST /api/organization/{orgId}/sih-integration
{
  "name": "Cardiac Center SIH",
  "type": "Cardiology",
  "apiEndpoint": "https://cardio-sih.ma/fhir",
  "apiKey": "..."
}
```

**Synchronisation:** Patient → Appointments → MedicationRequests

#### 2. **SIH Pharmacie**

```bash
POST /api/organization/{orgId}/sih-integration
{
  "name": "PharmaCentral",
  "type": "Pharmacy",
  "apiEndpoint": "https://pharm.ma/fhir",
  "apiKey": "..."
}
```

**Synchronisation:** MedicationRequest → MedicationDispense (délivrance)

#### 3. **SIH Facturation**

```bash
POST /api/organization/{orgId}/sih-integration
{
  "name": "Billing System",
  "type": "Billing",
  "apiEndpoint": "https://billing.ma/fhir",
  "apiKey": "..."
}
```

**Synchronisation:** Encounters → Invoices

### Format d'échange

Tous les échanges utilisent **FHIR JSON**:

```json
{
  "resourceType": "Bundle",
  "type": "transaction",
  "entry": [
    {
      "request": {
        "method": "POST",
        "url": "Patient"
      },
      "resource": {
        "resourceType": "Patient",
        ...
      }
    }
  ]
}
```

---

## Sécurité & Conformité

### Authentification

- **OAuth 2.0** avec PKCE
- **SMART on FHIR** support
- **Tokens JWT** avec expiration 1h

### Chiffrement

- **TLS 1.3** en transit
- **AES-256** pour les données au repos
- **RSA-4096** pour les clés privées

### Audit Trail

- Chaque opération FHIR est loggée
- Traçabilité: Qui? Quand? Quoi? Succès/Échec?
- Logs conservés 7 ans (conforme RGPD)

### Conformité réglementaire

#### RGPD

✅ Consentement explicite  
✅ Droit d'accès aux données  
✅ Droit à l'oubli (soft delete)  
✅ Portabilité des données (export FHIR)  
✅ Responsable de traitement désigné

#### HIPAA

✅ Protected Health Information (PHI) identifiée  
✅ Authentification multi-facteurs  
✅ Chiffrement des données sensibles  
✅ Audit détaillé des accès

#### ISO 27001

✅ Gestion des accès basée sur les rôles (RBAC)  
✅ Contrôle de la cryptographie  
✅ Gestion des incidents de sécurité  
✅ Continuité de service (RTO/RPO < 4h)

---

## Exemples d'utilisation

### Scénario 1: Consultation cardiologique

```bash
# 1. Médecin scanne carte GeniDoc du patient
GET /dmp-dashboard.html?patientId=patient-001

# 2. Système récupère le DMP FHIR
GET /api/dmp/patient-001
Authorization: Bearer {cardio_token}

# 3. Médecin crée une consultation
POST /api/dmp/patient-001/consultations
{
  "date": "2026-05-05",
  "specialty": "Cardiology",
  "diagnosis": "Hypertension",
  "findings": "TA: 160/100, FC: 92",
  "plan": "Augmenter Lisinopril 10mg → 20mg"
}

# 4. Système met à jour l'Invoice automatiquement
POST /fhir/Invoice
{
  "subject": "Patient/patient-001",
  "issuer": "Organization/org-cardio",
  "lineItem": [{
    "description": "Consultation cardiologie",
    "amount": 500.00
  }]
}

# 5. Audit trail enregistré
{
  "timestamp": "2026-05-05T14:30:00Z",
  "practitioner": "practitioner-cardio-001",
  "action": "CREATE_CONSULTATION",
  "status": "success"
}
```

### Scénario 2: Prescription de médicament

```bash
# 1. Médecin prescrit un médicament
POST /fhir/MedicationRequest
{
  "subject": "Patient/patient-001",
  "medication": "Medication/lisinopril",
  "dosageInstruction": "10mg par jour",
  "requester": "Practitioner/practitioner-001",
  "dispenseRequest": {
    "quantity": 30,
    "expectedSupplyDuration": 30
  }
}

# 2. Pharmacie reçoit la prescription
GET /fhir/MedicationRequest?patient=patient-001&status=active

# 3. Pharmacien délivre le médicament
POST /fhir/MedicationDispense
{
  "authorizingPrescription": "MedicationRequest/rx-001",
  "medication": "Medication/lisinopril",
  "quantity": 30,
  "whenPrepared": "2026-05-05",
  "destination": "Organization/pharmacy-001"
}

# 4. DMP mis à jour automatiquement
PATCH /api/dmp/patient-001
{
  "sections": {
    "medications": [{
      "medicationName": "Lisinopril",
      "dosage": "10mg",
      "status": "active",
      "dispensedDate": "2026-05-05"
    }]
  }
}
```

### Scénario 3: Export du DMP en FHIR

```bash
# Patient demande export de son DMP
GET /api/dmp/patient-001/export-fhir
Authorization: Bearer {patient_token}

Response: FHIR Bundle
{
  "resourceType": "Bundle",
  "type": "document",
  "entry": [
    { "resource": { "resourceType": "Patient", ... } },
    { "resource": { "resourceType": "Composition", ... } },
    { "resource": { "resourceType": "AllergyIntolerance", ... } },
    { "resource": { "resourceType": "MedicationRequest", ... } },
    { "resource": { "resourceType": "Encounter", ... } }
  ]
}
```

---

## Migration & Déploiement

### Prérequis

- Node.js 18+
- PostgreSQL 14+
- Redis 7+
- Docker & Docker Compose

### Installation

```bash
# 1. Cloner le projet
git clone https://github.com/genidoc-hayat/platform.git
cd platform

# 2. Installer les dépendances backend
cd backend/api-gateway
npm install

# 3. Configurer la base de données
createdb genidoc_hayat
psql genidoc_hayat < scripts/init-db.sql

# 4. Démarrer les services
docker-compose up -d

# 5. Lancer l'API
npm start
```

### Variables d'environnement

```env
FHIR_BASE_URL=http://localhost:3000/fhir
DATABASE_URL=postgresql://user:pass@localhost/genidoc_hayat
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-secret-key
ENCRYPTION_KEY=your-encryption-key
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
```

---

## Support & Ressources

- 📖 **Documentation FHIR:** https://www.hl7.org/fhir/
- 🔗 **Postman Collection:** `/docs/Postman-Phase6.json`
- 📧 **Support:** support@genidoc-hayat.com

---

**Dernière mise à jour:** 5 mai 2026  
**Prochaine révision:** Q3 2026 (Support FHIR Messaging)
