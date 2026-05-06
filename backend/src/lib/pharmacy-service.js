/**
 * Pharmacy Service
 * Handles medication dispensing, inventory, and pharmacy operations
 */

const logger = require("pino")();
const { v4: uuidv4 } = require("uuid");

let db = null;
let redis = null;
let kafkaProducer = null;

/**
 * Initialize pharmacy service
 */
const initialize = (database, redisClient, producer) => {
  db = database;
  redis = redisClient;
  kafkaProducer = producer;
};

/**
 * Dispense medication
 */
const dispenseMedication = async (
  hospitalId,
  prescriptionId,
  pharmacistId,
  dispensingData,
) => {
  const dispensingId = uuidv4();

  try {
    // Get prescription
    const prescResult = await db.query(
      `SELECT p.*, m.is_controlled FROM prescriptions p
       LEFT JOIN medications m ON p.medication_id = m.id
       WHERE p.id = $1 AND p.hospital_id = $2;`,
      [prescriptionId, hospitalId],
    );

    if (prescResult.rows.length === 0) {
      throw new Error("Prescription not found");
    }

    const prescription = prescResult.rows[0];

    // Check prescription status
    if (!["issued", "active"].includes(prescription.status)) {
      throw new Error(
        `Cannot dispense prescription with status: ${prescription.status}`,
      );
    }

    // Check refills
    if (prescription.refills_allowed > 0) {
      const refillsResult = await db.query(
        `SELECT COUNT(*) as times_dispensed FROM medication_dispensing 
         WHERE prescription_id = $1;`,
        [prescriptionId],
      );

      const timesFilled = parseInt(refillsResult.rows[0].times_dispensed);
      if (timesFilled >= prescription.refills_allowed) {
        throw new Error("No refills remaining");
      }
    }

    // Create dispensing record
    const query = `
      INSERT INTO medication_dispensing (
        id, prescription_id, pharmacist_id, hospital_id,
        batch_number, expiry_date, quantity_dispensed,
        unit_price, total_price, status, dispensed_at, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'dispensed', NOW(), $10)
      RETURNING *;
    `;

    const values = [
      dispensingId,
      prescriptionId,
      pharmacistId,
      hospitalId,
      dispensingData.batchNumber,
      dispensingData.expiryDate,
      dispensingData.quantityDispensed,
      dispensingData.unitPrice,
      dispensingData.totalPrice,
      dispensingData.notes || null,
    ];

    const result = await db.query(query, values);
    const dispensing = result.rows[0];

    logger.info(
      { dispensingId, prescriptionId, hospitalId },
      "Medication dispensed",
    );

    // Update prescription status
    await db.query(
      `UPDATE prescriptions SET status = 'active' WHERE id = $1;`,
      [prescriptionId],
    );

    // Publish event
    if (kafkaProducer) {
      await kafkaProducer.send({
        topic: "pharmacy",
        messages: [
          {
            key: hospitalId,
            value: JSON.stringify({
              event: "medication_dispensed",
              dispensingId,
              prescriptionId,
              pharmacistId,
              quantityDispensed: dispensingData.quantityDispensed,
              timestamp: new Date().toISOString(),
            }),
          },
        ],
      });
    }

    return dispensing;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to dispense medication");
    throw err;
  }
};

/**
 * Get dispensing history for prescription
 */
const getDispensingHistory = async (hospitalId, prescriptionId) => {
  const query = `
    SELECT md.*, u.first_name as pharmacist_name, u.last_name
    FROM medication_dispensing md
    LEFT JOIN users u ON md.pharmacist_id = u.id
    WHERE md.prescription_id = $1 AND md.hospital_id = $2
    ORDER BY md.dispensed_at DESC;
  `;

  try {
    const result = await db.query(query, [prescriptionId, hospitalId]);
    logger.info(
      { prescriptionId, count: result.rows.length },
      "Dispensing history retrieved",
    );
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get dispensing history");
    throw err;
  }
};

/**
 * Get pharmacy queue (pending dispensing)
 */
