/**
 * Prescription Service
 * Handles prescription lifecycle: creation, validation, dispensing, refills
 * Integrates with medication database and pharmacy operations
 */

const logger = require("pino")();
const { v4: uuidv4 } = require("uuid");

let db = null;
let redis = null;
let kafkaProducer = null;

/**
 * Initialize prescription service
 */
const initialize = (database, redisClient, producer) => {
  db = database;
  redis = redisClient;
  kafkaProducer = producer;
};

/**
 * Get all prescriptions for patient
 */
const getPatientPrescriptions = async (
  hospitalId,
  patientId,
  limit = 50,
  offset = 0,
) => {
  const query = `
    SELECT p.*, 
           m.name as medication_name, m.active_ingredient, m.strength,
           u.first_name as prescriber_name, u.last_name as prescriber_last_name,
           COUNT(md.id) as times_dispensed
    FROM prescriptions p
    LEFT JOIN medications m ON p.medication_id = m.id
    LEFT JOIN users u ON p.prescriber_id = u.id
    LEFT JOIN medication_dispensing md ON p.id = md.prescription_id
    WHERE p.patient_id = $1 AND p.hospital_id = $2
    GROUP BY p.id, m.id, u.id
    ORDER BY p.created_at DESC
    LIMIT $3 OFFSET $4;
  `;

  try {
    const result = await db.query(query, [
      patientId,
      hospitalId,
      limit,
      offset,
    ]);

    const prescriptions = result.rows.map((p) => {
      if (p.interaction_check_result) {
        p.interaction_check_result =
          typeof p.interaction_check_result === "string"
            ? JSON.parse(p.interaction_check_result)
            : p.interaction_check_result;
      }
      if (p.allergy_check_result) {
        p.allergy_check_result =
          typeof p.allergy_check_result === "string"
            ? JSON.parse(p.allergy_check_result)
            : p.allergy_check_result;
      }
      return p;
    });

    logger.info(
      { patientId, hospitalId, count: prescriptions.length },
      "Patient prescriptions retrieved",
    );
    return prescriptions;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get patient prescriptions");
    throw err;
  }
};

/**
 * Get prescription by ID
 */
