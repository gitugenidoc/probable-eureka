-- Digital Card Tables Migration

-- Create digital_cards table
CREATE TABLE IF NOT EXISTS digital_cards (
  id BIGSERIAL PRIMARY KEY,
  card_id VARCHAR(50) UNIQUE NOT NULL,
  patient_id BIGINT NOT NULL,
  hospital_id BIGINT NOT NULL,
  card_type VARCHAR(20) NOT NULL DEFAULT 'standard', -- standard, premium, emergency
  qr_code_image TEXT NOT NULL, -- Base64 PNG image
  nfc_data JSONB NOT NULL, -- NFC data in NDEF format
  issued_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  revoked_at TIMESTAMP,
  revocation_reason VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_digital_cards_patient 
    FOREIGN KEY (patient_id) 
    REFERENCES patients(id) ON DELETE CASCADE,
  CONSTRAINT fk_digital_cards_hospital 
    FOREIGN KEY (hospital_id) 
    REFERENCES hospitals(id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX idx_digital_cards_card_id ON digital_cards(card_id);
CREATE INDEX idx_digital_cards_patient_hospital ON digital_cards(patient_id, hospital_id);
CREATE INDEX idx_digital_cards_active ON digital_cards(is_active) WHERE is_active = true;
CREATE INDEX idx_digital_cards_expires_at ON digital_cards(expires_at);
CREATE INDEX idx_digital_cards_issued_at ON digital_cards(issued_at);

-- Create card_scans table (for audit/analytics)
CREATE TABLE IF NOT EXISTS card_scans (
  id BIGSERIAL PRIMARY KEY,
  card_id VARCHAR(50) NOT NULL,
  patient_id BIGINT NOT NULL,
  hospital_id BIGINT NOT NULL,
  scan_type VARCHAR(20) NOT NULL, -- qr_code, nfc, manual
  scan_location VARCHAR(100),
  scanned_by VARCHAR(255), -- User ID or device ID
  scan_data JSONB, -- Additional scan context
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_card_scans_card 
    FOREIGN KEY (card_id) 
    REFERENCES digital_cards(card_id) ON DELETE CASCADE,
  CONSTRAINT fk_card_scans_patient 
    FOREIGN KEY (patient_id) 
    REFERENCES patients(id) ON DELETE CASCADE
);

-- Indexes for card_scans
CREATE INDEX idx_card_scans_card_id ON card_scans(card_id);
CREATE INDEX idx_card_scans_patient_id ON card_scans(patient_id);
CREATE INDEX idx_card_scans_created_at ON card_scans(created_at);
CREATE INDEX idx_card_scans_scan_type ON card_scans(scan_type);

-- Create card_requests table (for issuing/replacing cards)
CREATE TABLE IF NOT EXISTS card_requests (
  id BIGSERIAL PRIMARY KEY,
  patient_id BIGINT NOT NULL,
  hospital_id BIGINT NOT NULL,
  request_type VARCHAR(20) NOT NULL, -- new, replacement, renewal
  reason VARCHAR(255),
  status VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending, approved, rejected, issued
  requested_by BIGINT,
  approved_by BIGINT,
  card_id VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_card_requests_patient 
    FOREIGN KEY (patient_id) 
    REFERENCES patients(id) ON DELETE CASCADE,
  CONSTRAINT fk_card_requests_hospital 
    FOREIGN KEY (hospital_id) 
    REFERENCES hospitals(id) ON DELETE CASCADE
);

-- Indexes for card_requests
CREATE INDEX idx_card_requests_patient ON card_requests(patient_id);
CREATE INDEX idx_card_requests_status ON card_requests(status);
CREATE INDEX idx_card_requests_created_at ON card_requests(created_at);

-- Add update_updated_at_column trigger for digital_cards
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_digital_cards_updated_at BEFORE UPDATE ON digital_cards
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add RBAC permissions for digital card management
INSERT INTO permissions (name, description) VALUES
  ('digital_card:create', 'Create digital health cards for patients'),
  ('digital_card:read', 'View digital health cards'),
  ('digital_card:update', 'Update digital card information'),
  ('digital_card:delete', 'Revoke/delete digital health cards'),
  ('digital_card:scan', 'Scan digital cards (QR/NFC)')
ON CONFLICT (name) DO NOTHING;

-- Assign permissions to roles
-- Admin - All permissions
INSERT INTO role_permissions (role_name, permission_name) VALUES
  ('Admin', 'digital_card:create'),
  ('Admin', 'digital_card:read'),
  ('Admin', 'digital_card:update'),
  ('Admin', 'digital_card:delete'),
  ('Admin', 'digital_card:scan')
ON CONFLICT (role_name, permission_name) DO NOTHING;

-- Doctor - Create and read
INSERT INTO role_permissions (role_name, permission_name) VALUES
  ('Doctor', 'digital_card:create'),
  ('Doctor', 'digital_card:read'),
  ('Doctor', 'digital_card:scan')
ON CONFLICT (role_name, permission_name) DO NOTHING;

-- Nurse - Read only
INSERT INTO role_permissions (role_name, permission_name) VALUES
  ('Nurse', 'digital_card:read'),
  ('Nurse', 'digital_card:scan')
ON CONFLICT (role_name, permission_name) DO NOTHING;

-- Patient - Read and scan their own card
INSERT INTO role_permissions (role_name, permission_name) VALUES
  ('Patient', 'digital_card:read'),
  ('Patient', 'digital_card:scan')
ON CONFLICT (role_name, permission_name) DO NOTHING;

-- Billing_Staff - Read for identification
INSERT INTO role_permissions (role_name, permission_name) VALUES
  ('Billing_Staff', 'digital_card:read'),
  ('Billing_Staff', 'digital_card:scan')
ON CONFLICT (role_name, permission_name) DO NOTHING;

-- Pharmacist - Read and scan
INSERT INTO role_permissions (role_name, permission_name) VALUES
  ('Pharmacist', 'digital_card:read'),
  ('Pharmacist', 'digital_card:scan')
ON CONFLICT (role_name, permission_name) DO NOTHING;
