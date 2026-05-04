# Phase 6: Billing & Invoicing - Testing Guide

**Comprehensive Testing Scenarios for Billing & Invoicing**

---

## Prerequisites

1. ✅ Phases 0-5 completed and running
2. ✅ API Gateway running: `npm run dev` (port 3000)
3. ✅ Frontend running: `npm run dev` (port 3001)
4. ✅ Database migration applied: `psql -U postgres -d genidochayat -f scripts/phase-6-migration.sql`
5. ✅ PostmanLLM installed (optional, use curl or Postman)
6. ✅ Sample data: At least 1 consultation completed in Phase 4

---

## Testing Strategy

### Test Categories

1. **Invoice Creation** (5 scenarios)
2. **Invoice Retrieval** (4 scenarios)
3. **Payment Recording** (6 scenarios)
4. **Refund Processing** (4 scenarios)
5. **Insurance Claims** (3 scenarios)
6. **Statistics & Reporting** (3 scenarios)
7. **Frontend Integration** (5 scenarios)
8. **Edge Cases & Error Handling** (5 scenarios)

**Total: 35+ test scenarios**

---

## 1️⃣ Invoice Creation Testing

### Scenario 1.1: Create Invoice from Consultation

**Objective**: Verify invoice is created with correct line items and amounts

**Steps**:

```bash
# 1. Get admin token
POST /api/auth/login
{
  "username": "admin",
  "password": "password123",
  "hospitalId": "hospital-uuid"
}
Response: { "token": "JWT_TOKEN" }

# 2. Get consultation ID from Phase 4 testing
# Use a completed consultation from recent tests

# 3. Create invoice
POST /api/billing/invoices
Headers: Authorization: Bearer JWT_TOKEN
Body: {
  "hospitalId": "hospital-uuid",
  "consultationId": "consultation-uuid",
  "items": []  // Empty array - fees calculated automatically
}
Response: {
  "success": true,
  "invoice": {
    "id": "invoice-uuid",
    "status": "draft",
    "subtotal": 300,
    "tax_amount": 30,
    "total_amount": 330,
    "items": [
      {
        "description": "Medical Consultation",
        "quantity": 1,
        "unitPrice": 300,
        "amount": 300,
        "category": "consultation"
      }
    ]
  }
}
```

**Verify**:

- [ ] Invoice ID is UUID format
- [ ] Status is "draft"
- [ ] Subtotal = 300 (consultation fee)
- [ ] Tax = 30 (10% VAT)
- [ ] Total = 330
- [ ] At least 1 line item exists
- [ ] Line item category is "consultation"

### Scenario 1.2: Create Invoice with Procedures

**Objective**: Verify invoice includes procedure items

**Steps**:

```bash
POST /api/billing/invoices
Headers: Authorization: Bearer JWT_TOKEN
Body: {
  "hospitalId": "hospital-uuid",
  "consultationId": "consultation-uuid",
  "items": [
    {
      "description": "X-Ray Chest",
      "quantity": 1,
      "unitPrice": 200,
      "category": "procedure"
    },
    {
      "description": "Blood Test",
      "quantity": 1,
      "unitPrice": 150,
      "category": "procedure"
    }
  ]
}
Response: {
  "invoice": {
    "subtotal": 650,        // 300 consultation + 200 xray + 150 blood test
    "tax_amount": 65,       // 10% VAT
    "total_amount": 715,
    "items": [
      { "description": "Medical Consultation", "amount": 300 },
      { "description": "X-Ray Chest", "amount": 200 },
      { "description": "Blood Test", "amount": 150 }
    ]
  }
}
```

**Verify**:

- [ ] Line items count = 3
- [ ] Subtotal = 650
- [ ] Tax = 65
- [ ] Total = 715
- [ ] All procedure items included

### Scenario 1.3: Invoice with Pharmacy Fees

**Objective**: Verify pharmacy fees are added for prescriptions

**Steps**:

