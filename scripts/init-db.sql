-- ============================================================================
-- GenidoChaYat - PostgreSQL Database Schema
-- Healthcare Platform for Moroccan Hospitals
-- ============================================================================

-- ============================================================================
-- Extensions
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "hstore";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ============================================================================
-- Multi-Tenancy Tables
-- ============================================================================

-- Hospitals/Organizations (Multi-tenant)
CREATE TABLE hospitals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  name_ar VARCHAR(255),
  address TEXT,
  city VARCHAR(100),
  region VARCHAR(100),
  phone VARCHAR(20),
  email VARCHAR(100),
  logo_url TEXT,
  settings JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_hospital_code (code),
  INDEX idx_hospital_city (city),
  INDEX idx_hospital_region (region)
);

-- ============================================================================
-- Users & Authentication
-- ============================================================================

-- Roles
CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hospital_id UUID REFERENCES hospitals(id) ON DELETE CASCADE,
  code VARCHAR(50) NOT NULL,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  permissions JSONB DEFAULT '[]'::jsonb,
  is_system BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(hospital_id, code),
  INDEX idx_role_hospital (hospital_id)
);

-- Permissions
CREATE TABLE permissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(100) UNIQUE NOT NULL,
  name VARCHAR(150) NOT NULL,
  description TEXT,
  category VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert base permissions (Phase 1 focus)
INSERT INTO permissions (code, name, category) VALUES
  ('read_patient_dpi', 'Read Patient DPI', 'patient'),
  ('create_patient', 'Create Patient', 'patient'),
  ('update_patient', 'Update Patient', 'patient'),
  ('delete_patient', 'Delete Patient', 'patient'),
  ('prescribe_medication', 'Prescribe Medication', 'prescription'),
  ('validate_prescription', 'Validate Prescription', 'prescription'),
  ('dispense_medication', 'Dispense Medication', 'pharmacy'),
  ('create_consultation', 'Create Consultation', 'consultation'),
  ('view_analytics', 'View Analytics', 'reporting'),
  ('manage_users', 'Manage Users', 'admin'),
  ('manage_hospital', 'Manage Hospital Settings', 'admin'),
  ('access_billing', 'Access Billing', 'billing'),
  ('create_appointment', 'Create Appointment', 'appointment'),
  ('validate_appointment', 'Validate Appointment', 'appointment'),
  ('refer_patient', 'Refer Patient to Specialist', 'referral')
ON CONFLICT DO NOTHING;

-- Users
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hospital_id UUID REFERENCES hospitals(id) ON DELETE CASCADE,
  email VARCHAR(150) UNIQUE NOT NULL,
  phone VARCHAR(20),
  password_hash VARCHAR(255),
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  first_name_ar VARCHAR(100),
  last_name_ar VARCHAR(100),
  ldap_username VARCHAR(100),
  role_id UUID REFERENCES roles(id),
  specialist_id UUID,
  license_number VARCHAR(50),
  is_active BOOLEAN DEFAULT TRUE,
  last_login TIMESTAMP,
  failed_login_attempts INT DEFAULT 0,
  locked_until TIMESTAMP,
  2fa_enabled BOOLEAN DEFAULT FALSE,
  2fa_method VARCHAR(20),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_email (email),
  INDEX idx_user_hospital (hospital_id),
  INDEX idx_user_ldap (ldap_username)
);

-- User Consents (GDPR/Data Sharing)
CREATE TABLE user_consents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  consent_type VARCHAR(50) NOT NULL,
  value BOOLEAN DEFAULT FALSE,
  consent_date TIMESTAMP,
  expires_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, consent_type),
  INDEX idx_consent_user (user_id)
);

-- ============================================================================
-- Core Patient Data (FHIR-aligned)
-- ============================================================================

-- Patients
CREATE TABLE patients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hospital_id UUID REFERENCES hospitals(id) ON DELETE CASCADE,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  first_name_ar VARCHAR(100),
  last_name_ar VARCHAR(100),
  date_of_birth DATE NOT NULL,
  nss VARCHAR(50) UNIQUE,
  gender VARCHAR(10),
  phone VARCHAR(20),
  email VARCHAR(100),
  address TEXT,
  city VARCHAR(100),
  region VARCHAR(100),
  country VARCHAR(100) DEFAULT 'Morocco',
  blood_group VARCHAR(10),
  national_id VARCHAR(50) UNIQUE,
  healthcare_id VARCHAR(50) UNIQUE,
  emergency_contact_name VARCHAR(150),
  emergency_contact_phone VARCHAR(20),
  emergency_contact_relation VARCHAR(50),
  allergies TEXT,
  medical_history JSONB DEFAULT '[]'::jsonb,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_patient_hospital (hospital_id),
  INDEX idx_patient_nss (nss),
  INDEX idx_patient_name (last_name, first_name),
  INDEX idx_patient_dob (date_of_birth)
);

