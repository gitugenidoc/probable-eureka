# Phase 2: Patient Management & Medical Records - Implementation Guide

## Overview

Phase 2 focuses on the core healthcare functionality: **patient management** and **electronic medical records (DPI/DMP)**. This phase builds on Phase 1's authentication infrastructure.

**Key Deliverables:**

- Patient CRUD operations with search functionality
- Medical records management (DPI - Dossier Patient Informatisé)
- Allergies and medical conditions tracking
- Vital signs recording and tracking
- Multi-hospital patient record synchronization
- Role-based access control for medical data

---

## Architecture

### Backend Services

#### 1. Patient Service (`src/lib/patient-service.js`)

**Purpose:** Patient demographic data management with caching

**Key Functions:**

- `initialize(db, redisClient)` - Initialize with database and cache
- `createPatient(patientData, hospitalId, userId)` - Create new patient
- `getPatientById(id, hospitalId)` - Retrieve patient with stats
- `getPatientsByHospital(hospitalId, limit, offset)` - Paginated list
- `searchPatients(hospitalId, query, limit)` - Full-text search (name, email, phone, NSS)
- `updatePatient(id, patientData, hospitalId)` - Update demographics
- `deletePatient(id, hospitalId)` - Soft delete
- `getPatientCount(hospitalId)` - Get total patient count

**Caching Strategy:**

- Redis key: `patient:${patientId}`
- TTL: 1 hour
- Invalidated on create/update/delete

**Input Validation:**

```javascript
{
  firstName: string (required),
  lastName: string (required),
  email: string (optional),
  phone: string (optional),
  dateOfBirth: date (required),
  gender: string ("M", "F", "O"),
  nss: string (Moroccan SSN, optional),
  healthcareId: string (optional),
  address: string (optional),
  city: string (optional),
  bloodType: string (optional)
}
```

#### 2. Medical Records Service (`src/lib/medical-records-service.js`)

**Purpose:** Electronic medical records (DPI) management

**Key Functions:**

- `initialize(db, redisClient)` - Initialize service
- `createMedicalRecord(recordData, hospitalId, userId)` - Add medical record
- `getPatientDPI(patientId, hospitalId)` - Retrieve all DPI records
- `getMedicalRecordById(recordId, hospitalId)` - Get single record
- `updateMedicalRecord(recordId, recordData, hospitalId, userId)` - Update record
- `addAllergy(patientId, allergyData, userId)` - Add allergy
- `getPatientAllergies(patientId)` - Get allergies
- `addCondition(patientId, conditionData, userId)` - Add medical condition
- `getPatientConditions(patientId)` - Get conditions
- `recordVitalSigns(patientId, vitalsData, userId)` - Record vital signs
- `getRecentVitalSigns(patientId, limit)` - Get vital signs history
- `syncPatientRecords(patientId, sourceHospitalId, targetHospitalIds)` - Multi-hospital sync

**DPI Caching:**

- Redis key: `dpi:${patientId}`
- TTL: 30 minutes
- Invalidated on record updates

### API Endpoints

All endpoints require authentication token and appropriate permissions.

#### Patient Management

```
POST   /api/patients
GET    /api/patients
GET    /api/patients/search?q=query
GET    /api/patients/:id
PUT    /api/patients/:id
DELETE /api/patients/:id
```

**Permissions Required:**

- `patients:create` - Create patient
- `patients:read` - View patient
- `patients:list` - List patients
- `patients:update` - Update patient
- `patients:delete` - Delete patient

#### Medical Records (DPI)

```
GET  /api/patients/:id/dpi
POST /api/patients/:id/allergies
GET  /api/patients/:id/allergies
POST /api/patients/:id/conditions
GET  /api/patients/:id/conditions
POST /api/patients/:id/vital-signs
GET  /api/patients/:id/vital-signs
```

**Permissions Required:**

- `dpi:read` - View medical records
- `dpi:update` - Add/update medical data

### Frontend Components

#### Pages Created

1. **`pages/patients/index.js`** - Patient list view
   - Display all patients
   - Search functionality
   - Create new patient form
   - Quick stats (total patients)

2. **`pages/patients/[id]/index.js`** - Patient detail view
   - Full patient information
   - Medical records (DPI)
   - Allergies management
   - Conditions management
   - Vital signs tracking
   - Multi-tab interface

