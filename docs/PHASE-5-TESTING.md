# Phase 5: Prescription Management Testing Guide

## Test Suite Overview

**Total Test Cases**: 35+
**Categories**: Functional, Integration, RBAC, Error Cases, Performance

---

## 1. Prescription Management Tests

### Test 1.1: Create Prescription from Consultation

**Objective**: Verify prescription creation from completed consultation

**Setup**:

```
1. Patient exists with ID: p-001
2. Doctor exists with ID: d-001
3. Consultation exists with ID: c-001
4. Medication exists: Metformin 500mg
```

**Test Steps**:

```
POST /api/consultations/c-001/prescriptions
Authorization: Bearer doctor_token

{
  "medicationId": "med-001",
  "dosageValue": 500,
  "dosageUnit": "mg",
  "frequency": "twice daily",
  "routeOfAdministration": "oral",
  "durationDays": 30,
  "quantity": 60,
  "refillsAllowed": 3,
  "instructions": "Take with meals"
}
```

**Expected Result**:

- Status 201 Created
- Prescription created with ID
- Status: "draft"
- No validator assigned
- Timestamps set

**Validation**:

```javascript
assert(response.status === 201);
assert(response.body.prescription.id !== undefined);
assert(response.body.prescription.status === "draft");
assert(response.body.prescription.prescriber_id === "d-001");
```

**Cleanup**:

```sql
DELETE FROM prescriptions WHERE id = <created_id>;
```

---

### Test 1.2: List Patient Prescriptions

**Objective**: Verify patient prescription listing with pagination

**Setup**:

```
Patient: p-001
Active prescriptions: 5
```

**Test Steps**:

```
GET /api/prescriptions/patient/p-001?limit=10&offset=0
Authorization: Bearer patient_token
```

**Expected Result**:

- Status 200 OK
- Returns array of prescriptions
- Pagination metadata
- Max 10 records per page

**Validation**:

```javascript
assert(response.status === 200);
assert(Array.isArray(response.body.prescriptions));
assert(response.body.pagination.limit === 10);
assert(response.body.prescriptions.length <= 10);
```

---

### Test 1.3: Get Prescription Details

**Objective**: Verify detailed prescription retrieval

**Setup**:

```
Prescription ID: pr-001
Status: issued
```

**Test Steps**:

```
GET /api/prescriptions/pr-001
Authorization: Bearer token
```

**Expected Result**:

- Status 200 OK
- Complete prescription object
- Patient details included
- Validation results included
- Medication details included

**Validation**:

```javascript
assert(response.status === 200);
assert(response.body.prescription.id === "pr-001");
assert(response.body.prescription.patient_name !== undefined);
assert(response.body.prescription.medication_name !== undefined);
assert(response.body.prescription.interaction_check_result !== undefined);
```

---

## 2. Prescription Validation Tests

### Test 2.1: Validate Prescription - No Allergies/Interactions

**Objective**: Verify successful validation when no conflicts exist

**Setup**:

```
Patient: no known allergies
Current medications: none conflicting
Prescription: Metformin 500mg
```

**Test Steps**:

```
GET /api/prescriptions/pr-001
Authorization: Bearer doctor_token
```

**Expected Result**:

- Status 200 OK
- `allergy_check_result.hasAllergies` = false
- `interaction_check_result.hasInteractions` = false
- Prescription can be issued

---

### Test 2.2: Validate Prescription - Allergy Detected

**Objective**: Verify allergy detection prevents prescription issue

**Setup**:

```
Patient allergies: ["Penicillin"]
Prescription: Amoxicillin (penicillin derivative)
```

**Test Steps**:

```
POST /api/prescriptions/pr-002/issue
Authorization: Bearer doctor_token
```

**Expected Result**:

- Status 400 Bad Request
- Error message: "Allergy conflict detected"
- `allergy_check_result.conflicts` contains:
  ```json
  [
    {
      "allergen": "Penicillin",
      "medication": "Amoxicillin",
      "severity": "critical"
    }
  ]
  ```
- Prescription remains in "draft" status

**Validation**:

```javascript
assert(response.status === 400);
assert(response.body.error.includes("Allergy"));
const prescription = await db.query(
  "SELECT status FROM prescriptions WHERE id = ?",
  ["pr-002"],
);
assert(prescription.status === "draft");
```

