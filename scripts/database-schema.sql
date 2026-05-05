-- GeniDoc Hayat Database Schema
-- PostgreSQL 14+
-- Conforme FHIR, RGPD, HIPAA, ISO 27001

-- ==============================================
-- USER MANAGEMENT
-- ==============================================

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  phone VARCHAR(20),
  avatar_url TEXT,
  user_type VARCHAR(50) NOT NULL, -- patient, doctor, pharmacist, admin, organization
  status VARCHAR(50) DEFAULT 'active', -- active, inactive, suspended, deleted
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_roles (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(100) NOT NULL,
  granted_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, role)
);

CREATE TABLE IF NOT EXISTS login_history (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ip_address VARCHAR(45),
  user_agent TEXT,
  logged_in_at TIMESTAMP DEFAULT NOW()
);

-- ==============================================
-- FHIR RESOURCES
-- ==============================================

CREATE TABLE IF NOT EXISTS fhir_resources (
  id VARCHAR(64) PRIMARY KEY,
  resource_type VARCHAR(100) NOT NULL, -- Patient, Practitioner, Organization, etc.
  data JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP,
  INDEX (resource_type),
  INDEX (created_at)
);

-- ==============================================
-- DMP - DOSSIER MÉDICAL PERSONNEL
-- ==============================================

CREATE TABLE IF NOT EXISTS dmp (
  id VARCHAR(64) PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data JSONB NOT NULL,
  status VARCHAR(50) DEFAULT 'active',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(patient_id)
);

CREATE TABLE IF NOT EXISTS dmp_access_permissions (
  id SERIAL PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  practitioner_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  specialties JSONB,
  status VARCHAR(50) DEFAULT 'active', -- active, revoked, expired
  granted_at TIMESTAMP DEFAULT NOW(),
  revoked_at TIMESTAMP,
  expires_at TIMESTAMP,
  UNIQUE(patient_id, practitioner_id)
);

CREATE TABLE IF NOT EXISTS dmp_access_logs (
  id SERIAL PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id),
  practitioner_id VARCHAR(64) NOT NULL REFERENCES users(id),
  action VARCHAR(50), -- READ, CREATE, UPDATE, DELETE
  accessed_at TIMESTAMP DEFAULT NOW(),
  ip_address VARCHAR(45),
  user_agent TEXT,
  INDEX (patient_id, accessed_at),
  INDEX (practitioner_id, accessed_at)
);

-- ==============================================
-- ORGANIZATIONS & SPECIALTIES
-- ==============================================

CREATE TABLE IF NOT EXISTS organizations (
  id VARCHAR(64) PRIMARY KEY,
  data JSONB NOT NULL,
  status VARCHAR(50) DEFAULT 'active',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sih_integrations (
  id VARCHAR(64) PRIMARY KEY,
  organization_id VARCHAR(64) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  data JSONB NOT NULL,
  status VARCHAR(50) DEFAULT 'active',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ==============================================
-- GENIDOC CARD
-- ==============================================

CREATE TABLE IF NOT EXISTS genidoc_cards (
  id SERIAL PRIMARY KEY,
  card_id VARCHAR(100) UNIQUE NOT NULL,
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_number VARCHAR(100) NOT NULL,
  issue_date TIMESTAMP NOT NULL,
  expiry_date TIMESTAMP NOT NULL,
  status VARCHAR(50) DEFAULT 'active', -- active, deactivated, lost, stolen
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS card_scans (
  id SERIAL PRIMARY KEY,
  card_id VARCHAR(100) NOT NULL REFERENCES genidoc_cards(card_id),
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id),
  scanned_at TIMESTAMP DEFAULT NOW(),
  scanned_by VARCHAR(64) REFERENCES users(id),
  ip_address VARCHAR(45),
  INDEX (card_id, scanned_at),
  INDEX (patient_id, scanned_at)
);

-- ==============================================
-- APPOINTMENTS
-- ==============================================

CREATE TABLE IF NOT EXISTS appointments (
  id VARCHAR(64) PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id),
  practitioner_id VARCHAR(64) NOT NULL REFERENCES users(id),
  organization_id VARCHAR(64) REFERENCES organizations(id),
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP NOT NULL,
  reason TEXT,
  status VARCHAR(50) DEFAULT 'proposed',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  INDEX (patient_id, start_time),
  INDEX (practitioner_id, start_time),
  INDEX (status)
);

-- ==============================================
-- CONSULTATIONS
-- ==============================================

CREATE TABLE IF NOT EXISTS consultations (
  id VARCHAR(64) PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id),
  practitioner_id VARCHAR(64) NOT NULL REFERENCES users(id),
  appointment_id VARCHAR(64) REFERENCES appointments(id),
  diagnosis TEXT,
  findings TEXT,
  assessment TEXT,
  plan TEXT,
  specialty VARCHAR(100),
  consultation_date TIMESTAMP DEFAULT NOW(),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  INDEX (patient_id, consultation_date),
  INDEX (practitioner_id, consultation_date)
);