### Database Tables Used

- `patients` - Patient demographics
- `medical_records` - Medical record entries
- `patient_allergies` - Allergy records
- `patient_conditions` - Medical conditions
- `vital_signs` - Vital sign measurements
- `users` - Staff/doctor information

---

## Setup & Configuration

### Environment Variables

Ensure `.env` includes:

```
# API
API_GATEWAY_PORT=3000

# Database
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=genidochayat
POSTGRES_USER=postgres
POSTGRES_PASSWORD=password
DATABASE_URL=postgresql://postgres:password@localhost:5432/genidochayat

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_DB=0

# Kafka
KAFKA_BROKER=localhost:9092

# JWT
JWT_SECRET=your-secret-key
JWT_REFRESH_SECRET=your-refresh-secret

# LDAP
LDAP_HCK_URL=ldap://hck.example.com
LDAP_HCK_BIND_DN=cn=admin,dc=hck,dc=example,dc=com
LDAP_HCK_BIND_PASSWORD=password
LDAP_HCK_BASE_DN=dc=hck,dc=example,dc=com

# Frontend
NEXT_PUBLIC_API_URL=http://localhost:3000
```

### Start Services

**With Docker:**

```bash
docker compose up -d
```

**Manual:**

```bash
# Terminal 1: PostgreSQL
postgresql start

# Terminal 2: Redis
redis-server

# Terminal 3: Kafka
kafka-server-start.sh config/server.properties

# Terminal 4: Backend
cd backend/api-gateway
npm install
npm start

# Terminal 5: Frontend
cd frontend
npm install
npm run dev
```

---

## Testing

### Using Postman

1. Import `docs/Postman-Phase2.json` into Postman
2. Set environment variables:
   - `accessToken` - From login response
   - `patientId` - From create patient response
3. Execute requests in sequence

### Manual Testing Workflow

#### 1. Login

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "dr_ahmed",
    "password": "password123",
    "hospital": "HCK"
  }'
```

**Response:**

```json
{
  "user": { "id": "user-123", "roles": ["doctor"] },
  "accessToken": "eyJhbGc...",
  "sessionId": "session-123"
}
```

#### 2. Create Patient

```bash
curl -X POST http://localhost:3000/api/patients \
  -H "Authorization: Bearer {accessToken}" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Ahmed",
    "lastName": "Hassan",
    "email": "ahmed@example.com",
    "phone": "+212612345678",
    "dateOfBirth": "1985-03-15",
    "gender": "M",
    "nss": "1850315123456",
    "bloodType": "O+"
  }'
```

**Response:**

```json
{
  "message": "Patient created successfully",
  "patient": {
    "id": "patient-123",
    "firstName": "Ahmed",
    "lastName": "Hassan",
    "hospitalId": "HCK",
    "createdAt": "2024-01-20T10:30:00Z"
  }
}
```

#### 3. Add Allergy

```bash
curl -X POST http://localhost:3000/api/patients/{patientId}/allergies \
  -H "Authorization: Bearer {accessToken}" \
  -H "Content-Type: application/json" \
  -d '{
    "substance": "Penicillin",
    "severity": "severe",
    "reaction": "Anaphylaxis"
  }'
```

#### 4. Record Vital Signs

```bash
curl -X POST http://localhost:3000/api/patients/{patientId}/vital-signs \
  -H "Authorization: Bearer {accessToken}" \
  -H "Content-Type: application/json" \
  -d '{
    "bpSystolic": 120,
    "bpDiastolic": 80,
    "heartRate": 72,
    "temperature": 37.2,
    "o2Saturation": 98
  }'
```

#### 5. Get Patient DPI

```bash
curl -X GET http://localhost:3000/api/patients/{patientId}/dpi \
  -H "Authorization: Bearer {accessToken}"