-- Patient Conditions (Chronic diseases, etc.)
CREATE TABLE patient_conditions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  icd10_code VARCHAR(10) NOT NULL,
  condition_name VARCHAR(200) NOT NULL,
  onset_date DATE,
  status VARCHAR(50) DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_condition_patient (patient_id)
);

-- Patient Allergies
CREATE TABLE patient_allergies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  allergen_type VARCHAR(50),
  allergen_name VARCHAR(200) NOT NULL,
  severity VARCHAR(50),
  reaction TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_allergy_patient (patient_id)
);

-- Medical Records / DPI (Dossier Patient Informatisé)
CREATE TABLE medical_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  hospital_id UUID REFERENCES hospitals(id) ON DELETE CASCADE,
  record_type VARCHAR(50),
  record_data JSONB,
  encrypted BOOLEAN DEFAULT TRUE,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_record_patient (patient_id),
  INDEX idx_record_hospital (hospital_id)
);

-- ============================================================================
-- Encounters/Consultations (FHIR-aligned)
-- ============================================================================

CREATE TABLE encounters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  hospital_id UUID REFERENCES hospitals(id) ON DELETE CASCADE,
  doctor_id UUID REFERENCES users(id),
  encounter_type VARCHAR(50),
  status VARCHAR(50) DEFAULT 'planned',
  start_time TIMESTAMP,
  end_time TIMESTAMP,
  reason_for_visit TEXT,
  chief_complaint TEXT,
  findings JSONB DEFAULT '{}',
  diagnosis_codes JSONB DEFAULT '[]'::jsonb,
  notes TEXT,
  vital_signs JSONB,
  assessment_plan TEXT,
  is_complete BOOLEAN DEFAULT FALSE,
  signature_data JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_encounter_patient (patient_id),
  INDEX idx_encounter_doctor (doctor_id),
  INDEX idx_encounter_hospital (hospital_id),
  INDEX idx_encounter_status (status),
  INDEX idx_encounter_date (start_time)
);

-- Vital Signs
CREATE TABLE vital_signs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  encounter_id UUID REFERENCES encounters(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  measured_by UUID REFERENCES users(id),
  temperature_celsius NUMERIC(5,2),
  systolic_bp INT,
  diastolic_bp INT,
  heart_rate INT,
  respiratory_rate INT,
  weight_kg NUMERIC(6,2),
  height_cm NUMERIC(5,1),
  oxygen_saturation NUMERIC(5,2),
  measured_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_vitals_encounter (encounter_id),
  INDEX idx_vitals_patient (patient_id)
);

-- ============================================================================
-- Appointments (FHIR Schedule/Appointment)
-- ============================================================================

CREATE TABLE doctor_schedules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  doctor_id UUID REFERENCES users(id) ON DELETE CASCADE,
  hospital_id UUID REFERENCES hospitals(id) ON DELETE CASCADE,
  day_of_week INT,
  start_time TIME,
  end_time TIME,
  slot_duration_minutes INT DEFAULT 30,
  is_available BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_schedule_doctor (doctor_id),
  INDEX idx_schedule_hospital (hospital_id)
);

CREATE TABLE appointments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  doctor_id UUID REFERENCES users(id) ON DELETE CASCADE,
  hospital_id UUID REFERENCES hospitals(id) ON DELETE CASCADE,
  appointment_date DATE NOT NULL,
  appointment_time TIME NOT NULL,
  appointment_type VARCHAR(50),
  status VARCHAR(50) DEFAULT 'scheduled',
  notes TEXT,
  created_by UUID REFERENCES users(id),
  checked_in_at TIMESTAMP,
  checked_in_by UUID REFERENCES users(id),
  cancelled_reason TEXT,
  cancelled_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_appointment_patient (patient_id),
  INDEX idx_appointment_doctor (doctor_id),
  INDEX idx_appointment_hospital (hospital_id),
  INDEX idx_appointment_date (appointment_date),
  INDEX idx_appointment_status (status)
);

-- ============================================================================
-- Medications & Prescriptions (FHIR-aligned)
-- ============================================================================

CREATE TABLE medications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  name_ar VARCHAR(255),
  description TEXT,
  active_ingredient VARCHAR(255),
  dosage_form VARCHAR(100),
  strength VARCHAR(100),
  manufacturer VARCHAR(150),
  ndc_code VARCHAR(50),
  therapeutic_class VARCHAR(100),
  contraindications JSONB DEFAULT '[]'::jsonb,
  side_effects JSONB DEFAULT '[]'::jsonb,
  drug_interactions JSONB DEFAULT '[]'::jsonb,
  is_controlled BOOLEAN DEFAULT FALSE,
  requires_prescription BOOLEAN DEFAULT TRUE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_medication_code (code),
  INDEX idx_medication_name (name)
);