```bash
# 1. Create consultation with prescriptions (Phase 5)
# 2. Create invoice from consultation with prescriptions

POST /api/billing/invoices
Headers: Authorization: Bearer JWT_TOKEN
Body: {
  "hospitalId": "hospital-uuid",
  "consultationId": "consultation-with-3-prescriptions"
}
Response: {
  "invoice": {
    "subtotal": 450,        // 300 consultation + 150 pharmacy (3 × 50)
    "tax_amount": 45,
    "total_amount": 495,
    "items": [
      { "description": "Medical Consultation", "amount": 300 },
      { "description": "Pharmacy Service (3 prescriptions)", "quantity": 3, "amount": 150 }
    ]
  }
}
```

**Verify**:

- [ ] Pharmacy fee line item exists
- [ ] Pharmacy fee = 50 per prescription
- [ ] Total includes pharmacy charges

### Scenario 1.4: Duplicate Invoice Prevention

**Objective**: Verify system prevents duplicate invoices for same consultation

**Steps**:

```bash
# Create invoice 1
POST /api/billing/invoices
Response: { "success": true, "invoice": { "id": "invoice1-uuid" } }

# Try to create invoice 2 for same consultation
POST /api/billing/invoices
(same consultationId)
Response: {
  "error": "Invoice already exists for this consultation"
  OR status 409 Conflict
}
```

**Verify**:

- [ ] First invoice created successfully
- [ ] Second invoice fails with appropriate error
- [ ] Database constraint prevents duplicate

### Scenario 1.5: Invalid Consultation ID

**Objective**: Verify error handling for non-existent consultation

**Steps**:

```bash
POST /api/billing/invoices
Body: {
  "hospitalId": "hospital-uuid",
  "consultationId": "non-existent-uuid"
}
Response: {
  "error": "Consultation not found",
  "status": 404
}
```

**Verify**:

- [ ] Error returned with status 404
- [ ] Error message is descriptive

---

## 2️⃣ Invoice Retrieval Testing

### Scenario 2.1: Get Invoice by ID

**Objective**: Verify complete invoice with line items can be retrieved

**Steps**:

```bash
GET /api/billing/invoices/invoice-uuid?hospitalId=hospital-uuid
Headers: Authorization: Bearer JWT_TOKEN
Response: {
  "success": true,
  "invoice": {
    "id": "invoice-uuid",
    "hospital_id": "hospital-uuid",
    "patient_id": "patient-uuid",
    "consultation_id": "consultation-uuid",
    "status": "draft",
    "subtotal": 300,
    "tax_amount": 30,
    "total_amount": 330,
    "currency": "MAD",
    "issue_date": "2026-05-10T10:00:00Z",
    "due_date": "2026-06-10T10:00:00Z",
    "items": [
      {
        "id": "item-uuid",
        "description": "Medical Consultation",
        "quantity": 1,
        "unit_price": 300,
        "amount": 300,
        "category": "consultation"
      }
    ],
    "patient_first_name": "Ahmed",
    "patient_last_name": "Hassan",
    "patient_email": "ahmed@example.com"
  }
}
```

**Verify**:

- [ ] Invoice contains all required fields
- [ ] Items array populated with line items
- [ ] Patient information included
- [ ] Due date is 30 days from issue date
- [ ] Amounts match calculations

### Scenario 2.2: Get Patient Invoices

**Objective**: Verify paginated list of patient invoices

**Steps**:

```bash
GET /api/billing/patients/patient-uuid/invoices?hospitalId=hospital-uuid&limit=10&offset=0
Headers: Authorization: Bearer JWT_TOKEN
Response: {
  "success": true,
  "invoices": [
    {
      "id": "invoice1-uuid",
      "status": "paid",
      "total_amount": 330,
      "issue_date": "2026-05-05T10:00:00Z"
    },
    {
      "id": "invoice2-uuid",
      "status": "draft",
      "total_amount": 450,
      "issue_date": "2026-05-10T10:00:00Z"
    }
  ],
  "pagination": {
    "limit": 10,
    "offset": 0,
    "count": 2
  }
}
```