-- ==============================================
-- PRESCRIPTIONS
-- ==============================================

CREATE TABLE IF NOT EXISTS prescriptions (
  id VARCHAR(64) PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id),
  prescriber_id VARCHAR(64) NOT NULL REFERENCES users(id),
  medication_name VARCHAR(255) NOT NULL,
  dosage VARCHAR(100),
  frequency VARCHAR(100),
  quantity INT,
  prescribed_date TIMESTAMP DEFAULT NOW(),
  validity_end TIMESTAMP,
  status VARCHAR(50) DEFAULT 'active',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  INDEX (patient_id, prescribed_date),
  INDEX (status)
);

-- ==============================================
-- INVOICES
-- ==============================================

CREATE TABLE IF NOT EXISTS invoices (
  id VARCHAR(64) PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id),
  organization_id VARCHAR(64) REFERENCES organizations(id),
  consultation_id VARCHAR(64) REFERENCES consultations(id),
  amount_net DECIMAL(10, 2),
  amount_gross DECIMAL(10, 2),
  currency VARCHAR(3) DEFAULT 'MAD',
  status VARCHAR(50) DEFAULT 'draft',
  issued_date TIMESTAMP,
  due_date TIMESTAMP,
  paid_date TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  INDEX (patient_id, issued_date),
  INDEX (status)
);

-- ==============================================
-- API AUDIT LOGS
-- ==============================================

CREATE TABLE IF NOT EXISTS api_access_logs (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(64) REFERENCES users(id),
  method VARCHAR(10),
  path VARCHAR(500),
  status_code INT,
  duration_ms INT,
  ip_address VARCHAR(45),
  user_agent TEXT,
  accessed_at TIMESTAMP DEFAULT NOW(),
  INDEX (user_id, accessed_at),
  INDEX (accessed_at)
);

-- ==============================================
-- INDICES
-- ==============================================

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_user_type ON users(user_type);
CREATE INDEX idx_fhir_resources_type ON fhir_resources(resource_type);
CREATE INDEX idx_dmp_patient ON dmp(patient_id);
CREATE INDEX idx_cards_patient ON genidoc_cards(patient_id);
CREATE INDEX idx_appointments_patient ON appointments(patient_id);
CREATE INDEX idx_consultations_patient ON consultations(patient_id);
CREATE INDEX idx_prescriptions_patient ON prescriptions(patient_id);

-- ==============================================
-- PERMISSIONS (RBAC Setup)
-- ==============================================

-- Patient roles
INSERT INTO user_roles (user_id, role) 
SELECT DISTINCT user_id, 'patients:read' 
FROM user_roles WHERE user_type = 'patient' 
ON CONFLICT DO NOTHING;

-- Doctor roles
INSERT INTO user_roles (user_id, role)
SELECT DISTINCT user_id, 'patients:read'
FROM user_roles WHERE user_type = 'doctor'
ON CONFLICT DO NOTHING;

-- Pharmacist roles
INSERT INTO user_roles (user_id, role)
SELECT DISTINCT user_id, 'prescriptions:read'
FROM user_roles WHERE user_type = 'pharmacist'
ON CONFLICT DO NOTHING;