const getPharmacyQueue = async (hospitalId, limit = 50, offset = 0) => {
  const query = `
    SELECT p.*, 
           m.name as medication_name, m.strength, m.dosage_form,
           pat.first_name as patient_name, pat.last_name,
           COUNT(md.id) as times_dispensed,
           p.refills_allowed - COUNT(md.id) as refills_remaining
    FROM prescriptions p
    LEFT JOIN medications m ON p.medication_id = m.id
    LEFT JOIN patients pat ON p.patient_id = pat.id
    LEFT JOIN medication_dispensing md ON p.id = md.prescription_id
    WHERE p.hospital_id = $1 AND p.status IN ('issued', 'active')
    GROUP BY p.id, m.id, pat.id
    ORDER BY p.created_at ASC
    LIMIT $2 OFFSET $3;
  `;

  try {
    const result = await db.query(query, [hospitalId, limit, offset]);
    logger.info(
      { hospitalId, count: result.rows.length },
      "Pharmacy queue retrieved",
    );
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get pharmacy queue");
    throw err;
  }
};

/**
 * Get medication inventory
 */
const getMedicationInventory = async (hospitalId, medicationId = null) => {
  let query = `
    SELECT m.*, 
           COUNT(md.id) as units_dispensed,
           SUM(CASE WHEN md.status = 'dispensed' THEN md.quantity_dispensed ELSE 0 END) as total_dispensed
    FROM medications m
    LEFT JOIN medication_dispensing md ON m.id = (SELECT medication_id FROM prescriptions WHERE id = md.prescription_id)
  `;

  const params = [];

  if (medicationId) {
    query += ` WHERE m.id = $1 AND m.is_active = true`;
    params.push(medicationId);
  } else {
    query += ` WHERE m.is_active = true`;
  }

  query += ` GROUP BY m.id ORDER BY m.name;`;

  try {
    const result = await db.query(query, params);
    logger.info(
      { medicationId, count: result.rows.length },
      "Medication inventory retrieved",
    );
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get medication inventory");
    throw err;
  }
};

/**
 * Get pharmacy statistics
 */
const getPharmacyStats = async (hospitalId, dateFrom = null, dateTo = null) => {
  let whereClause = "md.hospital_id = $1";
  const params = [hospitalId];
  let paramCounter = 2;

  if (dateFrom) {
    whereClause += ` AND md.dispensed_at >= $${paramCounter}`;
    params.push(dateFrom);
    paramCounter++;
  }

  if (dateTo) {
    whereClause += ` AND md.dispensed_at <= $${paramCounter}`;
    params.push(dateTo);
    paramCounter++;
  }

  const query = `
    SELECT 
      COUNT(*) as total_dispensed,
      SUM(md.quantity_dispensed) as total_units_dispensed,
      SUM(md.total_price) as total_revenue,
      AVG(md.unit_price) as avg_unit_price,
      COUNT(DISTINCT md.pharmacist_id) as unique_pharmacists,
      COUNT(DISTINCT md.prescription_id) as unique_prescriptions
    FROM medication_dispensing md
    WHERE ${whereClause};
  `;

  try {
    const result = await db.query(query, params);
    logger.info({ hospitalId }, "Pharmacy statistics retrieved");
    return result.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get pharmacy statistics");
    throw err;
  }
};

/**
 * Check medication expiry
 */
const getExpiredMedications = async (hospitalId) => {
  const query = `
    SELECT md.*, m.name as medication_name
    FROM medication_dispensing md
    LEFT JOIN prescriptions p ON md.prescription_id = p.id
    LEFT JOIN medications m ON p.medication_id = m.id
    WHERE md.hospital_id = $1 
      AND md.expiry_date < CURRENT_DATE
      AND md.status != 'expired';
  `;

  try {
    const result = await db.query(query, [hospitalId]);
    logger.info(
      { hospitalId, count: result.rows.length },
      "Expired medications retrieved",
    );
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get expired medications");
    throw err;
  }
};

/**
 * Mark medication as expired
 */
const markMedicationExpired = async (hospitalId, dispensingId) => {
  const query = `
    UPDATE medication_dispensing
    SET status = 'expired'
    WHERE id = $1 AND hospital_id = $2
    RETURNING *;
  `;

  try {
    const result = await db.query(query, [dispensingId, hospitalId]);
    logger.info({ dispensingId, hospitalId }, "Medication marked as expired");
    return result.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to mark medication expired");
    throw err;
  }
};

module.exports = {
  initialize,
  dispenseMedication,
  getDispensingHistory,
  getPharmacyQueue,
  getMedicationInventory,
  getPharmacyStats,
  getExpiredMedications,
  markMedicationExpired,
};