**Verify**:

- [ ] Returns array of invoices
- [ ] Includes pagination info
- [ ] Most recent invoices first (order by issue_date DESC)
- [ ] Each invoice has status, amount, date

### Scenario 2.3: Filter Invoices by Status

**Objective**: Verify status filtering works correctly

**Steps**:

```bash
# Get only paid invoices
GET /api/billing/patients/patient-uuid/invoices?hospitalId=hospital-uuid&status=paid
Response: {
  "invoices": [
    { "status": "paid", "total_amount": 330 },
    { "status": "paid", "total_amount": 450 }
  ]
}

# Verify all returned invoices have status="paid"
```

**Verify**:

- [ ] Only invoices with requested status returned
- [ ] Other statuses filtered out
- [ ] Count matches filtered invoices

### Scenario 2.4: Invoice Caching

**Objective**: Verify invoice is cached in Redis for performance

**Steps**:

```bash
# First call - should be slower (fresh from DB)
GET /api/billing/invoices/invoice-uuid?hospitalId=hospital-uuid
# Response time: ~50ms

# Second call - should be faster (from cache)
GET /api/billing/invoices/invoice-uuid?hospitalId=hospital-uuid
# Response time: ~10ms

# Verify Redis cache exists
redis-cli GET "invoice:invoice-uuid"
# Should return JSON string of invoice
```

**Verify**:

- [ ] Second call is faster
- [ ] Cache key format is correct
- [ ] Cache expires after 1 hour

---

## 3️⃣ Payment Recording Testing

### Scenario 3.1: Record Cash Payment - Full Amount

**Objective**: Verify full cash payment marks invoice as paid

**Steps**:

```bash
POST /api/billing/invoices/invoice-uuid/payments
Headers: Authorization: Bearer JWT_TOKEN
Body: {
  "hospitalId": "hospital-uuid",
  "paymentMethod": "cash",
  "amount": 330,
  "referenceNumber": "CASH-20260510-001"
}
Response: {
  "success": true,
  "payment": {
    "id": "payment-uuid",
    "invoice_id": "invoice-uuid",
    "amount": 330,
    "payment_method": "cash",
    "reference_number": "CASH-20260510-001",
    "status": "completed",
    "payment_date": "2026-05-10T14:30:00Z"
  },
  "message": "Payment recorded successfully"
}

# Verify invoice status updated
GET /api/billing/invoices/invoice-uuid?hospitalId=hospital-uuid
Response: { "invoice": { "status": "paid" } }
```

**Verify**:

- [ ] Payment record created with correct amount
- [ ] Invoice status changed to "paid"
- [ ] Payment method recorded
- [ ] Reference number stored
- [ ] Kafka event published

### Scenario 3.2: Record Partial Payment

**Objective**: Verify partial payment marks invoice as "partial"

**Steps**:

```bash
# Invoice amount: 330
POST /api/billing/invoices/invoice-uuid/payments
Body: {
  "hospitalId": "hospital-uuid",
  "paymentMethod": "card",
  "amount": 200,
  "referenceNumber": "CARD-20260510-123456"
}
Response: {
  "payment": { "amount": 200, "status": "completed" }
}

# Verify invoice status
GET /api/billing/invoices/invoice-uuid?hospitalId=hospital-uuid
Response: { "invoice": { "status": "partial", "total_amount": 330 } }
```

**Verify**:

- [ ] Payment created for partial amount
- [ ] Invoice status = "partial"
- [ ] Remaining balance = 130

### Scenario 3.3: Record Insurance Payment

**Objective**: Verify insurance payment method works

**Steps**:

```bash
POST /api/billing/invoices/invoice-uuid/payments
Body: {
  "hospitalId": "hospital-uuid",
  "paymentMethod": "insurance",
  "amount": 330,
  "referenceNumber": "INS-CLAIM-2026051001"
}
Response: {
  "payment": {
    "payment_method": "insurance",
    "reference_number": "INS-CLAIM-2026051001"
  }
}
```

