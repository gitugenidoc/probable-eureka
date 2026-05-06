/**
 * Medical Records Service
 * Handles DPI (Dossier Patient Informatisé) / DMP (Dossier Médical Partagé)
 * Electronic medical records with FHIR compliance
 */

const logger = require("pino")();

let db = null;
let redis = null;

/**
 * Initialize medical records service
 */
const initialize = (database, redisClient) => {
  db = database;
  redis = redisClient;
};

/**
 * Create medical record entry
 */
const createMedicalRecord = async (recordData, hospitalId, userId) => {
  const query = `
    INSERT INTO medical_records (
      patient_id, hospital_id, record_type, title, content, 
      created_by, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
    RETURNING *;
  `;

  const values = [
    recordData.patientId,
    hospitalId,
    recordData.recordType, // "consultation", "prescription", "test_result", "imaging", "discharge"
    recordData.title,
    recordData.content, // JSON content
    userId,
  ];

  try {
    const result = await db.query(query, values);
    const record = result.rows[0];

    logger.info(
      {
        recordId: record.id,
        patientId: recordData.patientId,
        recordType: recordData.recordType,
      },
      "Medical record created",
    );

    // Invalidate cache
    await redis.del(`dpi:${recordData.patientId}`);

    return record;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to create medical record");
    throw err;
  }
};

/**
 * Get patient DPI (all medical records)
 */