-- Prescriptions
CREATE TABLE prescriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  encounter_id UUID REFERENCES encounters(id),
  prescriber_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  hospital_id UUID REFERENCES hospitals(id) ON DELETE CASCADE,
  medication_id UUID REFERENCES medications(id),
  dosage_value NUMERIC(10,2) NOT NULL,
  dosage_unit VARCHAR(50),
  frequency VARCHAR(100),
  route_of_administration VARCHAR(100),
  duration_days INT,
  quantity INT,
  refills_allowed INT,
  instructions TEXT,
  reason_for_prescription TEXT,
  status VARCHAR(50) DEFAULT 'draft',
  signature_data JSONB,
  prescription_number VARCHAR(50) UNIQUE,
  validator_id UUID REFERENCES users(id),
  validation_date TIMESTAMP,
  interaction_check_result JSONB,
  allergy_check_result JSONB,
  is_electronic BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP,
  INDEX idx_prescription_patient (patient_id),
  INDEX idx_prescription_prescriber (prescriber_id),
  INDEX idx_prescription_status (status),
  INDEX idx_prescription_hospital (hospital_id)
);

-- Medication Dispensing (Pharmacy)
CREATE TABLE medication_dispensing (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  prescription_id UUID REFERENCES prescriptions(id) ON DELETE CASCADE,
  pharmacist_id UUID REFERENCES users(id),
  hospital_id UUID REFERENCES hospitals(id),
  batch_number VARCHAR(50),
  expiry_date DATE,
  quantity_dispensed INT,
  unit_price NUMERIC(10,2),
  total_price NUMERIC(12,2),
  status VARCHAR(50) DEFAULT 'pending',
  dispensed_at TIMESTAMP,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_dispensing_prescription (prescription_id),
  INDEX idx_dispensing_pharmacist (pharmacist_id),
  INDEX idx_dispensing_hospital (hospital_id)
);

-- ============================================================================
-- Billing & Invoicing (FHIR-aligned)
-- ============================================================================

CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  hospital_id UUID REFERENCES hospitals(id) ON DELETE CASCADE,
  invoice_number VARCHAR(50) UNIQUE NOT NULL,
  status VARCHAR(50) DEFAULT 'draft',
  total_amount NUMERIC(12,2),
  insurance_coverage NUMERIC(12,2),
  patient_due NUMERIC(12,2),
  invoice_date DATE,
  due_date DATE,
  paid_date DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_invoice_patient (patient_id),
  INDEX idx_invoice_hospital (hospital_id),
  INDEX idx_invoice_status (status),
  INDEX idx_invoice_date (invoice_date)
);

CREATE TABLE invoice_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id UUID REFERENCES invoices(id) ON DELETE CASCADE,
  encounter_id UUID REFERENCES encounters(id),
  prescription_id UUID REFERENCES prescriptions(id),
  service_code VARCHAR(50),
  service_description VARCHAR(255),
  quantity INT,
  unit_price NUMERIC(10,2),
  total_price NUMERIC(12,2),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_item_invoice (invoice_id)
);

-- ============================================================================
-- Audit & Security
-- ============================================================================

-- Access Logs (Immutable audit trail)
CREATE TABLE access_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id),
  hospital_id UUID REFERENCES hospitals(id),
  resource_type VARCHAR(100),
  resource_id UUID,
  action VARCHAR(50),
  ip_address INET,
  user_agent TEXT,
  success BOOLEAN,
  failure_reason TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  -- This table is append-only, no updates
);

CREATE INDEX idx_access_log_user ON access_logs(user_id);
CREATE INDEX idx_access_log_resource ON access_logs(resource_type, resource_id);
CREATE INDEX idx_access_log_date ON access_logs(created_at);

-- Change Logs (Data modifications)
CREATE TABLE change_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id),
  hospital_id UUID REFERENCES hospitals(id),
  table_name VARCHAR(100),
  record_id UUID,
  operation VARCHAR(20),
  old_values JSONB,
  new_values JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  -- This table is append-only, no updates
);

CREATE INDEX idx_change_log_table ON change_logs(table_name);
CREATE INDEX idx_change_log_record ON change_logs(record_id);
CREATE INDEX idx_change_log_date ON change_logs(created_at);

-- ============================================================================
-- Event Bus (Kafka Topics Metadata)
-- ============================================================================

CREATE TABLE event_topics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  topic_name VARCHAR(100) UNIQUE NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert base event topics
INSERT INTO event_topics (topic_name, description) VALUES
  ('patient.created', 'New patient registered'),
  ('patient.updated', 'Patient information updated'),
  ('appointment.scheduled', 'Appointment scheduled'),
  ('appointment.cancelled', 'Appointment cancelled'),
  ('consultation.completed', 'Consultation completed'),
  ('prescription.issued', 'Prescription issued'),
  ('prescription.validated', 'Prescription validated'),
  ('medication.dispensed', 'Medication dispensed'),
  ('invoice.created', 'Invoice created'),
  ('referral.created', 'Patient referred to specialist'),
  ('referral.completed', 'Specialist feedback provided')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- Functions for timestamp management
-- ============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to tables with updated_at
CREATE TRIGGER update_hospitals_updated_at BEFORE UPDATE ON hospitals
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_patients_updated_at BEFORE UPDATE ON patients
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_encounters_updated_at BEFORE UPDATE ON encounters
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_prescriptions_updated_at BEFORE UPDATE ON prescriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
