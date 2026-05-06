/**
 * Patient Service
 * Handles patient CRUD operations and business logic
 * Integrates with PostgreSQL and Redis
 */

const logger = require("pino")();

let db = null;
let redis = null;

/**
 * Initialize patient service
 */
const initialize = (database, redisClient) => {
  db = database;
  redis = redisClient;
};

/**
 * Create new patient
 */
const createPatient = async (patientData, hospitalId, userId) => {
  const query = `
    INSERT INTO patients (
      hospital_id, first_name, last_name, email, phone, date_of_birth, 
      gender, nss, healthcare_id, address, city, postal_code, country,
      blood_type, created_by, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW(), NOW())
    RETURNING *;
  `;

  const values = [
    hospitalId,
    patientData.firstName,
    patientData.lastName,
    patientData.email,
    patientData.phone,
    patientData.dateOfBirth,
    patientData.gender,
    patientData.nss, // Numéro de Sécurité Sociale
    patientData.healthcareId,
    patientData.address,
    patientData.city,
    patientData.postalCode,
    patientData.country,
    patientData.bloodType,
    userId,
  ];

  try {
    const result = await db.query(query, values);
    const patient = result.rows[0];

    logger.info({ patientId: patient.id, hospitalId }, "Patient created");

    // Clear cache
    await clearPatientCache(hospitalId);

    return patient;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to create patient");
    throw err;
  }
};

/**
 * Get patient by ID
 */
const getPatientById = async (patientId, hospitalId) => {
  // Check cache first
  const cacheKey = `patient:${patientId}`;
  if (redis) {
    const cached = await redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  const query = `
    SELECT p.*, 
           COUNT(DISTINCT c.id) as consultation_count,
           COUNT(DISTINCT pr.id) as prescription_count,
           COUNT(DISTINCT a.id) as appointment_count
    FROM patients p
    LEFT JOIN encounters c ON p.id = c.patient_id
    LEFT JOIN prescriptions pr ON p.id = pr.patient_id
    LEFT JOIN appointments a ON p.id = a.patient_id
    WHERE p.id = $1 AND p.hospital_id = $2
    GROUP BY p.id;
  `;

  try {
    const result = await db.query(query, [patientId, hospitalId]);
    if (result.rows.length === 0) {
      return null;
    }

    const patient = result.rows[0];

    // Cache for 1 hour
    if (redis) {
      await redis.setex(cacheKey, 3600, JSON.stringify(patient));
    }

    return patient;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get patient");
    throw err;
  }
};

/**
 * Get all patients for hospital
 */
const getPatientsByHospital = async (hospitalId, limit = 50, offset = 0) => {
  const query = `
    SELECT p.*, 
           COUNT(DISTINCT c.id) as consultation_count,
           COUNT(DISTINCT pr.id) as prescription_count
    FROM patients p
    LEFT JOIN encounters c ON p.id = c.patient_id
    LEFT JOIN prescriptions pr ON p.id = pr.patient_id
    WHERE p.hospital_id = $1 AND p.deleted_at IS NULL
    GROUP BY p.id
    ORDER BY p.updated_at DESC
    LIMIT $2 OFFSET $3;
  `;

  try {
    const result = await db.query(query, [hospitalId, limit, offset]);
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get patients");
    throw err;
  }
};

/**
 * Search patients by name, email, phone, NSS
 */
const searchPatients = async (hospitalId, query, limit = 20) => {
  const searchQuery = `%${query}%`;

  const sql = `
    SELECT id, first_name, last_name, email, phone, nss, healthcare_id, created_at
    FROM patients
    WHERE hospital_id = $1 AND (
      first_name ILIKE $2 OR
      last_name ILIKE $2 OR
      email ILIKE $2 OR
      phone ILIKE $2 OR
      nss ILIKE $2 OR
      healthcare_id ILIKE $2
    )
    AND deleted_at IS NULL
    LIMIT $3;
  `;

  try {
    const result = await db.query(sql, [hospitalId, searchQuery, limit]);
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message, query }, "Failed to search patients");
    throw err;
  }
};

/**
 * Update patient
 */
