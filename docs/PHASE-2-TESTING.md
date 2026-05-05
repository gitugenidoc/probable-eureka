# Phase 2: Patient Management - Testing Guide

## Quick Start Testing

### Prerequisites

- Backend running: `http://localhost:3000`
- Frontend running: `http://localhost:3001`
- PostgreSQL connected
- Redis initialized
- Postman installed (optional)

---

## Test Scenarios

### Test 1: Patient Creation & List

**Objective:** Verify patient creation and retrieval

**Steps:**

1. **Login as Doctor**

   ```bash
   curl -X POST http://localhost:3000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"username":"dr_ahmed","password":"password123","hospital":"HCK"}'
   ```

   Save `accessToken` and `sessionId`

2. **Create Patient**

   ```bash
   curl -X POST http://localhost:3000/api/patients \
     -H "Authorization: Bearer ACCESS_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{
       "firstName":"Ahmed",
       "lastName":"Hassan",
       "email":"ahmed@example.com",
       "phone":"+212612345678",
       "dateOfBirth":"1985-03-15",
       "gender":"M",
       "nss":"1850315123456",
       "bloodType":"O+"
     }'
   ```

   Save `patientId` from response

3. **List Patients**

   ```bash
   curl http://localhost:3000/api/patients \
     -H "Authorization: Bearer ACCESS_TOKEN"
   ```

   ✓ Verify patient appears in list

4. **Search Patient**

   ```bash
   curl "http://localhost:3000/api/patients/search?q=Ahmed" \
     -H "Authorization: Bearer ACCESS_TOKEN"
   ```

   ✓ Verify patient found by name

5. **Get Patient Detail**
   ```bash
   curl http://localhost:3000/api/patients/PATIENT_ID \
     -H "Authorization: Bearer ACCESS_TOKEN"
   ```
   ✓ Verify all fields returned

**Expected Results:**

- ✓ Status 201 on create
- ✓ Status 200 on list
- ✓ Patient count > 0
- ✓ All fields present
- ✓ Timestamps correct

---

### Test 2: Patient Update & Delete

**Objective:** Verify patient modification

**Steps:**

1. **Update Patient Email**

   ```bash
   curl -X PUT http://localhost:3000/api/patients/PATIENT_ID \
     -H "Authorization: Bearer ACCESS_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"email":"ahmed.updated@example.com"}'
   ```

   ✓ Verify status 200

2. **Verify Update**

   ```bash
   curl http://localhost:3000/api/patients/PATIENT_ID \
     -H "Authorization: Bearer ACCESS_TOKEN"
   ```

   ✓ Email should be "ahmed.updated@example.com"

3. **Delete Patient**

   ```bash
   curl -X DELETE http://localhost:3000/api/patients/PATIENT_ID \
     -H "Authorization: Bearer ACCESS_TOKEN"
   ```

   ✓ Status 200, message "Patient deleted successfully"

4. **Verify Soft Delete**
   ```bash
   curl http://localhost:3000/api/patients/PATIENT_ID \
     -H "Authorization: Bearer ACCESS_TOKEN"
   ```
   ✓ Should return 404 (soft deleted)

**Expected Results:**

- ✓ Update returns 200
- ✓ New data persists
- ✓ Delete returns 200
- ✓ Deleted records filtered from list

---

### Test 3: Allergy Management

**Objective:** Add and retrieve patient allergies

**Steps:**

1. **Add Allergy - Penicillin**

   ```bash
   curl -X POST http://localhost:3000/api/patients/PATIENT_ID/allergies \
     -H "Authorization: Bearer ACCESS_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{
       "substance":"Penicillin",
       "severity":"severe",
       "reaction":"Anaphylaxis",
       "notes":"Requires epinephrine"
     }'
   ```

   ✓ Status 201

2. **Add Allergy - Ibuprofen**

   ```bash
   curl -X POST http://localhost:3000/api/patients/PATIENT_ID/allergies \
     -H "Authorization: Bearer ACCESS_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{
       "substance":"Ibuprofen",
       "severity":"moderate",
       "reaction":"GI upset"
     }'
   ```

   ✓ Status 201

3. **Get Allergies**
   ```bash
   curl http://localhost:3000/api/patients/PATIENT_ID/allergies \
     -H "Authorization: Bearer ACCESS_TOKEN"
   ```
   ✓ Should return array with 2 allergies
   ✓ Ordered by creation date DESC

**Expected Results:**