**Verify**:

- [ ] Insurance as valid payment method
- [ ] Reference number stored (claim number)

### Scenario 3.4: Multiple Partial Payments

**Objective**: Verify invoice becomes paid after accumulating full payment

**Steps**:

```bash
# Initial invoice: 330 MAD

# Payment 1: 100
POST /api/billing/invoices/invoice-uuid/payments
Body: { "amount": 100, "paymentMethod": "cash" }
Response: { "payment": { "amount": 100 } }
GET /api/billing/invoices/invoice-uuid → status: "partial"

# Payment 2: 150
POST /api/billing/invoices/invoice-uuid/payments
Body: { "amount": 150, "paymentMethod": "cash" }
Response: { "payment": { "amount": 150 } }
GET /api/billing/invoices/invoice-uuid → status: "partial" (80 remaining)

# Payment 3: 80 (final payment)
POST /api/billing/invoices/invoice-uuid/payments
Body: { "amount": 80, "paymentMethod": "cash" }
Response: { "payment": { "amount": 80 } }
GET /api/billing/invoices/invoice-uuid → status: "paid"
```

**Verify**:

- [ ] Multiple payments recorded
- [ ] Status remains "partial" until full amount paid
- [ ] Status changes to "paid" when total = invoice amount
- [ ] All payment records retained in database

### Scenario 3.5: Payment Exceeds Invoice Amount

**Objective**: Verify system rejects overpayment

**Steps**:

```bash
# Invoice amount: 330
POST /api/billing/invoices/invoice-uuid/payments
Body: {
  "amount": 400
}
Response: {
  "error": "Payment amount exceeds invoice total",
  "status": 400
}
```

**Verify**:

- [ ] Error returned
- [ ] Payment not recorded
- [ ] Invoice status unchanged

### Scenario 3.6: Invalid Payment Method

**Objective**: Verify validation of payment method

**Steps**:

```bash
POST /api/billing/invoices/invoice-uuid/payments
Body: {
  "paymentMethod": "bitcoin",  // Invalid
  "amount": 330
}

# System should accept it (flexible payment methods)
# Or validate against allowed list depending on implementation
```

**Verify**:

- [ ] Payment accepted or specific error provided
- [ ] Consistent with business requirements

---

## 4️⃣ Refund Processing Testing

### Scenario 4.1: Process Full Refund

**Objective**: Verify full refund marks invoice as refunded

**Steps**:

```bash
# First, pay the invoice
POST /api/billing/invoices/invoice-uuid/payments
Body: { "amount": 330, "paymentMethod": "cash" }
GET /api/billing/invoices/invoice-uuid → status: "paid"

# Then, refund full amount
POST /api/billing/invoices/invoice-uuid/refunds
Headers: Authorization: Bearer JWT_TOKEN
Body: {
  "hospitalId": "hospital-uuid",
  "amount": 330,
  "reason": "Patient requested cancellation"
}
Response: {
  "success": true,
  "refund": {
    "id": "refund-uuid",
    "invoice_id": "invoice-uuid",
    "amount": 330,
    "reason": "Patient requested cancellation",
    "status": "pending",
    "refund_date": "2026-05-10T15:00:00Z"
  }
}

# Verify invoice status
GET /api/billing/invoices/invoice-uuid
Response: { "invoice": { "status": "refunded" } }
```

**Verify**:

- [ ] Refund record created
- [ ] Invoice status = "refunded"
- [ ] Reason logged for audit
- [ ] Kafka event published

### Scenario 4.2: Process Partial Refund

**Objective**: Verify partial refund

**Steps**:

```bash
# Invoice: 330 (paid), refund 150

POST /api/billing/invoices/invoice-uuid/refunds
Body: {
  "amount": 150,
  "reason": "Partial service not received"
}
Response: { "refund": { "amount": 150 } }

GET /api/billing/invoices/invoice-uuid
Response: { "invoice": { "status": "partial_refund" } }
```