```

### Test Scenarios

#### Scenario 1: Complete Patient Workflow

1. Create patient ✓
2. Add allergy ✓
3. Add medical condition ✓
4. Record vital signs ✓
5. Update patient demographics ✓
6. Get full DPI ✓

#### Scenario 2: Search & List

1. Create 5 patients with different names
2. Search for "Ahmed" → Returns 2 results
3. List patients with pagination → Shows all 5
4. Filter by hospital ✓

#### Scenario 3: Permission Enforcement

1. Doctor login → Can create/view patients ✓
2. Patient login → Can only view own records ✓
3. Pharmacist login → Can view prescriptions but not full records ✓
4. Admin login → Can access everything ✓

#### Scenario 4: Data Integrity

1. Create patient A
2. Add allergy to patient A
3. Update patient A email
4. Delete allergy
5. Verify all changes persisted ✓

#### Scenario 5: Multi-Hospital Sync

1. Create patient in hospital HCK
2. Sync to hospital HM6
3. Verify patient accessible in both hospitals ✓

---

## API Response Examples

### Success Response

```json
{
  "message": "Patient created successfully",
  "patient": {
    "id": "uuid",
    "firstName": "Ahmed",
    "lastName": "Hassan",
    "email": "ahmed@example.com",
    "hospitalId": "HCK",
    "consultationCount": 0,
    "prescriptionCount": 0,
    "createdAt": "2024-01-20T10:30:00Z"
  }
}
```

### Error Response

```json
{
  "error": "Validation error: firstName is required",
  "status": 400,
  "timestamp": "2024-01-20T10:30:00Z"
}
```

### Paginated Response

```json
{
  "patients": [...],
  "pagination": {
    "limit": 20,
    "offset": 0,
    "total": 245
  }
}
```

---

## Performance Considerations

### Caching Strategy

- Patient details cached 1 hour
- DPI cached 30 minutes
- Search results not cached
- Cache invalidated on any write

### Database Indexes

```sql
-- Automatic from schema:
CREATE INDEX idx_patients_hospital_id ON patients(hospital_id);
CREATE INDEX idx_patients_nss ON patients(nss);
CREATE INDEX idx_patients_email ON patients(email);
CREATE INDEX idx_medical_records_patient ON medical_records(patient_id);
CREATE INDEX idx_vital_signs_patient ON vital_signs(patient_id);
```

### Query Optimization

- Use LIMIT/OFFSET for pagination
- Join with users for created_by display
- Exclude soft-deleted records (deleted_at IS NULL)

---

## Common Issues & Solutions

### Issue: Patients not showing in list

**Solution:**

1. Verify user has `patients:list` permission
2. Check hospital_id matches user's hospital
3. Ensure token is valid

### Issue: Allergy not saving

**Solution:**

1. Verify `dpi:update` permission
2. Check patient exists
3. Verify substance field is not empty

### Issue: Cache stale data

**Solution:**

1. Redis TTL: patient cache 1hr, DPI cache 30min
2. Manual cache clear: `redis-cli DEL patient:{id}`

### Issue: Search returns no results

**Solution:**

1. Search uses ILIKE (case-insensitive)
2. Searches: first_name, last_name, email, phone, nss, healthcare_id
3. Minimum 2 characters for search

---

## Next Phase (Phase 3)

Phase 3 will focus on:

- Appointment scheduling
- Doctor availability management
- Appointment confirmations/cancellations
- Appointment notifications

---

## Metrics & KPIs

**Phase 2 Coverage:**

- Patient endpoints: 9 (CRUD + search + medical records)
- Frontend pages: 2 (list, detail)
- Services: 2 (patient, medical-records)
- Permissions: 6 (patients:_, dpi:_)
- Database tables: 6

**Expected Performance:**

- Create patient: <100ms
- List patients (50): <200ms
- Search patients: <150ms
- Get DPI: <100ms (cached)
- Add allergy: <50ms

---

## Deployment Checklist

- [ ] All env variables set
- [ ] Database migrations run
- [ ] Redis initialized
- [ ] Services started
- [ ] Postman collection imported
- [ ] Manual tests passed
- [ ] Permissions configured
- [ ] Role assignments correct
- [ ] LDAP sync verified
- [ ] Logging enabled

---

## Support & Documentation

**Key Files:**

- Backend: `backend/api-gateway/src/routes/patients.js`
- Frontend: `frontend/pages/patients/`
- Tests: `docs/Postman-Phase2.json`
- Schema: `scripts/init-db.sql` (tables 15-20)

**Logs:**

```bash
# Backend logs
tail -f backend/api-gateway/logs/app.log

# Database logs
docker logs genidochayat-postgres-1

# Redis logs
docker logs genidochayat-redis-1
```

**Contact:**
For questions or issues, refer to main README.md or create an issue in the project repository.
