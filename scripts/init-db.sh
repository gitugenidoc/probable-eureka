#!/bin/bash
# Initialization Script - Sets up database and seeds test data

echo "🚀 GeniDoc Hayat - Database Initialization"

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}Step 1: Creating database schema...${NC}"
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f /docker-entrypoint-initdb.d/01-schema.sql
echo -e "${GREEN}✓ Schema created${NC}"

echo -e "${BLUE}Step 2: Seeding test data...${NC}"
# Créer quelques utilisateurs de test
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -U $DB_USER -d $DB_NAME << EOF
-- Patients
INSERT INTO users (id, email, password, first_name, last_name, phone, user_type, status)
VALUES 
  ('PAT001', 'patient1@example.com', '\$2b\$10\$hash', 'Ahmed', 'Mohamed', '0612345678', 'patient', 'active'),
  ('PAT002', 'patient2@example.com', '\$2b\$10\$hash', 'Fatima', 'Ben', '0687654321', 'patient', 'active')
ON CONFLICT DO NOTHING;

-- Doctors
INSERT INTO users (id, email, password, first_name, last_name, phone, user_type, status)
VALUES 
  ('DOC001', 'doctor1@example.com', '\$2b\$10\$hash', 'Dr. Hassan', 'Bennani', '0611111111', 'doctor', 'active'),
  ('DOC002', 'doctor2@example.com', '\$2b\$10\$hash', 'Dr. Layla', 'Alami', '0622222222', 'doctor', 'active')
ON CONFLICT DO NOTHING;

-- Assign roles
INSERT INTO user_roles (user_id, role) 
VALUES 
  ('PAT001', 'patients:read'),
  ('PAT002', 'patients:read'),
  ('DOC001', 'patients:read'),
  ('DOC001', 'consultations:create'),
  ('DOC002', 'patients:read'),
  ('DOC002', 'consultations:create')
ON CONFLICT DO NOTHING;

-- Initialize DMP for patients
INSERT INTO dmp (id, patient_id, data, status)
VALUES 
  ('DMP001', 'PAT001', '{"allergies":[],"medications":[],"consultations":[],"immunizations":[]}', 'active'),
  ('DMP002', 'PAT002', '{"allergies":[],"medications":[],"consultations":[],"immunizations":[]}', 'active')
ON CONFLICT DO NOTHING;

-- Create organizations
INSERT INTO organizations (id, data, status)
VALUES 
  ('ORG001', '{"name":"Hopital Central Rabat","type":"hospital","specialties":["cardiology","orthopedy"],"accreditations":["ISO27001","RGPD","HIPAA"]}', 'active'),
  ('ORG002', '{"name":"Clinique Al-Amal","type":"clinic","specialties":["dermatology","general"],"accreditations":["RGPD"]}', 'active')
ON CONFLICT DO NOTHING;

EOF

echo -e "${GREEN}✓ Test data seeded${NC}"
echo -e "${GREEN}✓ Database initialization complete!${NC}"
echo ""
echo -e "${BLUE}Next steps:${NC}"
echo "1. Start the API: npm start"
echo "2. Frontend will be at http://localhost:3001"
echo "3. API Gateway at http://localhost:3000"
echo "4. Test login with patient1@example.com / password"