**Verify**:

- [ ] Refund recorded for partial amount
- [ ] Invoice status = "partial_refund"
- [ ] Amount not paid = 150 MAD

### Scenario 4.3: Refund Non-Paid Invoice

**Objective**: Verify system rejects refund for unpaid invoice

**Steps**:

```bash
# Invoice status: "draft" (not paid)

POST /api/billing/invoices/invoice-uuid/refunds
Body: {
  "amount": 100,
  "reason": "Test"
}
Response: {
  "error": "Invoice not found or not eligible for refund",
  "status": 404
}
```

**Verify**:

- [ ] Error returned
- [ ] Refund not processed

### Scenario 4.4: Refund Audit Trail

**Objective**: Verify refund reasons are logged for compliance

**Steps**:

```bash
# Check change_logs table for refund records
SELECT * FROM change_logs
WHERE table_name = 'refunds' AND record_id = 'refund-uuid'

# Should show:
# - User who processed refund
# - Old invoice status (paid)
# - New invoice status (refunded)
# - Timestamp
# - Reason
```

**Verify**:

- [ ] Refund logged in change_logs
- [ ] User ID recorded
- [ ] Status changes logged
- [ ] Reason visible for audit

---

## 5️⃣ Insurance Claims Testing

### Scenario 5.1: Generate Insurance Claim

**Objective**: Verify insurance claim can be created from invoice

**Steps**:

```bash
POST /api/billing/invoices/invoice-uuid/insurance-claims
Headers: Authorization: Bearer JWT_TOKEN
Body: {
  "hospitalId": "hospital-uuid",
  "insuranceProvider": "CIMR",
  "insurancePolicy": "POL-2023-001234"
}
Response: {
  "success": true,
  "claim": {
    "id": "claim-uuid",
    "invoice_id": "invoice-uuid",
    "insurance_provider": "CIMR",
    "policy_number": "POL-2023-001234",
    "claim_amount": 330,
    "claim_date": "2026-05-10T15:30:00Z",
    "status": "submitted"
  }
}
```

**Verify**:

- [ ] Claim record created
- [ ] Claim amount = invoice total
- [ ] Status = "submitted"
- [ ] All required fields populated
- [ ] Kafka event published

### Scenario 5.2: Track Claim Status Updates

**Objective**: Verify claim status changes are tracked

**Steps**:

```bash
# Create claim (status: submitted)
POST /api/billing/invoices/invoice-uuid/insurance-claims
Response: { "claim": { "status": "submitted" } }

# Simulate claim approval (manual update via admin panel)
# UPDATE insurance_claims SET status = 'approved', approved_amount = 330

# Query claim
GET /api/billing/invoices/claim-uuid
Response: { "claim": { "status": "approved", "approved_amount": 330 } }
```

**Verify**:

- [ ] Claim status updates reflected
- [ ] Approved amount tracked
- [ ] Audit trail maintained

### Scenario 5.3: Multiple Claims per Invoice

**Objective**: Verify multiple insurance claims can exist per invoice

**Steps**:

```bash
# Create claim 1 (CIMR)
POST /api/billing/invoices/invoice-uuid/insurance-claims
Body: {
  "insuranceProvider": "CIMR",
  "insurancePolicy": "POL-001"
}
Response: { "claim": { "id": "claim1-uuid" } }

# Create claim 2 (Different insurer for same invoice)
POST /api/billing/invoices/invoice-uuid/insurance-claims
Body: {
  "insuranceProvider": "SAHAM",
  "insurancePolicy": "POL-002"
}
Response: { "claim": { "id": "claim2-uuid" } }

# Verify both claims exist
SELECT * FROM insurance_claims WHERE invoice_id = 'invoice-uuid'
# Result: 2 claims with different providers
```

**Verify**:

- [ ] Multiple claims stored per invoice
- [ ] Each claim has own record
- [ ] Different insurers tracked separately

---