- ✓ Multiple allergies addable
- ✓ All fields persisted
- ✓ Severity levels correct
- ✓ Creation order preserved

---

### Test 4: Medical Conditions

**Objective:** Add and track medical conditions

**Steps:**

1. **Add Condition - Diabetes**

   ```bash
   curl -X POST http://localhost:3000/api/patients/PATIENT_ID/conditions \
     -H "Authorization: Bearer ACCESS_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{
       "cim10Code":"E11",
       "conditionName":"Type 2 Diabetes Mellitus",
       "status":"active",
       "notes":"Diagnosed 2020, controlled"
     }'
   ```

   ✓ Status 201

2. **Add Condition - Hypertension**

   ```bash
   curl -X POST http://localhost:3000/api/patients/PATIENT_ID/conditions \
     -H "Authorization: Bearer ACCESS_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{
       "cim10Code":"I10",
       "conditionName":"Essential Hypertension",
       "status":"active"
     }'
   ```

   ✓ Status 201

3. **Get Conditions**
   ```bash
   curl http://localhost:3000/api/patients/PATIENT_ID/conditions \
     -H "Authorization: Bearer ACCESS_TOKEN"
   ```
   ✓ Should return array with 2 conditions
   ✓ All statuses present (active)

**Expected Results:**

- ✓ CIM-10 codes stored correctly
- ✓ Status values valid (active, resolved, chronic)
- ✓ Conditions queryable
- ✓ Ordered by creation date

---

### Test 5: Vital Signs Recording

**Objective:** Record and retrieve vital signs

**Steps:**

1. **Record Vitals - Visit 1**

   ```bash
   curl -X POST http://localhost:3000/api/patients/PATIENT_ID/vital-signs \
     -H "Authorization: Bearer ACCESS_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{
       "bpSystolic":120,
       "bpDiastolic":80,
       "heartRate":72,
       "temperature":37.2,
       "respiratoryRate":16,
       "o2Saturation":98,
       "weight":75.5,
       "height":180
     }'
   ```

   ✓ Status 201

2. **Record Vitals - Visit 2**

   ```bash
   curl -X POST http://localhost:3000/api/patients/PATIENT_ID/vital-signs \
     -H "Authorization: Bearer ACCESS_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{
       "bpSystolic":125,
       "bpDiastolic":82,
       "heartRate":75,
       "temperature":37.1,
       "respiratoryRate":17,
       "o2Saturation":97,
       "weight":75.8,
       "height":180
     }'
   ```

   ✓ Status 201

3. **Get Vital Signs**

   ```bash
   curl "http://localhost:3000/api/patients/PATIENT_ID/vital-signs?limit=5" \
     -H "Authorization: Bearer ACCESS_TOKEN"
   ```

   ✓ Should return 2 vital signs
   ✓ Ordered by recorded_at DESC

4. **Verify Values**
   ✓ Latest vitals: BP 125/82, HR 75
   ✓ Weight trend tracked: 75.5 → 75.8
   ✓ All numeric fields correct

**Expected Results:**

- ✓ Vitals recorded with timestamp
- ✓ Numeric precision preserved
- ✓ Multiple visits tracked
- ✓ Latest vitals easily accessible

---

### Test 6: Medical Records (DPI)

**Objective:** Retrieve complete patient medical records

**Steps:**

1. **Get DPI - Empty Patient**

   ```bash
   curl -X POST http://localhost:3000/api/patients \
     -H "Authorization: Bearer ACCESS_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"firstName":"Test","lastName":"Patient","dateOfBirth":"1990-01-01"}' \
     -s | jq '.patient.id'
   ```

   Save as `NEW_PATIENT_ID`

2. **Get DPI for New Patient**

   ```bash
   curl http://localhost:3000/api/patients/NEW_PATIENT_ID/dpi \
     -H "Authorization: Bearer ACCESS_TOKEN"
   ```

   ✓ Should return empty records array
   ✓ totalRecords: 0

3. **Get DPI for Patient with Data**
   ```bash
   curl http://localhost:3000/api/patients/PATIENT_ID/dpi \
     -H "Authorization: Bearer ACCESS_TOKEN"
   ```
   ✓ Should include all records
   ✓ totalRecords: matches count
   ✓ Records ordered by created_at DESC

**Expected Results:**

- ✓ DPI returns structured data
- ✓ Empty records handled
- ✓ Total count accurate
- ✓ Created by information included

---

### Test 7: Permission Enforcement

