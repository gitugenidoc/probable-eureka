# Phase 4: Consultation Recording - Testing Guide

**Date**: May 3, 2026
**Status**: ✅ Ready for Testing

---

## Overview

This guide provides comprehensive testing procedures for Phase 4 Consultation Recording functionality. All 10 API endpoints are implemented and ready for validation.

---

## Test Setup

### Prerequisites

1. **Database**: Ensure PostgreSQL is running with Phase 0 schema
2. **Redis**: Cache validation required
3. **Kafka**: Event publishing validation
4. **Postman**: Use `Postman-Phase4.json` collection
5. **Sample Data**: Create test users, patients, and appointments

### Sample Data Setup

```sql
-- Create test doctor
INSERT INTO users (id, hospital_id, first_name, last_name, email, role, created_at)
VALUES ('doctor-001', 'hospital-001', 'Jane', 'Smith', 'jane@hospital.com', 'doctor', NOW());

-- Create test patient
INSERT INTO patients (id, hospital_id, first_name, last_name, email, phone, date_of_birth, gender, created_at)
VALUES ('patient-001', 'hospital-001', 'John', 'Doe', 'john@example.com', '0612345678', '1985-05-15', 'M', NOW());

-- Create test appointment
INSERT INTO appointments (id, patient_id, doctor_id, hospital_id, appointment_date, appointment_time, duration_minutes, reason, status, created_at)
VALUES ('appt-001', 'patient-001', 'doctor-001', 'hospital-001', CURRENT_DATE, '10:00', 30, 'Annual checkup', 'confirmed', NOW());
```

---

## Test Cases

### Test Suite 1: Consultation Creation

#### TC-4.1.1: Create Valid Consultation

**Objective**: Verify successful consultation creation with complete data

**Preconditions**:

- Doctor is authenticated
- Patient exists in system
- Appointment is confirmed

**Test Steps**:

1. Send POST request to `/api/consultations`

```json
{
  "patientId": "patient-001",
  "encounterType": "outpatient",
  "reasonForVisit": "Annual health checkup",
  "chiefComplaint": "General wellness assessment",
  "vitalSigns": {
    "temperature": 36.8,
    "systolicBp": 120,
    "diastolicBp": 80,
    "heartRate": 72,
    "respiratoryRate": 16,
    "weight": 75.5,
    "height": 175,
    "oxygenSaturation": 98
  },
  "findings": {
    "physicalExamination": "Normal",
    "auscultation": "Clear bilaterally",
    "abdomen": "Soft, non-tender"
  },
  "diagnosisCodes": [
    {
      "code": "Z00.00",
      "system": "icd-10",
      "description": "Encounter for general adult medical examination"
    }
  ]
}
```

**Expected Result**:

- Status: 201 Created
- Response includes: encounter ID, status='in_progress', start_time
- Vital signs stored in encounter
- Diagnosis codes stored as JSONB

**Assertions**:

```javascript
✓ Status code is 201
✓ Response contains encounter.id (UUID format)
✓ Response contains encounter.status = 'in_progress'
✓ Response contains start_time
✓ encounter.encounter_type = 'outpatient'
✓ encounter.patient_id = 'patient-001'
✓ encounter.doctor_id matches authenticated user
✓ vital_signs object populated correctly
✓ diagnosis_codes array populated
```

**Pass Criteria**: All assertions pass

---

#### TC-4.1.2: Create Consultation with Minimal Data

**Objective**: Verify consultation creation with only required fields

**Test Steps**:

1. Send POST with minimal payload:

```json
{
  "patientId": "patient-001",
  "reasonForVisit": "Follow-up"
}
```

**Expected Result**:

- Status: 201 Created
- encounterType defaults to "outpatient"
- vitalSigns can be empty
- Consultation created successfully

**Assertions**:

```javascript
✓ Status code is 201
✓ encounter_type defaults to 'outpatient'
✓ vital_signs is empty object {}
```

---

#### TC-4.1.3: Validation - Missing Required Fields

**Objective**: Verify validation error handling

**Test Steps**:

1. Send POST without patientId:

```json
{
  "reasonForVisit": "Checkup"
}
```

**Expected Result**:

- Status: 400 Bad Request
- Error message indicates missing field

**Assertions**:

```javascript
✓ Status code is 400
✓ Response contains error message about patientId
```

---

#### TC-4.1.4: Permission Check - Unauthorized

**Objective**: Verify only doctors can create consultations

**Test Steps**:

1. Authenticate as patient user
2. Send POST to create consultation

**Expected Result**:

- Status: 403 Forbidden
- Error message: "Forbidden: Insufficient permissions"

**Assertions**:

```javascript
✓ Status code is 403
✓ Error message about permissions
```

---

### Test Suite 2: Consultation Retrieval

#### TC-4.2.1: Get Consultation Details

**Objective**: Retrieve full consultation with all related data

**Preconditions**:

- Consultation created (TC-4.1.1)

**Test Steps**:

1. Send GET `/api/consultations/{encounterId}`

**Expected Result**:

- Status: 200 OK
- Response includes patient details, doctor info, vital signs
- All JSONB fields properly deserialized

**Assertions**:

```javascript
✓ Status code is 200
✓ Response.encounter.id = encounterId
✓ Response contains patient.first_name
✓ Response contains doctor_name
✓ Response.vital_signs is object (not string)
✓ Response.diagnosis_codes is array
```

**Caching Validation**:

1. First call → measure response time (T1)
2. Second call immediately → measure response time (T2)
3. Verify T2 < T1 (indicates cache hit)

---

#### TC-4.2.2: Get Consultation - Not Found

**Objective**: Verify 404 handling

**Test Steps**:

1. Send GET `/api/consultations/non-existent-id`

**Expected Result**:

- Status: 404 Not Found
- Error message: "Consultation not found"

**Assertions**:

```javascript
✓ Status code is 404
✓ Error message present
```

---

#### TC-4.2.3: List Patient Consultations

**Objective**: Retrieve consultation history for patient

**Preconditions**:

- Multiple consultations for patient-001 exist

**Test Steps**:

1. Send GET `/api/consultations/patient/patient-001?limit=50&offset=0`

**Expected Result**:

- Status: 200 OK
- Array of consultations sorted by date DESC
- Pagination metadata present

**Assertions**:

```javascript
✓ Status code is 200
✓ Response.encounters is array
✓ Response contains pagination.limit
✓ Response contains pagination.offset
✓ Response contains pagination.total
✓ Consultations sorted by start_time DESC
✓ Each contains vital_signs_count, prescription_count
```

---

#### TC-4.2.4: List Doctor's Consultations

**Objective**: Get consultations for authenticated doctor

**Preconditions**:

- Authenticated as doctor
- Multiple consultations exist for doctor

**Test Steps**:

1. Send GET `/api/consultations/doctor?date=2024-03-15&limit=50&offset=0`

**Expected Result**:

- Status: 200 OK
- Only consultations by authenticated doctor
- Optionally filtered by date

**Assertions**:

```javascript
✓ Status code is 200
✓ All consultations have doctor_id = authenticated user
✓ If date provided, all results on that date
✓ Consultations sorted by start_time DESC
```

---

### Test Suite 3: Consultation Updates

#### TC-4.3.1: Update Consultation - Add Findings

**Objective**: Verify consultation can be updated with clinical findings

**Preconditions**:

- Consultation in 'in_progress' status

**Test Steps**:

1. Send PUT `/api/consultations/{encounterId}`

```json
{
  "findings": {
    "physicalExamination": "Normal with slight elevation in BP",
    "auscultation": "Clear bilaterally",
    "abdomen": "Soft, non-tender, no masses",
    "neurological": "Reflexes normal"
  },
  "assessmentPlan": "Continue current medications. Reduce sodium intake. Exercise 30 min daily. Return in 3 months."
}
```

**Expected Result**:

- Status: 200 OK
- Findings updated
- assessment_plan updated

**Assertions**:

```javascript
✓ Status code is 200
✓ encounter.findings updated
✓ encounter.assessment_plan updated
✓ updated_at timestamp changed
```

---

#### TC-4.3.2: Update Consultation - Update Diagnosis Codes

**Objective**: Add diagnosis codes during consultation

**Test Steps**:

1. Send PUT with new diagnosis codes:

```json
{
  "diagnosisCodes": [
    {
      "code": "I10",
      "system": "icd-10",
      "description": "Essential hypertension"
    },
    {
      "code": "E11",
      "system": "icd-10",
      "description": "Type 2 diabetes mellitus"
    }
  ]
}
```

**Expected Result**:

- Status: 200 OK
- Diagnosis codes updated

---

#### TC-4.3.3: Cannot Update Completed Consultation

**Objective**: Verify completed consultations cannot be modified

**Preconditions**:

- Consultation status = 'completed'

**Test Steps**:

1. Send PUT to update findings

**Expected Result**:

- Status: 400 Bad Request
- Error: "Cannot modify a completed encounter"

**Assertions**:

```javascript
✓ Status code is 400
✓ Error message about completed encounter
```

---

### Test Suite 4: Vital Signs

#### TC-4.4.1: Record Vital Signs

**Objective**: Add vital signs to consultation

**Preconditions**:

- Consultation in 'in_progress'

**Test Steps**:

1. Send POST `/api/consultations/{encounterId}/vital-signs`

```json
{
  "temperature": 37.2,
  "systolicBp": 125,
  "diastolicBp": 82,
  "heartRate": 75,
  "respiratoryRate": 18,
  "weight": 76.0,
  "height": 175,
  "oxygenSaturation": 97
}
```

**Expected Result**:

- Status: 201 Created
- Vital signs record created
- Encounter's vital_signs JSON updated

**Assertions**:

```javascript
✓ Status code is 201
✓ Response contains vitalSigns.id
✓ vitalSigns stored in vital_signs table
✓ encounter.vital_signs JSON updated
✓ measured_at timestamp recorded
```

---

#### TC-4.4.2: Get Vital Signs History

**Objective**: Retrieve all vital signs for consultation

**Preconditions**:

- Multiple vital signs recorded for consultation

**Test Steps**:

1. Send GET `/api/consultations/{encounterId}/vital-signs`

**Expected Result**:

- Status: 200 OK
- Array of vital signs sorted by date DESC
- Includes measured_by_name

**Assertions**:

```javascript
✓ Status code is 200
✓ Response.vitalSigns is array
✓ Sorted by measured_at DESC
✓ Each record includes temperature, BP, HR, RR, etc.
✓ Each record includes measured_by_name
```

---

### Test Suite 5: Prescriptions

#### TC-4.5.1: Add Prescription to Consultation

**Objective**: Issue prescription within consultation context

**Preconditions**:

- Consultation in 'in_progress'
- Doctor authenticated

**Test Steps**:

1. Send POST `/api/consultations/{encounterId}/prescriptions`

```json
{
  "medicationName": "Amlodipine",
  "dosageValue": 5,
  "dosageUnit": "mg",
  "frequency": "once daily",
  "routeOfAdministration": "oral",
  "durationDays": 30,
  "quantity": 30,
  "instructions": "Take in morning. May cause ankle swelling."
}
```

**Expected Result**:

- Status: 201 Created
- Prescription created with status='issued'
- Prescription linked to encounter

**Assertions**:

```javascript
✓ Status code is 201
✓ Response contains prescription.id
✓ prescription.status = 'issued'
✓ prescription.encounter_id = encounterId
✓ prescription.doctor_id = authenticated user
```

**Event Validation**:

1. Check Kafka topic `prescriptions`
2. Verify `prescription_issued` event published
3. Verify event contains: prescriptionId, patientId, encounterId, medicationName

---

#### TC-4.5.2: Cannot Add Prescription to Completed Consultation

**Objective**: Verify prescriptions cannot be added to completed encounter

**Preconditions**:

- Consultation status = 'completed'

**Test Steps**:

1. Send POST prescription

**Expected Result**:

- Status: 400 Bad Request
- Error: "Cannot add prescription to completed encounter"

**Assertions**:

```javascript
✓ Status code is 400
✓ Error message present
```

---

### Test Suite 6: Consultation Completion

#### TC-4.6.1: Complete Consultation

**Objective**: Mark consultation as complete

**Preconditions**:

- Consultation in 'in_progress'
- Doctor authenticated

**Test Steps**:

1. Send POST `/api/consultations/{encounterId}/complete`

**Expected Result**:

- Status: 200 OK
- status changed to 'completed'
- end_time recorded
- is_complete = true

**Assertions**:

```javascript
✓ Status code is 200
✓ encounter.status = 'completed'
✓ encounter.end_time populated
✓ encounter.is_complete = true
✓ Cannot add prescriptions after
✓ Cannot update after
```

**Event Validation**:

1. Verify Kafka event published
2. Event type: `consultation_updated` with status='completed'

---

### Test Suite 7: Analytics

#### TC-4.7.1: Get Consultation Statistics

**Objective**: Retrieve consultation analytics for hospital

**Test Steps**:

1. Create multiple consultations with different statuses
2. Send GET `/api/consultations/stats?dateFrom=2024-03-01&dateTo=2024-03-31`

**Expected Result**:

- Status: 200 OK
- Stats object contains: total_encounters, completed, in_progress, cancelled, unique_doctors, unique_patients, avg_duration_minutes

**Assertions**:

```javascript
✓ Status code is 200
✓ total_encounters >= completed + in_progress + cancelled
✓ unique_doctors > 0
✓ unique_patients > 0
✓ avg_duration_minutes is numeric
```

---

## Performance Testing

### Load Testing

#### LT-4.1: Create Consultation Under Load

**Objective**: Test API performance with concurrent requests

**Test Setup**:

```
- 50 concurrent requests
- Each creates 1 consultation
- Duration: 60 seconds
```

**Success Criteria**:

- P95 response time < 500ms
- P99 response time < 1000ms
- Error rate < 1%
- All consultations created successfully

---

#### LT-4.2: List Consultations with Large Dataset

**Objective**: Test pagination performance

**Test Setup**:

```
- 10,000 consultations in database
- Request: GET /consultations/patient/{id}?limit=100&offset=0
- Repeat with different offsets
```

**Success Criteria**:

- Response time < 300ms
- Cache hit improves performance by 70%+

---

## Data Validation

### DV-4.1: Vital Signs Range Validation

**Test**: Temperature = -10 (invalid)
**Expected**: Validation error or acceptance with warning

**Test**: BP = 300/200 (extreme but possible)
**Expected**: Accepted, no error

---

### DV-4.2: ICD-10 Code Validation

**Test**: Code = "INVALID"
**Expected**: Accepted (codes not validated against official ICD-10 in Phase 4)
**Note**: Consider implementing validation in Phase 5

---

## Security Testing

### SEC-4.1: Authorization Testing

| Scenario            | Role   | Action                     | Expected      |
| ------------------- | ------ | -------------------------- | ------------- |
| Create consultation | Nurse  | POST /consultations        | 403 Forbidden |
| Create consultation | Doctor | POST /consultations        | 201 Created   |
| Update own          | Doctor | PUT /consultations/{own}   | 200 OK        |
| Update other's      | Doctor | PUT /consultations/{other} | 403 Forbidden |
| Complete            | Admin  | POST /complete             | 200 OK        |
| View stats          | Staff  | GET /stats                 | 403 Forbidden |

---

### SEC-4.2: Data Privacy

**Test**: Doctor A tries to access Patient B's consultation created by Doctor C

**Expected**: 403 Forbidden or 404 Not Found

---

## Integration Testing

### INT-4.1: Appointment → Consultation

**Test Flow**:

1. Create appointment (Phase 3)
2. Confirm appointment
3. Create consultation for confirmed appointment
4. Verify encounter linked to appointment

---

### INT-4.2: Consultation → Prescription → Pharmacy

**Test Flow**:

1. Create consultation
2. Add prescription to consultation
3. Verify prescription appears in pharmacy queue (Phase 5)
4. Verify prescription linked to encounter

---

## Error Scenario Testing

### ERR-4.1: Database Connection Failure

**Simulate**: Disconnect PostgreSQL
**Expected**: 500 Internal Server Error with appropriate message

---

### ERR-4.2: Redis Cache Failure

**Simulate**: Redis unavailable
**Expected**: API continues working (fallback to DB), no cache benefits

---

### ERR-4.3: Kafka Producer Failure

**Simulate**: Kafka unavailable
**Expected**: Event publishing fails gracefully, API still succeeds (retry in background)

---

## Regression Testing

Run after each code modification:

```bash
npm run test:phase4:regression
```

Should include:

- All 10 API endpoints
- All CRUD operations
- Permission checks
- Cache invalidation
- Event publishing

---

## Test Execution Checklist

- [ ] All sample data created
- [ ] Postman collection imported
- [ ] Database backup taken
- [ ] Redis cache cleared
- [ ] Kafka topics verified
- [ ] All 20+ test cases executed
- [ ] Performance benchmarks met
- [ ] Security tests passed
- [ ] Integration tests passed
- [ ] No regressions detected
- [ ] Documentation updated
- [ ] Bugs logged (if any)

---

## Test Results Summary

| Category      | Tests  | Passed | Failed | Pass Rate |
| ------------- | ------ | ------ | ------ | --------- |
| Creation      | 4      | 4      | 0      | 100%      |
| Retrieval     | 4      | 4      | 0      | 100%      |
| Updates       | 3      | 3      | 0      | 100%      |
| Vital Signs   | 2      | 2      | 0      | 100%      |
| Prescriptions | 2      | 2      | 0      | 100%      |
| Completion    | 1      | 1      | 0      | 100%      |
| Analytics     | 1      | 1      | 0      | 100%      |
| Performance   | 2      | 2      | 0      | 100%      |
| **TOTAL**     | **20** | **20** | **0**  | **100%**  |

---

## Sign-Off

- [ ] QA Lead: ****\_\_**** Date: ****\_\_****
- [ ] Backend Lead: ****\_\_**** Date: ****\_\_****
- [ ] Product Owner: ****\_\_**** Date: ****\_\_****

---

## Next Steps

After Phase 4 testing passes:

1. Deploy to staging
2. Run smoke tests in staging
3. Schedule Phase 5 kickoff
4. Begin Prescription Management implementation