## 6️⃣ Statistics & Reporting Testing

### Scenario 6.1: Billing Statistics for Date Range

**Objective**: Verify billing stats are calculated correctly

**Steps**:

```bash
# Create 5 invoices in May 2026 with various statuses
# 3 paid: 330, 450, 500 (total: 1280)
# 1 partial: 400 (50% paid)
# 1 draft: 200 (not paid)

GET /api/billing/statistics?hospitalId=hospital-uuid&startDate=2026-05-01&endDate=2026-05-31
Response: {
  "success": true,
  "statistics": {
    "total_invoices": 5,
    "paid_invoices": 3,
    "partial_invoices": 1,
    "draft_invoices": 1,
    "total_revenue": 1880,      // Sum of all invoice totals
    "paid_amount": 1280,        // Sum of paid invoices
    "average_invoice_amount": 376,
    "highest_invoice_amount": 500
  }
}
```

**Verify**:

- [ ] Total invoices count = 5
- [ ] Paid invoices count = 3
- [ ] Total revenue correct
- [ ] Paid amount correct
- [ ] Average calculated correctly
- [ ] Maximum amount identified

### Scenario 6.2: Invoice Summary Report

**Objective**: Verify paginated invoice summary for admin dashboard

**Steps**:

```bash
GET /api/billing/invoices?hospitalId=hospital-uuid&limit=10&offset=0
Response: {
  "success": true,
  "invoices": [
    {
      "id": "invoice1",
      "patient_id": "patient1",
      "issue_date": "2026-05-10",
      "due_date": "2026-06-10",
      "status": "paid",
      "total_amount": 330,
      "first_name": "Ahmed",
      "last_name": "Hassan",
      "phone": "212600000000",
      "item_count": 1
    }
  ],
  "pagination": {
    "limit": 10,
    "offset": 0,
    "count": 1
  }
}
```

**Verify**:

- [ ] Shows invoice summary without line items
- [ ] Patient information included
- [ ] Pagination works
- [ ] Date range shown

### Scenario 6.3: Revenue Trends by Month

**Objective**: Verify statistics can be queried by different date ranges

**Steps**:

```bash
# Get stats for March 2026
GET /api/billing/statistics?hospitalId=hospital-uuid&startDate=2026-03-01&endDate=2026-03-31
Response: { "total_revenue": 5000 }

# Get stats for April 2026
GET /api/billing/statistics?hospitalId=hospital-uuid&startDate=2026-04-01&endDate=2026-04-30
Response: { "total_revenue": 7500 }

# Get stats for May 2026
GET /api/billing/statistics?hospitalId=hospital-uuid&startDate=2026-05-01&endDate=2026-05-31
Response: { "total_revenue": 6200 }

# Verify trend: Mar(5000) → Apr(7500) ↑ → May(6200) ↓
```

**Verify**:

- [ ] Date ranges filter correctly
- [ ] Stats change based on date range
- [ ] Can detect trends over time

---

## 7️⃣ Frontend Integration Testing

### Scenario 7.1: Billing Dashboard Page Load

**Objective**: Verify billing dashboard loads and displays data

**Steps**:

```bash
1. Open http://localhost:3001/billing
2. Should show:
   - Total invoices count
   - Total revenue (YTD)
   - Paid vs Unpaid breakdown
   - Recent invoices list
   - Quick action buttons
```

**Verify**:

- [ ] Page loads without errors
- [ ] Statistics displayed correctly
- [ ] Recent invoices shown
- [ ] Navigation works

### Scenario 7.2: Create Invoice from Frontend

**Objective**: Verify invoice creation workflow from UI

**Steps**:

```
1. Navigate to Billing → Create Invoice
2. Select consultation from dropdown
3. System auto-calculates fees
4. Click "Generate Invoice"
5. See invoice preview
6. Click "Confirm"
```

**Verify**:

- [ ] Form loads successfully
- [ ] Consultation lookup works
- [ ] Fees calculated and displayed
- [ ] Invoice created successfully
- [ ] Redirect to invoice detail page