const updatePatient = async (patientId, patientData, hospitalId) => {
  const fields = [];
  const values = [];
  let paramCount = 1;

  // Build dynamic UPDATE query
  if (patientData.firstName) {
    fields.push(`first_name = $${paramCount++}`);
    values.push(patientData.firstName);
  }
  if (patientData.lastName) {
    fields.push(`last_name = $${paramCount++}`);
    values.push(patientData.lastName);
  }
  if (patientData.email) {
    fields.push(`email = $${paramCount++}`);
    values.push(patientData.email);
  }
  if (patientData.phone) {
    fields.push(`phone = $${paramCount++}`);
    values.push(patientData.phone);
  }
  if (patientData.address) {
    fields.push(`address = $${paramCount++}`);
    values.push(patientData.address);
  }
  if (patientData.bloodType) {
    fields.push(`blood_type = $${paramCount++}`);
    values.push(patientData.bloodType);
  }

  fields.push(`updated_at = NOW()`);

  const query = `
    UPDATE patients
    SET ${fields.join(", ")}
    WHERE id = $${paramCount} AND hospital_id = $${paramCount + 1}
    RETURNING *;
  `;

  values.push(patientId);
  values.push(hospitalId);

  try {
    const result = await db.query(query, values);
    if (result.rows.length === 0) {
      return null;
    }

    logger.info({ patientId }, "Patient updated");

    // Invalidate cache
    await redis.del(`patient:${patientId}`);
    await clearPatientCache(hospitalId);

    return result.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to update patient");
    throw err;
  }
};

/**
 * Delete patient (soft delete)
 */
const deletePatient = async (patientId, hospitalId) => {
  const query = `
    UPDATE patients
    SET deleted_at = NOW(), updated_at = NOW()
    WHERE id = $1 AND hospital_id = $2
    RETURNING id;
  `;

  try {
    const result = await db.query(query, [patientId, hospitalId]);
    if (result.rows.length === 0) {
      return false;
    }

    logger.info({ patientId }, "Patient soft deleted");

    // Invalidate cache
    await redis.del(`patient:${patientId}`);
    await clearPatientCache(hospitalId);

    return true;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to delete patient");
    throw err;
  }
};

/**
 * Get patient with all related data
 */
const getPatientWithRecords = async (patientId, hospitalId) => {
  const query = `
    SELECT p.* FROM patients p
    WHERE p.id = $1 AND p.hospital_id = $2 AND p.deleted_at IS NULL;
  `;

  try {
    const result = await db.query(query, [patientId, hospitalId]);
    if (result.rows.length === 0) {
      return null;
    }

    const patient = result.rows[0];

    // Get allergies
    const allergiesQuery = `SELECT * FROM patient_allergies WHERE patient_id = $1;`;
    const allergies = await db.query(allergiesQuery, [patientId]);

    // Get conditions
    const conditionsQuery = `SELECT * FROM patient_conditions WHERE patient_id = $1;`;
    const conditions = await db.query(conditionsQuery, [patientId]);

    // Get vital signs (latest)
    const vitalsQuery = `
      SELECT * FROM vital_signs 
      WHERE patient_id = $1 
      ORDER BY recorded_at DESC 
      LIMIT 10;
    `;
    const vitals = await db.query(vitalsQuery, [patientId]);

    return {
      ...patient,
      allergies: allergies.rows,
      conditions: conditions.rows,
      recentVitals: vitals.rows,
    };
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get patient with records");
    throw err;
  }
};

/**
 * Get patient count by hospital
 */
const getPatientCount = async (hospitalId) => {
  const query = `
    SELECT COUNT(*) as count FROM patients
    WHERE hospital_id = $1 AND deleted_at IS NULL;
  `;

  try {
    const result = await db.query(query, [hospitalId]);
    return parseInt(result.rows[0].count, 10);
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get patient count");
    throw err;
  }
};

/**
 * Clear patient cache
 */
const clearPatientCache = async (hospitalId) => {
  if (!redis) return;

  const pattern = `patient:${hospitalId}:*`;
  const keys = await redis.keys(pattern);
  if (keys.length > 0) {
    await redis.del(...keys);
  }
};

module.exports = {
  initialize,
  createPatient,
  getPatientById,
  getPatientsByHospital,
  searchPatients,
  updatePatient,
  deletePatient,
  getPatientWithRecords,
  getPatientCount,
};
