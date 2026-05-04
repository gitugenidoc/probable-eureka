# GenidoChaYat Development Guide

## Quick Start

### Prerequisites

- Docker & Docker Compose
- Node.js 18+ & npm
- Git

### 1. Clone & Setup

```bash
cd genidochayat
cp .env.example .env
```

### 2. Start Infrastructure

```bash
npm run docker:up
```

Services will be available at:

- PostgreSQL: `localhost:5432`
- Redis: `localhost:6379`
- Kafka: `localhost:9092`
- MailHog: `localhost:1025` (SMTP), `http://localhost:8025` (UI)
- PgAdmin: `http://localhost:5050`
- Kafka UI: `http://localhost:8080`

### 3. Install Backend Dependencies

```bash
cd backend/api-gateway
npm install
```

### 4. Start Backend

```bash
cd backend/api-gateway
npm run dev
```

API running on `http://localhost:3000`

Test health endpoint:

```bash
curl http://localhost:3000/health
```

### 5. Start Frontend (in new terminal)

```bash
cd frontend
npm install
npm run dev
```

Frontend running on `http://localhost:3001`

## Database Access

### Via PgAdmin

- URL: `http://localhost:5050`
- Email: `admin@genidochayat.ma`
- Password: `admin`

### Via psql (terminal)

```bash
psql -h localhost -U genidochayat -d genidochayat
```

## Kafka Monitoring

- Kafka UI: `http://localhost:8080`
- Create topics for testing
- Subscribe to events in services

## Common Tasks

### Restart services

```bash
npm run docker:down
npm run docker:up
```

### View logs

```bash
npm run docker:logs
```

### Clean all data

```bash
npm run docker:clean
# Then restart with docker:up
```

## Project Structure

```
genidochayat/
├── backend/
│   ├── api-gateway/          # Main Express server
│   │   └── src/
│   │       ├── index.js      # Entry point
│   │       ├── db.js         # PostgreSQL connection
│   │       ├── cache.js      # Redis client
│   │       ├── events/       # Kafka setup
│   │       ├── middleware/   # Auth, RBAC, errors
│   │       ├── lib/          # Utilities (tokens, etc.)
│   │       └── routes/       # API endpoints
│   ├── services/             # Microservices (Phase 2+)
│   └── shared/               # Shared models & utils
├── frontend/
│   ├── pages/                # Next.js pages
│   ├── components/           # Reusable components
│   ├── lib/                  # API client, stores
│   └── styles/               # Global CSS
├── scripts/                  # DB init, deployment scripts
├── docker-compose.yml        # Dev infrastructure
├── package.json              # Root workspace config
└── docs/                     # Documentation
```

## Testing

### Backend API

```bash
# Login endpoint (mock)
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"password"}'

# List patients (protected)
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  http://localhost:3000/api/patients
```

### Frontend

Open `http://localhost:3001` in browser - should see welcome page.

## Debugging

### API Gateway Logs

```
cd backend/api-gateway
npm run dev
# Logs appear in terminal with request/response
```

### Database Queries

```
# Via PgAdmin UI
http://localhost:5050

# Or psql terminal
psql -h localhost -U genidochayat -d genidochayat
SELECT * FROM hospitals;
```

### Kafka Events

```
# Via Kafka UI
http://localhost:8080

# View topics and messages in real-time
```

## Phase Roadmap

- **Phase 0** ✅ Infrastructure foundation
- **Phase 1** (Weeks 2-4) Auth + RBAC
- **Phase 2** (Weeks 4-7) Patient management (DPI/DMP)
- **Phase 3** (Weeks 6-9) Appointments
- **Phase 4** (Weeks 9-13) Consultations
- **Phase 5** (Weeks 13-17) Prescriptions + Pharmacy
- **Phase 6** (Weeks 17-20) Specialist referrals
- **Phase 7** (Weeks 18-24) FHIR integration
- **Phase 8** (Weeks 21-25) Billing
- **Phase 9** (Weeks 24-32) Multi-hospital deployment

## Troubleshooting

### Docker containers not starting

```bash
docker ps -a          # See status of all containers
docker logs <container_name>  # View logs
npm run docker:clean  # Clean up and restart
```

### PostgreSQL connection refused

```bash
docker exec genidochayat-postgres pg_isready -U genidochayat
# Should return: accepting connections
```

### Redis connection issues

```bash
docker exec genidochayat-redis redis-cli ping
# Should return: PONG
```

### Kafka not starting

```bash
docker logs genidochayat-kafka
docker logs genidochayat-zookeeper
```

## Resources

- [PostgreSQL Docs](https://www.postgresql.org/docs/)
- [Redis Docs](https://redis.io/docs/)
- [Kafka Docs](https://kafka.apache.org/documentation/)
- [Express.js Guide](https://expressjs.com/en/guide/routing.html)
- [Next.js Docs](https://nextjs.org/docs)
- [FHIR Standard](https://www.hl7.org/fhir/)
