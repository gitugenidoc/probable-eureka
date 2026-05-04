# GenidoChaYat - Architecture Overview

## System Architecture

GenidoChaYat est une plateforme de santé numérique complète, construite sur une **architecture microservices event-driven** conforme aux standards FHIR et aux réglementations de conformité marocaines.

### 1. High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      FRONTEND LAYER                             │
│  React + Next.js (PWA) - Responsive Web Interface               │
│  Accessible locally & cloud-based deployment                    │
└────────────┬────────────────────────────────────────────────────┘
             │
             ▼
┌─────────────────────────────────────────────────────────────────┐
│                   API GATEWAY LAYER                             │
│  Express.js - Central entry point                               │
│  - Authentication (LDAP/JWT)                                    │
│  - RBAC (Role-Based Access Control)                             │
│  - Rate Limiting, CORS, Helmet security                         │
│  - Request routing to microservices                             │
└────────────┬────────────────────────────────────────────────────┘
             │
    ┌────────┴─────────┬──────────────┬──────────────┐
    ▼                  ▼              ▼              ▼
┌─────────┐  ┌──────────────┐ ┌──────────┐  ┌─────────────┐
│ Patient │  │ Appointment  │ │Consultat-│  │Prescription │
│ Service │  │   Service    │ │ion Svc   │  │   Service   │
└─────────┘  └──────────────┘ └──────────┘  └─────────────┘
    ▼                  ▼              ▼              ▼
│            ┌──────────────┐ ┌──────────┐  ┌─────────────┐
│            │  Pharmacy    │ │ Billing  │  │FHIR Adapter │
│            │   Service    │ │ Service  │  │   Service   │
│            └──────────────┘ └──────────┘  └─────────────┘
│                   │              │              │
└───────────────────┴──────────────┴──────────────┘
             │
             ▼
┌─────────────────────────────────────────────────────────────────┐
│                    EVENT BUS (Kafka)                            │
│  Asynchronous communication between microservices               │
│  Topics: patient.created, appointment.scheduled, etc.           │
└────────────┬────────────────────────────────────────────────────┘
             │
    ┌────────┴─────────┬──────────────┐
    ▼                  ▼              ▼
┌──────────┐  ┌──────────────┐ ┌──────────┐
│PostgreSQL│  │    Redis     │ │Audit Log │
│  (Data)  │  │   (Cache)    │ │ (Logger) │
└──────────┘  └──────────────┘ └──────────┘
```

### 2. Data Flow

#### Workflow: Appointment → Consultation → Prescription → Dispensing

```
1. Patient Books Appointment
   └─> Appointment Service
       └─> Publishes: appointment.scheduled
           └─> Notification Service (alert doctor)
               └─> Email/SMS sent

2. Doctor Starts Consultation
   └─> Consultation Service
       └─> Loads Patient DPI (from Patient Service)
       └─> Records vitals, observations
       └─> Publishes: consultation.completed
           └─> FSE (Feuille de Soin Électronique) generated

3. Doctor Prescribes Medication
   └─> Prescription Service
       └─> Validates interactions (medication DB)
       └─> Checks allergies (from Patient Service)
       └─> Publishes: prescription.issued
           └─> Pharmacy Service notified
               └─> Medication dispensing form

4. Pharmacist Dispenses
   └─> Pharmacy Service
       └─> Validates batch/expiry
       └─> Publishes: medication.dispensed
           └─> Billing Service triggered
               └─> Invoice generated

5. Billing Complete
   └─> Publishes: invoice.created
       └─> DMP updated (cross-hôpital sync via event)