---

### Test 2.3: Validate Prescription - Drug Interaction Detected

**Objective**: Verify drug interaction detection

**Setup**:

```
Patient current medications: Warfarin (anticoagulant)
New prescription: Aspirin (increases bleeding risk)
```

**Test Steps**:

```
POST /api/prescriptions/pr-003/issue
Authorization: Bearer doctor_token
```

**Expected Result**:

- Status 400 Bad Request
- Error: "Drug interaction detected"
- `interaction_check_result.conflicts` contains:
  ```json
  [
    {
      "medicationName": "Warfarin",
      "incomingMedication": "Aspirin",
      "severity": "major",
      "recommendation": "Monitor for bleeding. Consider alternative.",
      "interactionType": "Increases anticoagulant effect"
    }
  ]
  ```

---

### Test 2.4: Validate Prescription - Multiple Interactions

**Objective**: Verify handling of multiple drug interactions

**Setup**:

```
Current medications:
  - Metformin
  - Lisinopril
  - Atorvastatin
New prescription: Ibuprofen (conflicts with 2)
```

**Test Steps**:

```
POST /api/prescriptions/pr-004/issue
Authorization: Bearer doctor_token
```

**Expected Result**:

- Status 400 Bad Request
- Multiple conflicts in `interaction_check_result.conflicts`
- All conflicts listed for doctor review

---

## 3. Prescription Lifecycle Tests

### Test 3.1: Issue Prescription (Successful)

**Objective**: Verify prescription issuance workflow

**Setup**:

```
Prescription: pr-005
Status: draft
Validations: clear
```

**Test Steps**:

```
POST /api/prescriptions/pr-005/issue
Authorization: Bearer doctor_token
```

**Expected Result**:

- Status 200 OK
- Status changed to "issued"
- `validator_id` set to doctor ID
- `validation_date` recorded
- Kafka event published

**Verification**:

```sql
SELECT status, validator_id, validation_date FROM prescriptions WHERE id = 'pr-005';
-- Expected: (issued, d-001, 2024-03-15T11:00:00Z)
```

---

### Test 3.2: Issue Prescription - Already Issued

**Objective**: Verify idempotency

**Setup**:

```
Prescription: pr-006
Status: already "issued"
```

**Test Steps**:

```
POST /api/prescriptions/pr-006/issue
Authorization: Bearer doctor_token
```

**Expected Result**:

- Status 200 OK (idempotent)
- Message: "Prescription already issued"
- No duplicate records

---

### Test 3.3: Get Active Prescriptions

**Objective**: Verify active prescription retrieval

**Setup**:

```
Patient: p-001
Active prescriptions: pr-001, pr-002
Completed prescriptions: pr-003
```

**Test Steps**:

```
GET /api/prescriptions/active/p-001
Authorization: Bearer token
```

**Expected Result**:

- Status 200 OK
- Only "issued" or "active" status prescriptions
- Count: 2
- No completed prescriptions

---

### Test 3.4: Get Prescription Queue

**Objective**: Verify pharmacy queue retrieval

**Setup**:

```
Issued prescriptions waiting for dispensing: 5
```

**Test Steps**:

```
GET /api/prescriptions/queue?status=issued&limit=10
Authorization: Bearer pharmacist_token
```

**Expected Result**:

- Status 200 OK
- Returns unfinished prescriptions
- Sorted by creation date
- Pharmacist details included

---

## 4. Refill Management Tests

### Test 4.1: Check Refills Available

**Objective**: Verify refill counting

**Setup**:

```
Prescription: pr-007
Refills allowed: 3
Times dispensed: 1
```

**Test Steps**:

```
GET /api/prescriptions/refills/pr-007
Authorization: Bearer token
```

**Expected Result**:

- Status 200 OK
- `refills_allowed`: 3
- `times_dispensed`: 1
- `refills_remaining`: 2

**Calculation Verification**:

```javascript
assert(response.body.refills.refills_remaining === 3 - 1);
```

---

### Test 4.2: Dispense When Refills Exhausted

**Objective**: Verify refill limit enforcement

**Setup**:

```
Prescription: pr-008
Refills allowed: 2
Times dispensed: 2 (exhausted)
```