const getPatientDPI = async (patientId, hospitalId) => {
  // Check cache
  const cacheKey = `dpi:${patientId}`;
  if (redis) {
    const cached = await redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  const query = `
    SELECT mr.*, 
           u.display_name as created_by_name,
           COUNT(*) OVER () as total_records
    FROM medical_records mr
    LEFT JOIN users u ON mr.created_by = u.id
    WHERE mr.patient_id = $1 AND mr.hospital_id = $2 AND mr.deleted_at IS NULL
    ORDER BY mr.created_at DESC
    LIMIT 100;
  `;

  try {
    const result = await db.query(query, [patientId, hospitalId]);

    const dpi = {
      patientId,
      totalRecords:
        result.rows.length > 0 ? parseInt(result.rows[0].total_records, 10) : 0,
      records: result.rows.map((r) => ({
        id: r.id,
        type: r.record_type,
        title: r.title,
        content: JSON.parse(r.content),
        createdBy: r.created_by_name,
        createdAt: r.created_at,
      })),
    };

    // Cache for 30 minutes
    if (redis) {
      await redis.setex(cacheKey, 1800, JSON.stringify(dpi));
    }

    return dpi;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get patient DPI");
    throw err;
  }
};

/**
 * Get medical record by ID
 */
const getMedicalRecordById = async (recordId, hospitalId) => {
  const query = `
    SELECT mr.*, 
           u.display_name as created_by_name,
           u2.display_name as updated_by_name
    FROM medical_records mr
    LEFT JOIN users u ON mr.created_by = u.id
    LEFT JOIN users u2 ON mr.updated_by = u2.id
    WHERE mr.id = $1 AND mr.hospital_id = $2 AND mr.deleted_at IS NULL;
  `;

  try {
    const result = await db.query(query, [recordId, hospitalId]);
    if (result.rows.length === 0) {
      return null;
    }

    const record = result.rows[0];
    return {
      ...record,
      content: JSON.parse(record.content),
    };
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get medical record");
    throw err;
  }
};

/**
 * Update medical record
 */
const updateMedicalRecord = async (
  recordId,
  recordData,
  hospitalId,
  userId,
) => {
  const query = `
    UPDATE medical_records
    SET title = $1, content = $2, updated_by = $3, updated_at = NOW()
    WHERE id = $4 AND hospital_id = $5 AND deleted_at IS NULL
    RETURNING *;
  `;

  const values = [
    recordData.title,
    recordData.content, // JSON
    userId,
    recordId,
    hospitalId,
  ];

  try {
    const result = await db.query(query, values);
    if (result.rows.length === 0) {
      return null;
    }

    logger.info({ recordId }, "Medical record updated");

    // Find patient and invalidate cache
    const record = result.rows[0];
    await redis.del(`dpi:${record.patient_id}`);

    return record;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to update medical record");
    throw err;
  }
};

/**
 * Add allergy to patient
 */
const addAllergy = async (patientId, allergyData, userId) => {
  const query = `
    INSERT INTO patient_allergies (
      patient_id, substance, severity, reaction, notes, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING *;
  `;

  const values = [
    patientId,
    allergyData.substance,
    allergyData.severity, // "mild", "moderate", "severe"
    allergyData.reaction,
    allergyData.notes,
    userId,
  ];

  try {
    const result = await db.query(query, values);
    logger.info(
      { patientId, substance: allergyData.substance },
      "Allergy added",
    );

    return result.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to add allergy");
    throw err;
  }
};

/**
 * Add condition to patient
 */
const addCondition = async (patientId, conditionData, userId) => {
  const query = `
    INSERT INTO patient_conditions (
      patient_id, cim_10_code, condition_name, status, notes, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING *;
  `;

  const values = [
    patientId,
    conditionData.cim10Code,
    conditionData.conditionName,
    conditionData.status, // "active", "resolved", "chronic"
    conditionData.notes,
    userId,
  ];

  try {
    const result = await db.query(query, values);
    logger.info(
      { patientId, code: conditionData.cim10Code },
      "Condition added",
    );

    return result.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to add condition");
    throw err;
  }
};

/**
 * Record vital signs
 */
const recordVitalSigns = async (patientId, vitalsData, userId) => {
  const query = `
    INSERT INTO vital_signs (
      patient_id, blood_pressure_sys, blood_pressure_dia, heart_rate, 
      temperature, respiratory_rate, oxygen_saturation, weight, height, 
      recorded_by, recorded_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
    RETURNING *;
  `;

  const values = [
    patientId,
    vitalsData.bpSystolic,
    vitalsData.bpDiastolic,
    vitalsData.heartRate,
    vitalsData.temperature,
    vitalsData.respiratoryRate,
    vitalsData.o2Saturation,
    vitalsData.weight,
    vitalsData.height,
    userId,
  ];

  try {
    const result = await db.query(query, values);
    logger.info({ patientId }, "Vital signs recorded");

    return result.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to record vital signs");
    throw err;
  }
};

/**
 * Get patient allergies
 */
const getPatientAllergies = async (patientId) => {
  const query = `
    SELECT * FROM patient_allergies
    WHERE patient_id = $1 AND deleted_at IS NULL
    ORDER BY created_at DESC;
  `;

  try {
    const result = await db.query(query, [patientId]);
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get allergies");
    throw err;
  }
};

/**
 * Get patient conditions
 */
const getPatientConditions = async (patientId) => {
  const query = `
    SELECT * FROM patient_conditions
    WHERE patient_id = $1 AND deleted_at IS NULL
    ORDER BY created_at DESC;
  `;

  try {
    const result = await db.query(query, [patientId]);
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get conditions");
    throw err;
  }
};

/**
 * Get recent vital signs
 */
const getRecentVitalSigns = async (patientId, limit = 10) => {
  const query = `
    SELECT * FROM vital_signs
    WHERE patient_id = $1
    ORDER BY recorded_at DESC
    LIMIT $2;
  `;

  try {
    const result = await db.query(query, [patientId, limit]);
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get vital signs");
    throw err;
  }
};

/**
 * Sync DPI across hospitals (multi-hospital DMP)
 */
const syncPatientRecords = async (
  patientId,
  sourceHospitalId,
  targetHospitalIds,
) => {
  // Get all records from source
  const query = `
    SELECT * FROM medical_records
    WHERE patient_id = $1 AND hospital_id = $2 AND deleted_at IS NULL;
  `;

  try {
    const result = await db.query(query, [patientId, sourceHospitalId]);
    const records = result.rows;

    // Copy to target hospitals
    const insertQuery = `
      INSERT INTO medical_records (
        patient_id, hospital_id, record_type, title, content, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT DO NOTHING;
    `;

    for (const targetHospitalId of targetHospitalIds) {
      for (const record of records) {
        await db.query(insertQuery, [
          patientId,
          targetHospitalId,
          record.record_type,
          record.title,
          record.content,
          record.created_by,
        ]);
      }
    }

    logger.info(
      {
        patientId,
        sourceHospitalId,
        targetHospitals: targetHospitalIds.length,
      },
      "Patient records synced",
    );

    return {
      patientId,
      recordsSync: records.length,
      targetHospitals: targetHospitalIds.length,
    };
  } catch (err) {
    logger.error({ error: err.message }, "Failed to sync records");
    throw err;
  }
};

module.exports = {
  initialize,
  createMedicalRecord,
  getPatientDPI,
  getMedicalRecordById,
  updateMedicalRecord,
  addAllergy,
  addCondition,
  recordVitalSigns,
  getPatientAllergies,
  getPatientConditions,
  getRecentVitalSigns,
  syncPatientRecords,
};
