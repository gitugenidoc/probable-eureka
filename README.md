# GenidoChaYat - Healthcare Platform for Morocco

**Platform de Santé Numérique Marocaine** - Complete digital healthcare solution for Moroccan hospitals

## 🎯 Project Overview

GenidoChaYat is a comprehensive healthcare information platform designed for hospitals across Morocco (Fondation M6, HCK, HM6, etc.). It digitalizes the complete medical workflow: from appointment scheduling through patient consultation, prescription issuance, pharmacy dispensing, specialist referrals, and billing.

### ✨ Key Features

- **📋 Digital Medical Records**: DPI (Dossier Patient Informatisé) & DMP (Dossier Médical Personnel)
- **📅 Appointment Management**: Scheduling with doctor availability & patient reminders
- **📝 Consultations**: Electronic consultation notes, vital signs, diagnosis (CIM-10)
- **💊 Prescription Management**: Medication prescriptions with interaction checking & e-signatures
- **🏥 Pharmacy Operations**: Medication dispensing with pharmacovigilance tracking
- **💰 Billing System**: Automated invoice generation & insurance claims
- **🎫 Digital Health Cards**: QR codes + NFC for emergency quick access
- **🔄 Specialist Referrals**: Route patients to appropriate specialties with context
- **🏗️ Multi-Tenancy**: Isolated per hospital with cross-hospital data sharing
- **🔐 HIPAA/RGPD Compliant**: Full audit trails, encryption, RBAC

## 🏗️ Architecture

- **Frontend**: React + Next.js (PWA for offline access)
- **Backend**: Node.js microservices with event-driven architecture (Kafka)
- **Database**: PostgreSQL with FHIR-aligned schema
- **Cache**: Redis for sessions & reference data
- **Security**: LDAP/AD authentication, JWT tokens, AES-256 encryption
- **Integration**: FHIR REST APIs for hospital system integration

See [ARCHITECTURE.md](docs/ARCHITECTURE.md) for detailed technical design.

## 🚀 Quick Start

### Prerequisites

- Docker & Docker Compose
- Node.js 18+
- Git

### Development Setup

```bash
# 1. Clone repository
git clone <repo>
cd genidochayat

# 2. Setup environment
cp .env.example .env

# 3. Start Docker stack (PostgreSQL, Redis, Kafka, etc.)
npm run docker:up

# 4. Install & start backend
cd backend/api-gateway && npm install && npm run dev

# 5. In new terminal, start frontend
cd frontend && npm install && npm run dev
```

**Services Available**:

- Frontend: `http://localhost:3001`
- API: `http://localhost:3000`
- Database (PgAdmin): `http://localhost:5050`
- Kafka UI: `http://localhost:8080`

See [GETTING-STARTED.md](docs/GETTING-STARTED.md) for detailed guide.

## 📅 Implementation Phases

| Phase | Timeline    | Objective                              | Status |
| ----- | ----------- | -------------------------------------- | ------ |
| **0** | Weeks 1-3   | Infrastructure, DB schema, API Gateway | ✅     |
| **1** | Weeks 2-4   | Authentication (LDAP) + RBAC           | ✅     |
| **2** | Weeks 4-7   | Patient management (DPI/DMP)           | ✅     |
| **3** | Weeks 6-9   | Appointment scheduling                 | ✅     |
| **4** | Weeks 9-13  | Consultations + e-signature            | ✅     |
| **5** | Weeks 13-17 | Prescriptions + Pharmacy               | ✅     |
| **6** | Weeks 17-20 | **Billing & Invoicing**                | **✅** |
| 7     | Weeks 20-24 | Specialist referrals                   | ⏳     |
| 8     | Weeks 21-25 | FHIR/HL7 integration                   | ⏳     |
| 9     | Weeks 24-32 | Multi-hospital deployment              | ⏳     |

See [PLAN.md](docs/PLAN.md) for complete roadmap with detailed phase breakdown.

## 🔒 Security & Compliance

✅ **Multi-tenancy isolation** (data per hospital)
✅ **AES-256 encryption** (at-rest & in-transit)
✅ **Immutable audit logs** (compliance with RGPD/HIPAA)
✅ **RBAC** (granular permission control)
✅ **Digital signatures** (PAdES format for prescriptions)
✅ **LDAP/AD integration** (hospital identity systems)
✅ **Consentement patient** (explicit data sharing consent)

## 📦 Key Deliverables

- Complete healthcare platform backend & frontend
- PostgreSQL schema (FHIR-aligned)
- Docker deployment stack
- FHIR REST APIs for hospital integration
- Audit & compliance tracking
- Admin dashboards

## 🛠️ Technology Stack

- **Frontend**: React 18, Next.js 14, Tailwind CSS
- **Backend**: Express.js, Node.js
- **Database**: PostgreSQL 15
- **Cache**: Redis
- **Message Bus**: Kafka
- **Authentication**: LDAP, JWT
- **Deployment**: Docker, Kubernetes (Helm)

## 📚 Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [Getting Started Guide](docs/GETTING-STARTED.md)
- [Implementation Plan](docs/PLAN.md)

## 🤝 Contributing

This project is under active development. For contribution guidelines, see [CONTRIBUTING.md](CONTRIBUTING.md) (to be added).

## 📞 Support

For questions or issues:

- Project Lead: [Your Name]
- Email: support@genidochayat.ma
- Hospital Integration: integration@genidochayat.ma

## 📄 License

MIT License - See [LICENSE](LICENSE) file

---

**Current Status**: 🏥 Phase 6 - Billing & Invoicing (86% Complete) - Ready for Deployment

Last Updated: May 2026