**Test Steps**:

```
POST /api/pharmacy/dispense
Authorization: Bearer pharmacist_token

{
  "prescriptionId": "pr-008",
  "batchNumber": "BATCH-001",
  "expiryDate": "2025-03-15",
  "quantityDispensed": 30
}
```

**Expected Result**:

- Status 400 Bad Request
- Error: "No refills remaining"
- Dispensing not recorded

---

### Test 4.3: Automatic Refill Counting

**Objective**: Verify refill count increments on dispensing

**Setup**:

```
Prescription: pr-009
Refills allowed: 5
Times dispensed: 0
```

**Test Steps**:

1. Dispense first time
2. Check refills available
3. Verify times_dispensed incremented

**Expected Result**:

- After dispensing: `times_dispensed` = 1
- `refills_remaining` = 4

---

## 5. Pharmacy Dispensing Tests

### Test 5.1: Dispense Medication (Successful)

**Objective**: Verify successful dispensing workflow

**Setup**:

```
Prescription: pr-010
Status: issued
Medication: Metformin 500mg
Pharmacist: ph-001
```

**Test Steps**:

```
POST /api/pharmacy/dispense
Authorization: Bearer pharmacist_token

{
  "prescriptionId": "pr-010",
  "batchNumber": "BATCH-2024-001",
  "expiryDate": "2025-03-15",
  "quantityDispensed": 30,
  "unitPrice": 2.50,
  "totalPrice": 75.00,
  "notes": "Counseled patient"
}
```

**Expected Result**:

- Status 201 Created
- Dispensing record created
- `status`: "dispensed"
- Prescription status updated to "active"
- Kafka event published

**Database Verification**:

```sql
SELECT id, pharmacist_id, batch_number, quantity_dispensed, total_price
FROM medication_dispensing
WHERE prescription_id = 'pr-010';
```

---

### Test 5.2: Get Dispensing History

**Objective**: Verify dispensing history tracking

**Setup**:

```
Prescription: pr-011
Dispensed 2 times
```

**Test Steps**:

```
GET /api/pharmacy/dispensing/pr-011
Authorization: Bearer token
```

**Expected Result**:

- Status 200 OK
- Returns array of 2 dispensing records
- Each record includes:
  - pharmacist_name
  - batch_number
  - quantity_dispensed
  - unit_price
  - dispensed_at timestamp

---

### Test 5.3: Get Pharmacy Queue

**Objective**: Verify pharmacy queue functionality

**Setup**:

```
Issued prescriptions: 8
Pharmacy: ph-001
```

**Test Steps**:

```
GET /api/pharmacy/queue?limit=20&offset=0
Authorization: Bearer pharmacist_token
```

**Expected Result**:

- Status 200 OK
- Returns unfinished prescriptions
- Includes patient name, medication details, refills remaining

---

### Test 5.4: Mark Medication Expired

**Objective**: Verify expiry marking

**Setup**:

```
Dispensing: disp-001
Expiry date: 2024-02-01 (past)
```

**Test Steps**:

```
POST /api/pharmacy/expired/disp-001
Authorization: Bearer pharmacist_token
```

**Expected Result**:

- Status 200 OK
- Dispensing status changed to "expired"
- Timestamp recorded
- Kafka event published

---

## 6. RBAC and Permission Tests

### Test 6.1: Doctor Can Issue Prescription

**Objective**: Verify doctor permissions

**Setup**:

```
User: Doctor (d-001)
Prescription: pr-020
```

**Test Steps**:

```
POST /api/prescriptions/pr-020/issue
Authorization: Bearer doctor_token
```

**Expected Result**:

- Status 200 OK
- Prescription issued

---

### Test 6.2: Nurse Cannot Issue Prescription

**Objective**: Verify nurse permission restriction

**Setup**:

```
User: Nurse (n-001)
Prescription: pr-021
```

**Test Steps**:

```
POST /api/prescriptions/pr-021/issue
Authorization: Bearer nurse_token
```

**Expected Result**:

- Status 403 Forbidden
- Error: "Insufficient permissions"
- Prescription remains in draft

---

### Test 6.3: Pharmacist Can Dispense

**Objective**: Verify pharmacist permissions