```

### 3. Multi-Tenancy Design

Chaque hôpital dispose de sa propre **isolation data complète**:

- **Shared Infrastructure**: API Gateway, Event Bus, Authentication (cloud)
- **Isolated Data**: BD PostgreSQL séparée par hôpital (schema per tenant)
- **Tenant Context**: Middleware injecte `hospital_id` dans chaque requête
- **Access Control**: RBAC appliqué strictement (médecin du HCK ne peut pas accéder données HM6)

### 4. Security & Compliance

#### Encryption

- **At Rest**: AES-256 (sensitive data: patient NSS, diagnoses)
- **In Transit**: TLS 1.3 (all API calls)
- **Key Management**: HSM (Hardware Security Module) en production

#### Authentication

- **LDAP/Active Directory** (Phase 1) - Intégration hôpitaux existants
- **JWT Token** (15min expiry) + Refresh Token (7 days)
- **2FA** (optional, SMS/email)

#### Authorization (RBAC)

- Granular permissions: `read_patient_dpi`, `prescribe_medication`, `validate_prescription`
- Consentement patient explicite (partage données inter-hôpitaux)
- Admin-only actions (manage users, billing)

#### Audit Trail

- Immutable logs (append-only): chaque accès patient logged
- Change tracking: qui a modifié quoi et quand
- Compliance avec RGPD (droit à l'oubli, data export)

### 5. Technology Stack

| Layer           | Technology          | Purpose                            |
| --------------- | ------------------- | ---------------------------------- |
| **Frontend**    | React + Next.js     | UI/UX                              |
| **Backend**     | Node.js + Express   | API Gateway                        |
| **Services**    | Node.js             | Microservices                      |
| **Database**    | PostgreSQL 15+      | Primary data store                 |
| **Cache**       | Redis               | Session, reference data            |
| **Message Bus** | Kafka               | Event-driven async                 |
| **Auth**        | LDAP, JWT           | Identity & tokens                  |
| **Deployment**  | Docker + Kubernetes | Containerization + orchestration   |
| **Signature**   | PAdES (PDF)         | Digital signatures (prescriptions) |

### 6. Deployment Model

#### Development (Local)

- Docker Compose: PostgreSQL, Redis, Kafka, MailHog
- Run: `npm run docker:up`

#### Production (Hospitals)

- **On-Premise Option**: Docker stack on hospital servers (Linux/Windows)
- **Hybrid Option**: Cloud + Local instances with VPN/mTLS sync
- **Full Cloud**: Kubernetes cluster (Azure/AWS) with namespace-per-hospital

## Phases de Développement

Voir [PLAN.md](../PLAN.md) pour détails complets.

1. **Phase 0**: Infrastructure de base (Docker, BD schema, API gateway)
2. **Phase 1**: Authentification & RBAC
3. **Phase 2**: DPI/DMP gestion patients
4. **Phase 3**: Prise de rendez-vous
5. **Phase 4**: Consultations & Feuille de soin
6. **Phase 5**: Prescriptions & Pharmacie
7. **Phase 6**: Spécialistes & Routage
8. **Phase 7**: Intégration SIH (HL7/FHIR)
9. **Phase 8**: Facturation & Analytics
10. **Phase 9**: Multi-hôpitaux & déploiement production

## API Structure

### Public Endpoints (No Auth)

- `POST /api/auth/login` - Login avec LDAP/email
- `POST /api/auth/refresh-token` - Refresh JWT

### Protected Endpoints (Authentication Required)

- `GET /api/patients` - List patients (requires `read_patient_dpi` permission)
- `POST /api/patients` - Create patient (requires `create_patient`)
- `GET /api/appointments` - List appointments
- `POST /api/consultations` - Create consultation
- `POST /api/prescriptions` - Create prescription

### FHIR API (For Hospital SIH Integration - Phase 7)

- `GET /api/fhir/Patient/:id` - FHIR Patient resource
- `GET /api/fhir/Encounter/:id` - FHIR Encounter
- `GET /api/fhir/MedicationRequest/:id` - FHIR Prescription

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Setup environment
cp .env.example .env

# 3. Start Docker stack
npm run docker:up

# 4. Dev server (API + Frontend)
npm run dev

# Frontend: http://localhost:3001
# API: http://localhost:3000
# PgAdmin: http://localhost:5050
# Kafka UI: http://localhost:8080
```

## Next Steps

- Phase 1: Implement LDAP authentication
- Phase 2: Patient CRUD & DPI/DMP schema
- Phase 3: Appointment scheduling