### Scenario 7.3: Record Payment from Frontend

**Objective**: Verify payment recording from invoice detail page

**Steps**:

```
1. Open invoice detail page (status: draft)
2. Click "Record Payment"
3. Payment form opens:
   - Payment method dropdown
   - Amount field (auto-populated with total)
   - Reference number field
4. Select "Cash"
5. Enter reference number
6. Click "Record Payment"
7. See success message
8. Invoice status changes to "paid"
```

**Verify**:

- [ ] Form displays correctly
- [ ] Amount auto-filled
- [ ] Payment methods available
- [ ] Success feedback shown
- [ ] Status updates immediately

### Scenario 7.4: Export Invoice as PDF

**Objective**: Verify invoice export functionality

**Steps**:

```
1. Open invoice detail page
2. Click "Export" button
3. Select "PDF" format
4. PDF downloads with filename: Invoice-{id}-{date}.pdf
5. Open PDF and verify content:
   - Hospital name and details
   - Patient name and ID
   - Invoice number and date
   - Line items with amounts
   - Total with tax
```

**Verify**:

- [ ] Export button available
- [ ] PDF generates successfully
- [ ] Filename format correct
- [ ] Content readable and complete
- [ ] Layout professional

### Scenario 7.5: View Payment History

**Objective**: Verify payment history shown on invoice

**Steps**:

```
1. Open invoice with multiple payments
2. Scroll to "Payment History" section
3. Should show:
   - Payment 1: 100 MAD, Cash, 2026-05-10, REF-001
   - Payment 2: 150 MAD, Card, 2026-05-11, REF-002
   - Payment 3: 80 MAD, Cash, 2026-05-12, REF-003
4. Total paid: 330 MAD
```

**Verify**:

- [ ] All payments displayed
- [ ] Payment methods shown
- [ ] Dates and amounts correct
- [ ] Running total accurate

---

## 8️⃣ Edge Cases & Error Handling

### Scenario 8.1: Missing Required Fields

**Objective**: Verify proper validation of required fields

**Tests**:

```bash
# Missing hospitalId
POST /api/billing/invoices
Body: { "consultationId": "uuid" }
Response: {
  "error": "Missing required fields: hospitalId, consultationId",
  "status": 400
}

# Missing consultationId
POST /api/billing/invoices
Body: { "hospitalId": "uuid" }
Response: {
  "error": "Missing required fields: hospitalId, consultationId",
  "status": 400
}

# Missing amount in payment
POST /api/billing/invoices/invoice-uuid/payments
Body: { "hospitalId": "uuid", "paymentMethod": "cash" }
Response: {
  "error": "Missing required fields: ..., amount",
  "status": 400
}
```

**Verify**:

- [ ] Each missing field caught
- [ ] Error message lists all missing fields
- [ ] HTTP 400 status returned

### Scenario 8.2: Negative Amounts

**Objective**: Verify negative amounts are rejected

**Tests**:

```bash
# Negative payment
POST /api/billing/invoices/invoice-uuid/payments
Body: { "amount": -100 }
Response: {
  "error": "Amount must be greater than 0",
  "status": 400
}

# Zero amount
POST /api/billing/invoices/invoice-uuid/payments
Body: { "amount": 0 }
Response: {
  "error": "Amount must be greater than 0",
  "status": 400
}
```

**Verify**:

- [ ] Negative amounts rejected
- [ ] Zero amount rejected
- [ ] Clear error message

### Scenario 8.3: Unauthorized Access

**Objective**: Verify RBAC prevents unauthorized access

**Tests**:

```bash
# Patient trying to create invoice (insufficient permission)
POST /api/billing/invoices (with patient JWT token)
Response: {
  "error": "Insufficient permissions: billing:create required",
  "status": 403
}

# No token provided
POST /api/billing/invoices
Response: {
  "error": "Missing authentication token",
  "status": 401
}
```

**Verify**:

- [ ] Unauthorized users blocked
- [ ] Appropriate status codes (401, 403)
- [ ] Permission requirements enforced

### Scenario 8.4: Database Constraint Violations

**Objective**: Verify database constraints are handled gracefully

**Tests**:

```bash
# Try to create two invoices for same consultation
POST /api/billing/invoices (consultationId: X)
Response: { "invoice": { "id": "inv1" } }

POST /api/billing/invoices (consultationId: X)
Response: {
  "error": "Invoice already exists for this consultation",
  "status": 409  // Conflict
}
```

**Verify**:

- [ ] Duplicate constraint enforced
- [ ] Appropriate error returned
- [ ] No database errors exposed to client

### Scenario 8.5: Concurrent Payment Processing

**Objective**: Verify idempotency and race condition handling

**Steps**:

```bash
# Simulate concurrent payments (run simultaneously):

# Request 1
POST /api/billing/invoices/inv-uuid/payments
Body: { "amount": 330, "paymentMethod": "cash", "referenceNumber": "REF-001" }

# Request 2 (same time)
POST /api/billing/invoices/inv-uuid/payments
Body: { "amount": 330, "paymentMethod": "card", "referenceNumber": "REF-002" }

# Result:
# Request 1: Success, invoice status = paid (first one wins)
# Request 2: Fails with "Payment amount exceeds invoice total"
# Or both succeed with 330 each = 660 (overpayment, should fail)
```

**Verify**:

- [ ] First request processes
- [ ] Second request handled correctly
- [ ] No double-charging
- [ ] Overpayment prevented

---

## 🔍 Database Verification

### Check Invoice Table

```sql
SELECT COUNT(*) FROM invoices;
SELECT COUNT(*) FROM invoices WHERE status = 'paid';
SELECT SUM(total_amount) FROM invoices WHERE status = 'paid';
```

### Check Payment Table

```sql
SELECT COUNT(*) FROM payments;
SELECT COUNT(DISTINCT invoice_id) FROM payments;
SELECT SUM(amount) FROM payments;
```

### Check Refunds Table

```sql
SELECT COUNT(*) FROM refunds;
SELECT COUNT(DISTINCT invoice_id) FROM refunds;
```

### Check Insurance Claims Table

```sql
SELECT COUNT(*) FROM insurance_claims;
SELECT COUNT(DISTINCT invoice_id) FROM insurance_claims;
```

---

## 📊 Test Execution Checklist

- [ ] All 35+ scenarios executed
- [ ] All CRUD operations verified
- [ ] Permission checks passed
- [ ] Error handling validated
- [ ] Database constraints enforced
- [ ] Frontend integration tested
- [ ] PDF export working
- [ ] Statistics calculations correct
- [ ] Kafka events published
- [ ] Cache working properly
- [ ] Concurrent access handled
- [ ] No unhandled exceptions in logs

---

## 🚀 Performance Benchmarks

Target metrics for Phase 6:

| Operation      | Target                 | Actual |
| -------------- | ---------------------- | ------ |
| Create invoice | < 200ms                | -      |
| Get invoice    | < 50ms (< 10ms cached) | -      |
| List invoices  | < 100ms                | -      |
| Record payment | < 200ms                | -      |
| Get statistics | < 150ms                | -      |
| Process refund | < 300ms                | -      |

---

## 📝 Notes for QA

- Use real hospital IDs and patient IDs from Phase 2/3 testing
- Ensure database is clean between test runs
- Check Kafka topics for event publishing
- Monitor Redis cache keys
- Check database change logs for audit trail
- Verify all permissions assigned correctly
- Test with different user roles

---

## ✅ Sign-Off

Phase 6 testing complete when:

- [ ] All 35+ scenarios pass
- [ ] No critical bugs found
- [ ] Performance benchmarks met
- [ ] Database constraints verified
- [ ] RBAC permissions enforced
- [ ] Frontend integration working
- [ ] Documentation updated
- [ ] Postman collection available