**Setup**:

```
User: Pharmacist (ph-002)
Prescription: pr-022
```

**Test Steps**:

```
POST /api/pharmacy/dispense
Authorization: Bearer pharmacist_token
```

**Expected Result**:

- Status 201 Created
- Dispensing successful

---

### Test 6.4: Patient Cannot Issue Prescription

**Objective**: Verify patient permission restriction

**Setup**:

```
User: Patient (p-002)
Prescription: pr-023
```

**Test Steps**:

```
POST /api/prescriptions/pr-023/issue
Authorization: Bearer patient_token
```

**Expected Result**:

- Status 403 Forbidden
- Prescription unchanged

---

### Test 6.5: Doctor Cannot Dispense Medication

**Objective**: Verify doctor pharmacy restriction

**Setup**:

```
User: Doctor (d-001)
```

**Test Steps**:

```
POST /api/pharmacy/dispense
Authorization: Bearer doctor_token

{
  "prescriptionId": "pr-024",
  "batchNumber": "BATCH-001",
  ...
}
```

**Expected Result**:

- Status 403 Forbidden
- Error: "Insufficient permissions"
- Dispensing not recorded

---

## 7. Medication Search Tests

### Test 7.1: Search Medications by Name

**Objective**: Verify medication search functionality

**Test Steps**:

```
GET /api/prescriptions/search?q=metformin&limit=10
Authorization: Bearer token
```

**Expected Result**:

- Status 200 OK
- Returns array of medications containing "metformin"
- Max 10 results
- Includes id, code, name, strength

---

### Test 7.2: Search with Minimum Query Length

**Objective**: Verify query validation

**Test Steps**:

```
GET /api/prescriptions/search?q=a&limit=10
Authorization: Bearer token
```

**Expected Result**:

- Status 400 Bad Request
- Error: "Query must be at least 2 characters"

---

### Test 7.3: Get Medication Details

**Objective**: Verify medication detail retrieval

**Test Steps**:

```
GET /api/prescriptions/medications/med-001
Authorization: Bearer token
```

**Expected Result**:

- Status 200 OK
- Complete medication information:
  - Code, name, strength
  - Therapeutic class
  - Contraindications array
  - Side effects array
  - Drug interactions array

---

## 8. Statistics and Analytics Tests

### Test 8.1: Get Prescription Statistics

**Objective**: Verify prescription statistics

**Test Steps**:

```
GET /api/prescriptions/stats?dateFrom=2024-03-01&dateTo=2024-03-31
Authorization: Bearer admin_token
```

**Expected Result**:

- Status 200 OK
- Returns metrics:
  - total_prescriptions: int
  - issued: int
  - active: int
  - completed: int
  - cancelled: int
  - unique_patients: int
  - unique_prescribers: int
  - avg_quantity: float

---

### Test 8.2: Get Pharmacy Statistics

**Objective**: Verify pharmacy statistics

**Test Steps**:

```
GET /api/pharmacy/stats?dateFrom=2024-03-01&dateTo=2024-03-31
Authorization: Bearer admin_token
```

**Expected Result**:

- Status 200 OK
- Returns metrics:
  - total_dispensed: int
  - total_units_dispensed: int
  - total_revenue: decimal
  - avg_unit_price: decimal
  - unique_pharmacists: int
  - unique_prescriptions: int

---

### Test 8.3: Get Expired Medications

**Objective**: Verify expired medication tracking

**Test Steps**:

```
GET /api/pharmacy/expired
Authorization: Bearer admin_token
```

**Expected Result**:

- Status 200 OK
- Returns array of expired dispensings
- Each includes:
  - prescription_id
  - medication_name
  - batch_number
  - expiry_date
  - quantity_dispensed

---

## 9. Error Handling Tests

### Test 9.1: Prescription Not Found

**Test Steps**:

```
GET /api/prescriptions/invalid-id
Authorization: Bearer token
```

**Expected Result**:

- Status 404 Not Found
- Error: "Prescription not found"

---

### Test 9.2: Medication Not Found

**Test Steps**:

```
POST /api/consultations/c-001/prescriptions
Authorization: Bearer doctor_token

{
  "medicationId": "invalid-med-id",
  ...
}
```

**Expected Result**:

