# 📚 GenidoChaYat - Documentation Index

Welcome to GenidoChaYat! This index helps you navigate all project documentation.

---

## 🚀 Start Here

### Quick Navigation

1. **Just arrived?** → [README.md](README.md)
2. **Want to understand architecture?** → [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
3. **Want to setup locally?** → [docs/GETTING-STARTED.md](docs/GETTING-STARTED.md)
4. **Ready for Phase 1?** → [docs/PHASE-1-GUIDE.md](docs/PHASE-1-GUIDE.md)
5. **Project status?** → [PROJECT-STATUS.md](PROJECT-STATUS.md)

---

## 📖 Full Documentation Map

### Executive Summaries

- **[README.md](README.md)** - Project overview, features, quick start
- **[PROJECT-STATUS.md](PROJECT-STATUS.md)** - Comprehensive project status & readiness
- **[RAPPORT-PHASE-0-FR.md](RAPPORT-PHASE-0-FR.md)** - French summary of Phase 0 completion
- **[PHASE-0-SUMMARY.md](PHASE-0-SUMMARY.md)** - Detailed Phase 0 implementation summary

### Technical Documentation

- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** - System design, data flow, patterns
  - High-level architecture diagram
  - Data flow (RDV → Consultation → Prescription → etc.)
  - Multi-tenancy design
  - Security & compliance
  - Technology stack
  - Deployment models

- **[docs/GETTING-STARTED.md](docs/GETTING-STARTED.md)** - Developer setup & quick start
  - Prerequisites
  - Development setup (5 minutes)
  - Database access
  - Kafka monitoring
  - Common tasks
  - Testing endpoints
  - Troubleshooting

### Implementation Guides

- **[docs/PHASE-1-GUIDE.md](docs/PHASE-1-GUIDE.md)** - Next phase implementation (LDAP Auth)
  - Overview & success criteria
  - Detailed implementation tasks
  - Testing checklist
  - Database setup
  - Integration points
  - Workflow diagrams
  - Getting started instructions

- **[docs/PLAN.md](docs/PLAN.md)** _(in session memory)_ - Complete 9-phase roadmap
  - All phases detailed
  - Tasks per phase
  - Dependencies between phases
  - Timeline & estimates
  - Deliverables
  - Verification criteria

### Checklists & Verification

- **[CHECKLIST.md](CHECKLIST.md)** - Phase 0 completion checklist
- **[docs/PLAN.md](docs/PLAN.md)** - Phase definitions of done

---

## 🎯 By Use Case

### "I'm a Developer - How do I start?"

1. Read: [README.md](README.md)
2. Follow: [docs/GETTING-STARTED.md](docs/GETTING-STARTED.md)
3. Study: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
4. Code: [docs/PHASE-1-GUIDE.md](docs/PHASE-1-GUIDE.md)

### "I'm a Manager - What's the status?"

1. Read: [PROJECT-STATUS.md](PROJECT-STATUS.md)
2. See: Timeline in [README.md](README.md#-implementation-phases)
3. Understand: [RAPPORT-PHASE-0-FR.md](RAPPORT-PHASE-0-FR.md) (French)

### "I'm Integrating with Hospital SIH"

1. Study: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#-integration-points)
2. Later (Phase 7): FHIR API documentation _(to be created)_

### "I'm Setting Up Infrastructure"

1. Follow: [docs/GETTING-STARTED.md](docs/GETTING-STARTED.md#development-setup)
2. Debug: [docs/GETTING-STARTED.md](docs/GETTING-STARTED.md#troubleshooting)

### "I Want to Understand Security"

1. Read: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#-security--compliance)
2. See: Database audit tables in `scripts/init-db.sql`

---

## 📁 File Structure

```
genidochayat/
├── README.md                      ← START HERE
├── PROJECT-STATUS.md              ← Project overview
├── RAPPORT-PHASE-0-FR.md          ← French summary
├── PHASE-0-SUMMARY.md             ← Phase 0 details
├── CHECKLIST.md                   ← Verification
├── INDEX.md                       ← THIS FILE
│
├── docs/
│   ├── ARCHITECTURE.md            ← Technical design
│   ├── GETTING-STARTED.md         ← Setup guide
│   ├── PHASE-1-GUIDE.md           ← Next phase
│   └── PLAN.md                    ← Full roadmap (in memory)
│
├── backend/
│   ├── api-gateway/               ← Express.js API
│   ├── services/                  ← Microservices
│   └── shared/                    ← Utilities
│
├── frontend/                      ← React + Next.js
├── scripts/                       ← DB init, automation
├── docker-compose.yml             ← Infrastructure
└── package.json                   ← Root workspace
```

---

## 🎓 Learning Path

### Beginner (No healthcare IT background)

1. [README.md](README.md) - Understand what we're building
2. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) - Learn the design
3. [docs/GETTING-STARTED.md](docs/GETTING-STARTED.md) - Get it running
4. [PROJECT-STATUS.md](PROJECT-STATUS.md) - See what's done

### Intermediate (Some backend/frontend experience)

1. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) - Study design patterns
2. [docs/GETTING-STARTED.md](docs/GETTING-STARTED.md) - Run locally
3. [docs/PHASE-1-GUIDE.md](docs/PHASE-1-GUIDE.md) - Start coding
4. Backend code: `backend/api-gateway/src/`
5. Frontend code: `frontend/pages/`

### Advanced (Healthcare IT / Architect)

1. [PROJECT-STATUS.md](PROJECT-STATUS.md) - Strategic overview
2. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) - Detailed design
3. `scripts/init-db.sql` - FHIR schema
4. Multi-tenant patterns in code
5. Security considerations

---

## 📊 Key Statistics

| Metric                       | Value     |
| ---------------------------- | --------- |
| **Total Files**              | 50+       |
| **Database Tables**          | 23        |
| **Backend Routes**           | 7 modules |
| **Docker Services**          | 8         |
| **Documentation Pages**      | 7         |
| **Microservices Scaffolded** | 6         |
| **Code Lines**               | 3000+     |

---

## 🔍 Search Index

### By Technology

- **PostgreSQL**: `scripts/init-db.sql`, [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **Express.js**: `backend/api-gateway/src/index.js`
- **React/Next.js**: `frontend/pages/`, `frontend/lib/`
- **Kafka**: `backend/api-gateway/src/events/`
- **Redis**: `backend/api-gateway/src/cache.js`
- **Docker**: `docker-compose.yml`
- **JWT/Auth**: `backend/api-gateway/src/lib/token-service.js`

### By Feature

- **Multi-tenancy**: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#4-multi-tenancy-design)
- **RBAC**: `backend/api-gateway/src/middleware/auth.js`
- **Audit Logs**: `scripts/init-db.sql` (access_logs table)
- **FHIR Compliance**: `scripts/init-db.sql` (schema design)
- **Encryption**: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#4--security--compliance)

### By Phase

- **Phase 0**: [PHASE-0-SUMMARY.md](PHASE-0-SUMMARY.md), [CHECKLIST.md](CHECKLIST.md)
- **Phase 1**: [docs/PHASE-1-GUIDE.md](docs/PHASE-1-GUIDE.md)
- **All Phases**: [docs/PLAN.md](docs/PLAN.md) _(in session memory)_

---

## ⚡ Quick References

### Common Commands

```bash
# Start Docker
docker compose up -d

# Start Backend
cd backend/api-gateway && npm run dev

# Start Frontend
cd frontend && npm run dev

# Test API
curl http://localhost:3000/health

# Access Database
# PgAdmin: http://localhost:5050
```

### Important URLs

- **Frontend**: http://localhost:3001
- **API Health**: http://localhost:3000/health
- **PgAdmin**: http://localhost:5050
- **Kafka UI**: http://localhost:8080

### Key Files

- **Database**: `scripts/init-db.sql`
- **API Entry**: `backend/api-gateway/src/index.js`
- **Frontend Entry**: `frontend/pages/_app.js`
- **Config**: `.env`

---

## 📞 Getting Help

### Documentation

- General Questions? → [README.md](README.md)
- Setup Issues? → [docs/GETTING-STARTED.md](docs/GETTING-STARTED.md#troubleshooting)
- Architecture Questions? → [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Implementation Questions? → [docs/PHASE-1-GUIDE.md](docs/PHASE-1-GUIDE.md)

### Code Location

- API Routes: `backend/api-gateway/src/routes/`
- Middleware: `backend/api-gateway/src/middleware/`
- Frontend: `frontend/pages/` & `frontend/components/`
- Utils: `backend/api-gateway/src/lib/`

### Common Issues

- Docker not starting? → [docs/GETTING-STARTED.md#troubleshooting](docs/GETTING-STARTED.md#troubleshooting)
- DB connection error? → Check `.env` configuration
- API not responding? → Verify `npm run dev` is running

---

## 🗺️ Navigation Tips

1. **Blue Links** = Jump to that file directly
2. **"See Also"** = Related files you might want to check
3. **Code Examples** = Available in each guide section
4. **Timestamps** = Documents dated, versions tracked

---

## 📅 Last Updated

- **Phase 0 Completed**: May 3, 2026
- **Documentation Updated**: May 3, 2026
- **Status**: Ready for Phase 1
- **Next Review**: After Phase 1 completion

---

## 🎯 Next Steps

1. **If you're new**: Read [README.md](README.md)
2. **If you're setting up**: Follow [docs/GETTING-STARTED.md](docs/GETTING-STARTED.md)
3. **If you're coding**: Start with [docs/PHASE-1-GUIDE.md](docs/PHASE-1-GUIDE.md)
4. **If you need overview**: Check [PROJECT-STATUS.md](PROJECT-STATUS.md)

---

**Happy Coding! 🚀**

GenidoChaYat - Healthcare Platform for Morocco  
_Tous les hôpitaux du Maroc dans une plateforme centralisée_
