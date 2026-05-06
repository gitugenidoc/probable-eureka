CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  phone VARCHAR(20),
  avatar_url TEXT,
  user_type VARCHAR(50) NOT NULL, 
  status VARCHAR(50) DEFAULT 'active', 
  created_at DATETIME DEFAULT (datetime('now')),
  updated_at DATETIME DEFAULT (datetime('now')),
  deleted_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(100) NOT NULL,
  granted_at DATETIME DEFAULT (datetime('now')),
  UNIQUE(user_id, role)
);

CREATE TABLE IF NOT EXISTS login_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ip_address VARCHAR(45),
  user_agent TEXT,
  logged_in_at DATETIME DEFAULT (datetime('now'))
);





CREATE TABLE IF NOT EXISTS fhir_resources (
  id VARCHAR(64) PRIMARY KEY,
  resource_type VARCHAR(100) NOT NULL, 
  data TEXT NOT NULL,
  created_at DATETIME DEFAULT (datetime('now')),
  updated_at DATETIME DEFAULT (datetime('now')),
  deleted_at TIMESTAMP,
  
  
);





CREATE TABLE IF NOT EXISTS dmp (
  id VARCHAR(64) PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  status VARCHAR(50) DEFAULT 'active',
  created_at DATETIME DEFAULT (datetime('now')),
  updated_at DATETIME DEFAULT (datetime('now')),
  UNIQUE(patient_id)
);

CREATE TABLE IF NOT EXISTS dmp_access_permissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  practitioner_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  specialties TEXT,
  status VARCHAR(50) DEFAULT 'active', 
  granted_at DATETIME DEFAULT (datetime('now')),
  revoked_at TIMESTAMP,
  expires_at TIMESTAMP,
  UNIQUE(patient_id, practitioner_id)
);

CREATE TABLE IF NOT EXISTS dmp_access_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id),
  practitioner_id VARCHAR(64) NOT NULL REFERENCES users(id),
  action VARCHAR(50), 
  accessed_at DATETIME DEFAULT (datetime('now')),
  ip_address VARCHAR(45),
  user_agent TEXT,
  
  
);





CREATE TABLE IF NOT EXISTS organizations (
  id VARCHAR(64) PRIMARY KEY,
  data TEXT NOT NULL,
  status VARCHAR(50) DEFAULT 'active',
  created_at DATETIME DEFAULT (datetime('now')),
  updated_at DATETIME DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sih_integrations (
  id VARCHAR(64) PRIMARY KEY,
  organization_id VARCHAR(64) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  status VARCHAR(50) DEFAULT 'active',
  created_at DATETIME DEFAULT (datetime('now')),
  updated_at DATETIME DEFAULT (datetime('now'))
);





CREATE TABLE IF NOT EXISTS genidoc_cards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id VARCHAR(100) UNIQUE NOT NULL,
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_number VARCHAR(100) NOT NULL,
  issue_date TIMESTAMP NOT NULL,
  expiry_date TIMESTAMP NOT NULL,
  status VARCHAR(50) DEFAULT 'active', 
  created_at DATETIME DEFAULT (datetime('now')),
  updated_at DATETIME DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS card_scans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id VARCHAR(100) NOT NULL REFERENCES genidoc_cards(card_id),
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id),
  scanned_at DATETIME DEFAULT (datetime('now')),
  scanned_by VARCHAR(64) REFERENCES users(id),
  ip_address VARCHAR(45),
  
  
);





CREATE TABLE IF NOT EXISTS appointments (
  id VARCHAR(64) PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id),
  practitioner_id VARCHAR(64) NOT NULL REFERENCES users(id),
  organization_id VARCHAR(64) REFERENCES organizations(id),
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP NOT NULL,
  reason TEXT,
  status VARCHAR(50) DEFAULT 'proposed',
  created_at DATETIME DEFAULT (datetime('now')),
  updated_at DATETIME DEFAULT (datetime('now')),
  
  
  
);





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
  consultation_date DATETIME DEFAULT (datetime('now')),
  created_at DATETIME DEFAULT (datetime('now')),
  updated_at DATETIME DEFAULT (datetime('now')),
  
  
);





CREATE TABLE IF NOT EXISTS prescriptions (
  id VARCHAR(64) PRIMARY KEY,
  patient_id VARCHAR(64) NOT NULL REFERENCES users(id),
  prescriber_id VARCHAR(64) NOT NULL REFERENCES users(id),
  medication_name VARCHAR(255) NOT NULL,
  dosage VARCHAR(100),
  frequency VARCHAR(100),
  quantity INT,
  prescribed_date DATETIME DEFAULT (datetime('now')),
  validity_end TIMESTAMP,
  status VARCHAR(50) DEFAULT 'active',
  created_at DATETIME DEFAULT (datetime('now')),
  updated_at DATETIME DEFAULT (datetime('now')),
  
  
);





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
  created_at DATETIME DEFAULT (datetime('now')),
  updated_at DATETIME DEFAULT (datetime('now')),
  
  
);





CREATE TABLE IF NOT EXISTS api_access_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id VARCHAR(64) REFERENCES users(id),
  method VARCHAR(10),
  path VARCHAR(500),
  status_code INT,
  duration_ms INT,
  ip_address VARCHAR(45),
  user_agent TEXT,
  accessed_at DATETIME DEFAULT (datetime('now')),
  
  
);





CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_user_type ON users(user_type);
CREATE INDEX idx_fhir_resources_type ON fhir_resources(resource_type);
CREATE INDEX idx_dmp_patient ON dmp(patient_id);
CREATE INDEX idx_cards_patient ON genidoc_cards(patient_id);
CREATE INDEX idx_appointments_patient ON appointments(patient_id);
CREATE INDEX idx_consultations_patient ON consultations(patient_id);
CREATE INDEX idx_prescriptions_patient ON prescriptions(patient_id);






INSERT INTO user_roles (user_id, role) 
SELECT DISTINCT user_id, 'patients:read' 
FROM user_roles WHERE user_type = 'patient' 
ON CONFLICT DO NOTHING;


INSERT INTO user_roles (user_id, role)
SELECT DISTINCT user_id, 'patients:read'
FROM user_roles WHERE user_type = 'doctor'
ON CONFLICT DO NOTHING;


INSERT INTO user_roles (user_id, role)
SELECT DISTINCT user_id, 'prescriptions:read'
FROM user_roles WHERE user_type = 'pharmacist'
ON CONFLICT DO NOTHING;

