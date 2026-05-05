-- ============================================================================
-- Phase 6 Migration: Billing & Invoicing Tables
-- ============================================================================
-- This migration adds comprehensive billing support to the database
-- Run this after init-db.sql to update the schema

-- ============================================================================
-- Update invoices table with additional columns
-- ============================================================================

ALTER TABLE invoices ADD COLUMN IF NOT EXISTS consultation_id UUID REFERENCES encounters(id);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS encounter_date TIMESTAMP;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS issue_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS subtotal NUMERIC(12,2);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS tax_amount NUMERIC(12,2);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS currency VARCHAR(3) DEFAULT 'MAD';
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS notes TEXT;

-- Drop old columns if they exist (backwards compatibility)
ALTER TABLE invoices DROP COLUMN IF EXISTS invoice_number CASCADE;
ALTER TABLE invoices DROP COLUMN IF EXISTS insurance_coverage CASCADE;
ALTER TABLE invoices DROP COLUMN IF EXISTS patient_due CASCADE;
ALTER TABLE invoices DROP COLUMN IF EXISTS paid_date CASCADE;
ALTER TABLE invoices DROP COLUMN IF EXISTS total_amount CASCADE;
ALTER TABLE invoices DROP COLUMN IF EXISTS invoice_date CASCADE;

-- Add new total_amount with correct definition
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS total_amount NUMERIC(12,2) DEFAULT 0;

-- Create unique constraint
ALTER TABLE invoices ADD CONSTRAINT unique_hospital_consultation_invoice 
  UNIQUE (hospital_id, consultation_id) ON CONFLICT DO NOTHING;

-- ============================================================================
-- Update invoice_items table with additional columns
-- ============================================================================

ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS category VARCHAR(50) DEFAULT 'service';
ALTER TABLE invoice_items DROP COLUMN IF EXISTS encounter_id CASCADE;
ALTER TABLE invoice_items DROP COLUMN IF EXISTS prescription_id CASCADE;
ALTER TABLE invoice_items DROP COLUMN IF EXISTS service_code CASCADE;
ALTER TABLE invoice_items DROP COLUMN IF EXISTS service_description CASCADE;
ALTER TABLE invoice_items DROP COLUMN IF EXISTS quantity CASCADE;
ALTER TABLE invoice_items DROP COLUMN IF EXISTS unit_price CASCADE;
ALTER TABLE invoice_items DROP COLUMN IF EXISTS total_price CASCADE;

-- Add columns with correct naming
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS description VARCHAR(255);
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS quantity INT DEFAULT 1;
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS unit_price NUMERIC(10,2) DEFAULT 0;
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS amount NUMERIC(12,2) DEFAULT 0;

-- ============================================================================
-- Create Payments table
-- ============================================================================

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL,
  payment_method VARCHAR(50) NOT NULL, -- e.g., 'cash', 'card', 'bank_transfer', 'insurance'
  reference_number VARCHAR(100),
  payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  status VARCHAR(50) DEFAULT 'completed', -- 'completed', 'pending', 'failed'
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_payments_invoice ON payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

-- ============================================================================
-- Create Refunds table
-- ============================================================================

CREATE TABLE IF NOT EXISTS refunds (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL,
  reason VARCHAR(255) NOT NULL,
  refund_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'processed'
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_refunds_invoice ON refunds(invoice_id);
CREATE INDEX IF NOT EXISTS idx_refunds_date ON refunds(refund_date);
CREATE INDEX IF NOT EXISTS idx_refunds_status ON refunds(status);

-- ============================================================================
-- Create Insurance Claims table
-- ============================================================================

CREATE TABLE IF NOT EXISTS insurance_claims (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  insurance_provider VARCHAR(100) NOT NULL,
  policy_number VARCHAR(100) NOT NULL,
  claim_amount NUMERIC(12,2) NOT NULL,
  claim_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  approved_amount NUMERIC(12,2),
  status VARCHAR(50) DEFAULT 'submitted', -- 'submitted', 'approved', 'rejected', 'paid'
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_insurance_claims_invoice ON insurance_claims(invoice_id);
CREATE INDEX IF NOT EXISTS idx_insurance_claims_provider ON insurance_claims(insurance_provider);
CREATE INDEX IF NOT EXISTS idx_insurance_claims_date ON insurance_claims(claim_date);
CREATE INDEX IF NOT EXISTS idx_insurance_claims_status ON insurance_claims(status);

-- ============================================================================
-- Add billing-related event topics
-- ============================================================================

INSERT INTO event_topics (topic_name, description) VALUES
  ('invoice.created', 'Invoice created for consultation'),
  ('invoice.updated', 'Invoice information updated'),
  ('payment.recorded', 'Payment received for invoice'),
  ('refund.initiated', 'Refund request initiated'),
  ('insurance.claim.created', 'Insurance claim submitted'),
  ('billing.report.generated', 'Billing report generated')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- Update timestamps trigger for new tables
-- ============================================================================

CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_refunds_updated_at BEFORE UPDATE ON refunds
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_insurance_claims_updated_at BEFORE UPDATE ON insurance_claims
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- Add billing permissions to permissions table
-- ============================================================================

INSERT INTO permissions (name, description) VALUES
  ('billing:create', 'Create invoices and billing records'),
  ('billing:read', 'View billing information'),
  ('billing:update', 'Update billing records and process payments'),
  ('billing:delete', 'Delete billing records'),
  ('insurance:manage', 'Manage insurance claims')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- Migration Complete
-- ============================================================================

COMMIT;