**Objective:** Verify role-based access control

**Steps:**

1. **Create Test Users** (if not exists)
   - Doctor: `dr_ahmed`
   - Patient: `patient_ali`
   - Pharmacist: `pharmacist_fatima`
   - Admin: `admin_hassan`

2. **Doctor Access**
   - Can create patients ✓
   - Can view all patients ✓
   - Can add allergies ✓
   - Can record vitals ✓

3. **Patient Access**
   - Cannot create patients ✗
   - Can only view own records ✓
   - Cannot access other patients ✗

4. **Pharmacist Access**
   - Can view patients ✓
   - Can view prescriptions ✓
   - Cannot delete patients ✗

5. **Admin Access**
   - Can do everything ✓
   - Can manage all hospitals ✓

**Testing:**

```bash
# Doctor login
curl -X POST http://localhost:3000/api/auth/login \
  -d '{"username":"dr_ahmed","password":"pass","hospital":"HCK"}'

# Get token, try patient create
curl -X POST http://localhost:3000/api/patients \
  -H "Authorization: Bearer TOKEN"
```

**Expected Results:**

- ✓ 200 if permission granted
- ✓ 403 if permission denied
- ✓ Error message clear
- ✓ Audit logged

---

### Test 8: Search Functionality

**Objective:** Verify patient search capabilities

**Setup:** Create 5 test patients:

```
Patient 1: Ahmed Hassan, email: ahmed@example.com, phone: +212612345678
Patient 2: Ali Mohammed, email: ali@example.com, phone: +212612345679
Patient 3: Fatima Khan, email: fatima@example.com, phone: +212612345680
Patient 4: Hassan Ahmed, email: hassan@example.com, phone: +212612345681
Patient 5: Zahra Ahmed, email: zahra@example.com, phone: +212612345682
```

**Test Cases:**

1. **Search by First Name**

   ```bash
   curl "http://localhost:3000/api/patients/search?q=Ahmed"
   ```

   ✓ Returns: Patient 1, 4, 5 (3 results)

2. **Search by Last Name**

   ```bash
   curl "http://localhost:3000/api/patients/search?q=Hassan"
   ```

   ✓ Returns: Patient 1, 4 (2 results)

3. **Search by Email**

   ```bash
   curl "http://localhost:3000/api/patients/search?q=ali@"
   ```

   ✓ Returns: Patient 2 (1 result)

4. **Search by Phone**

   ```bash
   curl "http://localhost:3000/api/patients/search?q=345679"
   ```

   ✓ Returns: Patient 2 (1 result)

5. **Search Limit**

   ```bash
   curl "http://localhost:3000/api/patients/search?q=Ahmed&limit=2"
   ```

   ✓ Returns max 2 results

6. **Case Insensitive**
   ```bash
   curl "http://localhost:3000/api/patients/search?q=ahmed"
   ```
   ✓ Same results as uppercase

**Expected Results:**

- ✓ ILIKE search case-insensitive
- ✓ Multiple fields searchable
- ✓ Limit enforced
- ✓ Partial matches work

---

### Test 9: Pagination

**Objective:** Verify patient list pagination

**Setup:** Create 100 test patients

**Tests:**

1. **Default Limit**

   ```bash
   curl http://localhost:3000/api/patients
   ```

   ✓ Returns 50 patients (default limit)
   ✓ pagination.limit: 50
   ✓ pagination.total: 100

2. **Custom Limit**

   ```bash
   curl "http://localhost:3000/api/patients?limit=20"
   ```

   ✓ Returns 20 patients
   ✓ pagination.limit: 20

3. **Offset**

   ```bash
   curl "http://localhost:3000/api/patients?limit=20&offset=20"
   ```

   ✓ Returns patients 21-40
   ✓ pagination.offset: 20

4. **Last Page**
   ```bash
   curl "http://localhost:3000/api/patients?limit=25&offset=75"
   ```
   ✓ Returns 25 patients
   ✓ pagination.total: 100

**Expected Results:**

- ✓ Pagination params work
- ✓ Total count accurate
- ✓ Offset/limit combined correctly
- ✓ Last page handles remainder

---

### Test 10: Frontend UI

**Objective:** Verify React frontend works

**Steps:**

1. **Open Frontend**

   ```
   http://localhost:3001/auth/login
   ```

   ✓ Login page loads

2. **Login**
   - Username: dr_ahmed
   - Password: password123
   - Hospital: HCK
     ✓ Redirects to doctor dashboard