const getPrescriptionById = async (hospitalId, prescriptionId) => {
  // Check cache first
  const cacheKey = `prescription:${prescriptionId}`;
  if (redis) {
    const cached = await redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  const query = `
    SELECT p.*,
           m.name as medication_name, m.active_ingredient, m.strength, 
           m.therapeutic_class, m.contraindications, m.side_effects,
           m.drug_interactions, m.manufacturer,
           pat.first_name as patient_name, pat.last_name, pat.date_of_birth,
           u.first_name as prescriber_name, u.last_name as prescriber_last_name,
           v.first_name as validator_name, v.last_name as validator_last_name
    FROM prescriptions p
    LEFT JOIN medications m ON p.medication_id = m.id
    LEFT JOIN patients pat ON p.patient_id = pat.id
    LEFT JOIN users u ON p.prescriber_id = u.id
    LEFT JOIN users v ON p.validator_id = v.id
    WHERE p.id = $1 AND p.hospital_id = $2;
  `;

  try {
    const result = await db.query(query, [prescriptionId, hospitalId]);
    if (result.rows.length === 0) {
      return null;
    }

    const prescription = result.rows[0];

    // Parse JSON fields
    if (prescription.interaction_check_result) {
      prescription.interaction_check_result =
        typeof prescription.interaction_check_result === "string"
          ? JSON.parse(prescription.interaction_check_result)
          : prescription.interaction_check_result;
    }
    if (prescription.allergy_check_result) {
      prescription.allergy_check_result =
        typeof prescription.allergy_check_result === "string"
          ? JSON.parse(prescription.allergy_check_result)
          : prescription.allergy_check_result;
    }
    if (prescription.contraindications) {
      prescription.contraindications =
        typeof prescription.contraindications === "string"
          ? JSON.parse(prescription.contraindications)
          : prescription.contraindications;
    }
    if (prescription.side_effects) {
      prescription.side_effects =
        typeof prescription.side_effects === "string"
          ? JSON.parse(prescription.side_effects)
          : prescription.side_effects;
    }
    if (prescription.drug_interactions) {
      prescription.drug_interactions =
        typeof prescription.drug_interactions === "string"
          ? JSON.parse(prescription.drug_interactions)
          : prescription.drug_interactions;
    }

    // Cache it
    if (redis) {
      await redis.setex(cacheKey, 1800, JSON.stringify(prescription)); // 30 min
    }

    return prescription;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get prescription");
    throw err;
  }
};

/**
 * Validate prescription (check allergies, interactions)
 */
const validatePrescription = async (
  hospitalId,
  prescriptionId,
  patientId,
  medicationId,
) => {
  try {
    // Get patient allergies
    const allergiesResult = await db.query(
      `SELECT * FROM patient_allergies WHERE patient_id = $1;`,
      [patientId],
    );
    const patientAllergies = allergiesResult.rows;

    // Get medication contraindications
    const medResult = await db.query(
      `SELECT contraindications, side_effects, drug_interactions FROM medications WHERE id = $1;`,
      [medicationId],
    );
    const medication = medResult.rows[0];

    let allergyCheckResult = {
      hasAllergies: false,
      conflicts: [],
    };

    let interactionCheckResult = {
      hasInteractions: false,
      conflicts: [],
    };

    // Check allergies
    if (patientAllergies.length > 0 && medication.contraindications) {
      const contraindications = Array.isArray(medication.contraindications)
        ? medication.contraindications
        : JSON.parse(medication.contraindications);

      patientAllergies.forEach((allergy) => {
        if (contraindications.includes(allergy.allergen)) {
          allergyCheckResult.hasAllergies = true;
          allergyCheckResult.conflicts.push({
            allergen: allergy.allergen,
            severity: allergy.severity,
            medication: medication.name,
          });
        }
      });
    }

    // Check drug interactions with current medications
    const currentMedsResult = await db.query(
      `SELECT p.medication_id, m.name FROM prescriptions p
       LEFT JOIN medications m ON p.medication_id = m.id
       WHERE p.patient_id = $1 AND p.status IN ('active', 'pending')
       AND p.id != $2;`,
      [patientId, prescriptionId],
    );

    if (currentMedsResult.rows.length > 0 && medication.drug_interactions) {
      const interactions = Array.isArray(medication.drug_interactions)
        ? medication.drug_interactions
        : JSON.parse(medication.drug_interactions);

      currentMedsResult.rows.forEach((currentMed) => {
        if (
          interactions.find((i) => i.medicationId === currentMed.medication_id)
        ) {
          interactionCheckResult.hasInteractions = true;
          const interactionDetails = interactions.find(
            (i) => i.medicationId === currentMed.medication_id,
          );
          interactionCheckResult.conflicts.push({
            medicationName: currentMed.name,
            severity: interactionDetails.severity,
            recommendation: interactionDetails.recommendation,
          });
        }
      });
    }

    return {
      allergyCheckResult,
      interactionCheckResult,
      isValid:
        !allergyCheckResult.hasAllergies &&
        !interactionCheckResult.hasInteractions,
    };
  } catch (err) {
    logger.error({ error: err.message }, "Failed to validate prescription");
    throw err;
  }
};

/**
 * Issue prescription (move to issued status)
 */
const issuePrescription = async (hospitalId, prescriptionId, validatorId) => {
  try {
    // Get prescription
    const prescResult = await db.query(
      `SELECT * FROM prescriptions WHERE id = $1 AND hospital_id = $2;`,
      [prescriptionId, hospitalId],
    );

    if (prescResult.rows.length === 0) {
      throw new Error("Prescription not found");
    }

    const prescription = prescResult.rows[0];

    // Validate
    const validation = await validatePrescription(
      hospitalId,
      prescriptionId,
      prescription.patient_id,
      prescription.medication_id,
    );

    // Update prescription
    const updateQuery = `
      UPDATE prescriptions
      SET status = 'issued',
          validator_id = $1,
          validation_date = NOW(),
          interaction_check_result = $2,
          allergy_check_result = $3,
          updated_at = NOW()
      WHERE id = $4 AND hospital_id = $5
      RETURNING *;
    `;

    const result = await db.query(updateQuery, [
      validatorId,
      JSON.stringify(validation.interactionCheckResult),
      JSON.stringify(validation.allergyCheckResult),
      prescriptionId,
      hospitalId,
    ]);

    const issuedPrescription = result.rows[0];

    logger.info({ prescriptionId, hospitalId }, "Prescription issued");

    // Publish event
    if (kafkaProducer) {
      await kafkaProducer.send({
        topic: "prescriptions",
        messages: [
          {
            key: hospitalId,
            value: JSON.stringify({
              event: "prescription_issued",
              prescriptionId,
              patientId: prescription.patient_id,
              medicationName: prescription.medication_id,
              issuedBy: validatorId,
              timestamp: new Date().toISOString(),
            }),
          },
        ],
      });
    }

    // Clear cache
    await clearPrescriptionCache(prescriptionId);

    return issuedPrescription;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to issue prescription");
    throw err;
  }
};

/**
 * Get active prescriptions for patient
 */
const getActivePrescriptions = async (hospitalId, patientId) => {
  const query = `
    SELECT p.*, m.name as medication_name
    FROM prescriptions p
    LEFT JOIN medications m ON p.medication_id = m.id
    WHERE p.patient_id = $1 
      AND p.hospital_id = $2
      AND p.status IN ('active', 'issued')
      AND (p.expires_at IS NULL OR p.expires_at > NOW());
  `;

  try {
    const result = await db.query(query, [patientId, hospitalId]);
    logger.info(
      { patientId, count: result.rows.length },
      "Active prescriptions retrieved",
    );
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get active prescriptions");
    throw err;
  }
};

/**
 * Get prescription queue for pharmacy
 */
const getPrescriptionQueue = async (
  hospitalId,
  status = "issued",
  limit = 50,
  offset = 0,
) => {
  const query = `
    SELECT p.*, 
           m.name as medication_name, m.strength, m.dosage_form,
           pat.first_name as patient_name, pat.last_name,
           u.first_name as prescriber_name
    FROM prescriptions p
    LEFT JOIN medications m ON p.medication_id = m.id
    LEFT JOIN patients pat ON p.patient_id = pat.id
    LEFT JOIN users u ON p.prescriber_id = u.id
    WHERE p.hospital_id = $1 AND p.status = $2
    ORDER BY p.created_at ASC
    LIMIT $3 OFFSET $4;
  `;

  try {
    const result = await db.query(query, [hospitalId, status, limit, offset]);
    logger.info(
      { hospitalId, status, count: result.rows.length },
      "Prescription queue retrieved",
    );
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get prescription queue");
    throw err;
  }
};

/**
 * Get medication by ID
 */
const getMedicationById = async (medicationId) => {
  const cacheKey = `medication:${medicationId}`;

  if (redis) {
    const cached = await redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  const query = `
    SELECT * FROM medications WHERE id = $1;
  `;

  try {
    const result = await db.query(query, [medicationId]);
    if (result.rows.length === 0) {
      return null;
    }

    const medication = result.rows[0];

    if (redis) {
      await redis.setex(cacheKey, 3600, JSON.stringify(medication)); // 1 hour
    }

    return medication;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get medication");
    throw err;
  }
};

/**
 * Search medications
 */
const searchMedications = async (query, limit = 20) => {
  const searchQuery = `
    SELECT id, code, name, active_ingredient, strength, therapeutic_class, is_active
    FROM medications
    WHERE (name ILIKE $1 OR code ILIKE $1 OR active_ingredient ILIKE $1)
      AND is_active = true
    LIMIT $2;
  `;

  try {
    const searchTerm = `%${query}%`;
    const result = await db.query(searchQuery, [searchTerm, limit]);
    logger.info({ query, count: result.rows.length }, "Medications searched");
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to search medications");
    throw err;
  }
};

/**
 * Check refills available
 */
const getRefillsAvailable = async (prescriptionId) => {
  const query = `
    SELECT 
      p.refills_allowed,
      COUNT(md.id) as times_dispensed,
      (p.refills_allowed - COUNT(md.id)) as refills_remaining
    FROM prescriptions p
    LEFT JOIN medication_dispensing md ON p.id = md.prescription_id
    WHERE p.id = $1
    GROUP BY p.id, p.refills_allowed;
  `;

  try {
    const result = await db.query(query, [prescriptionId]);
    if (result.rows.length === 0) {
      return null;
    }

    logger.info(
      { prescriptionId, refills: result.rows[0].refills_remaining },
      "Refills checked",
    );
    return result.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to check refills");
    throw err;
  }
};

/**
 * Get prescription statistics
 */
const getPrescriptionStats = async (
  hospitalId,
  dateFrom = null,
  dateTo = null,
) => {
  let whereClause = "p.hospital_id = $1";
  const params = [hospitalId];
  let paramCounter = 2;

  if (dateFrom) {
    whereClause += ` AND p.created_at >= $${paramCounter}`;
    params.push(dateFrom);
    paramCounter++;
  }

  if (dateTo) {
    whereClause += ` AND p.created_at <= $${paramCounter}`;
    params.push(dateTo);
    paramCounter++;
  }

  const query = `
    SELECT 
      COUNT(*) as total_prescriptions,
      COUNT(CASE WHEN p.status = 'issued' THEN 1 END) as issued,
      COUNT(CASE WHEN p.status = 'active' THEN 1 END) as active,
      COUNT(CASE WHEN p.status = 'completed' THEN 1 END) as completed,
      COUNT(CASE WHEN p.status = 'cancelled' THEN 1 END) as cancelled,
      COUNT(DISTINCT p.patient_id) as unique_patients,
      COUNT(DISTINCT p.prescriber_id) as unique_prescribers,
      AVG(p.quantity) as avg_quantity
    FROM prescriptions p
    WHERE ${whereClause};
  `;

  try {
    const result = await db.query(query, params);
    logger.info({ hospitalId }, "Prescription statistics retrieved");
    return result.rows[0];
  } catch (err) {
    logger.error(
      { error: err.message },
      "Failed to get prescription statistics",
    );
    throw err;
  }
};

/**
 * Clear prescription cache
 */
const clearPrescriptionCache = async (prescriptionId) => {
  if (redis) {
    try {
      await redis.del(`prescription:${prescriptionId}`);
    } catch (err) {
      logger.error({ error: err.message }, "Failed to clear cache");
    }
  }
};

module.exports = {
  initialize,
  getPatientPrescriptions,
  getPrescriptionById,
  validatePrescription,
  issuePrescription,
  getActivePrescriptions,
  getPrescriptionQueue,
  getMedicationById,
  searchMedications,
  getRefillsAvailable,
  getPrescriptionStats,
};