- Status 404 Not Found
- Error: "Medication not found"

---

### Test 9.3: Invalid Permission Token

**Test Steps**:

```
GET /api/prescriptions/pr-001
Authorization: Bearer invalid_token
```

**Expected Result**:

- Status 401 Unauthorized
- Error: "Invalid or expired token"

---

### Test 9.4: Missing Required Fields

**Test Steps**:

```
POST /api/pharmacy/dispense
Authorization: Bearer pharmacist_token

{
  "prescriptionId": "pr-025"
  // missing: batchNumber, expiryDate, quantityDispensed
}
```

**Expected Result**:

- Status 400 Bad Request
- Error includes missing fields:
  - "batchNumber is required"
  - "expiryDate is required"
  - "quantityDispensed is required"

---

### Test 9.5: Invalid Date Format

**Test Steps**:

```
POST /api/pharmacy/dispense
Authorization: Bearer pharmacist_token

{
  "prescriptionId": "pr-026",
  "expiryDate": "invalid-date",
  ...
}
```

**Expected Result**:

- Status 400 Bad Request
- Error: "expiryDate must be valid date (YYYY-MM-DD)"

---

## 10. Performance Tests

### Test 10.1: Get Single Prescription Performance

**Metric**: Response time < 100ms (cache), < 200ms (fresh)

**Test**:

```
GET /api/prescriptions/pr-030
Authorization: Bearer token
```

**Expected**: Response time logged, < threshold

---

### Test 10.2: Search Medications Performance

**Metric**: Response time < 150ms for 20 results

**Test**:

```
GET /api/prescriptions/search?q=metformin&limit=20
Authorization: Bearer token
```

---

### Test 10.3: Get Pharmacy Queue Performance

**Metric**: Response time < 300ms for 50 items

**Test**:

```
GET /api/pharmacy/queue?limit=50&offset=0
Authorization: Bearer pharmacist_token
```

---

### Test 10.4: Dispense Medication Performance

**Metric**: Response time < 200ms

**Test**:

```
POST /api/pharmacy/dispense
Authorization: Bearer pharmacist_token
```

---

## Integration Tests

### Integration Test 1: Complete Prescription Workflow

**Scenario**: Doctor prescribes medication → Pharmacist dispenses → Patient receives

**Steps**:

1. Create consultation (Phase 4)
2. Add prescription to consultation
3. Doctor issues prescription
4. Pharmacist receives in queue
5. Pharmacist dispenses medication
6. Verify dispensing history

**Expected**: All steps succeed, no permission errors

### Integration Test 2: Prescription with Refills

**Scenario**: Patient receives multiple refills over time

**Steps**:

1. Doctor prescribes with 3 refills
2. Pharmacist dispenses (refill 1/3)
3. Check refills remaining (2)
4. Dispense again (refill 2/3)
5. Check refills remaining (1)
6. Attempt dispense beyond limit → Fail

---

## Test Execution Summary

**Total Tests**: 35+

**By Category**:

- Prescription Management: 8 tests
- Prescription Validation: 4 tests
- Prescription Lifecycle: 4 tests
- Refill Management: 3 tests
- Pharmacy Dispensing: 4 tests
- RBAC & Permissions: 5 tests
- Medication Search: 3 tests
- Statistics & Analytics: 3 tests
- Error Handling: 5 tests
- Performance: 4 tests
- Integration: 2 tests

**Success Criteria**: All tests pass, no regressions, performance metrics met

---

## Running Tests with Postman

1. Import `Postman-Phase5.json`
2. Set variables:
   - `base_url`: http://localhost:3000
   - `doctor_token`: Valid JWT
   - `pharmacist_token`: Valid JWT
   - `patient_token`: Valid JWT
3. Run collection with test automation enabled
4. Review test results and coverage

---

## Regression Test Checklist

- [ ] Prescription creation working
- [ ] Allergy checking active
- [ ] Drug interaction checking active
- [ ] Prescription issuance functional
- [ ] Pharmacy dispensing working
- [ ] Refill counting accurate
- [ ] RBAC enforced
- [ ] All permissions validated
- [ ] Kafka events publishing
- [ ] Redis cache invalidating
- [ ] Error messages clear
- [ ] Performance acceptable

---