3. **Navigate to Patients**
   - Click "My Patients"
   - Or goto: `http://localhost:3001/patients`
     ✓ Patient list loads

4. **Create Patient**
   - Click "+ Add Patient"
   - Fill form
   - Submit
     ✓ Patient appears in list

5. **View Patient Detail**
   - Click patient in list
   - Opens detail page
     ✓ All tabs load: overview, DPI, allergies, conditions, vitals

6. **Add Allergy**
   - Click allergies tab
   - Click "+ Add"
   - Fill form
   - Submit
     ✓ Allergy appears in list

7. **Record Vitals**
   - Click vitals tab
   - Click "+ Record"
   - Fill form
   - Submit
     ✓ Vital signs saved

**Expected Results:**

- ✓ UI responsive
- ✓ Forms validate
- ✓ Data persists
- ✓ Real-time updates
- ✓ Error messages clear

---

## Performance Testing

### Load Testing

**Objective:** Verify system handles reasonable load

**Tools:** Apache AB, Postman, wrk

**Test 1: Patient List (50 requests)**

```bash
ab -n 50 -c 5 http://localhost:3000/api/patients
```

✓ Average response time < 200ms
✓ Success rate 100%

**Test 2: Create Patient (20 concurrent)**

```bash
ab -n 20 -c 20 -p patient.json -T application/json \
  http://localhost:3000/api/patients
```

✓ All succeed
✓ No database locks

**Test 3: Search (100 requests)**

```bash
ab -n 100 -c 10 \
  "http://localhost:3000/api/patients/search?q=Ahmed"
```

✓ Average response time < 100ms
✓ Cached results faster

---

## Troubleshooting

### Issue: 401 Unauthorized on patient endpoints

**Cause:** Missing or invalid token

**Solution:**

1. Verify token from login is valid
2. Check token not expired
3. Ensure Authorization header format: `Bearer TOKEN`

### Issue: 403 Forbidden

**Cause:** User lacks permission

**Solution:**

1. Check user role in database
2. Verify permission matrix
3. Check permission assigned to role

### Issue: Patient not found (404)

**Cause:** Soft deleted or wrong hospital

**Solution:**

1. Check patient exists: `SELECT * FROM patients WHERE id = '...'`
2. Verify user's hospital matches patient's hospital
3. Check deleted_at is NULL

### Issue: Slow search

**Cause:** Missing database index

**Solution:**

```bash
# Check indexes
SELECT * FROM pg_stat_user_indexes
WHERE schemaname = 'public';

# Add if missing
CREATE INDEX idx_patients_search ON patients
USING gin(tsvector);
```

### Issue: Cache stale

**Cause:** Redis TTL not clearing

**Solution:**

```bash
# Clear manually
redis-cli FLUSHDB

# Or specific key
redis-cli DEL patient:id
redis-cli DEL dpi:id
```

---

## Test Data Seeds

**SQL to create test patients:**

```sql
INSERT INTO patients (hospital_id, first_name, last_name, email, phone,
                     date_of_birth, gender, nss, blood_type, created_by)
VALUES
  ('HCK', 'Ahmed', 'Hassan', 'ahmed@test.com', '+212612345678',
   '1985-03-15', 'M', '1850315123456', 'O+', 'user-123'),
  ('HCK', 'Fatima', 'Khan', 'fatima@test.com', '+212612345679',
   '1990-07-22', 'F', '1900722123456', 'A+', 'user-123'),
  ('HCK', 'Ali', 'Mohammed', 'ali@test.com', '+212612345680',
   '1988-11-30', 'M', '1881130123456', 'B+', 'user-123');
```

---

## Reporting Results

**Template:**

```
Test: [Name]
Date: YYYY-MM-DD
Tester: [Name]
Status: PASS/FAIL

Details:
- Test case 1: ✓
- Test case 2: ✗ (reason)
- Test case 3: ✓

Issues found: [count]
Performance: [avg response time]
Notes: [additional info]
```

---

## Sign-Off

Phase 2 testing complete when:

- ✓ All 10 test scenarios pass
- ✓ Permission enforcement verified
- ✓ Performance acceptable
- ✓ Frontend UI works
- ✓ No critical bugs
- ✓ Documentation complete

---

## Next Steps

After Phase 2 testing passes:

1. Deploy to staging environment
2. Run E2E tests
3. Prepare for Phase 3 (Appointments)
