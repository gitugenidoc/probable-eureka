/**
 * Consultation Service
 * Handles consultation/encounter recording, vital signs, and diagnosis management
 * Integrates with PostgreSQL and Redis, event-driven architecture
 */

const logger = require("pino")();
const { v4: uuidv4 } = require("uuid");

let db = null;
let redis = null;
let kafkaProducer = null;

/**
 * Initialize consultation service
 */
const initialize = (database, redisClient, producer) => {
  db = database;
  redis = redisClient;
  kafkaProducer = producer;
};

/**
 * Start new consultation/encounter
 */
const startEncounter = async (
  hospitalId,
  patientId,
  doctorId,
  encounterData,
) => {
  const encounterId = uuidv4();
  const startTime = new Date();

  const query = `
    INSERT INTO encounters (
      id, patient_id, hospital_id, doctor_id, 
      encounter_type, status, start_time, reason_for_visit, 
      chief_complaint, findings, vital_signs, assessment_plan,
      diagnosis_codes, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())
    RETURNING *;
  `;

  const values = [
    encounterId,
    patientId,
    hospitalId,
    doctorId,
    encounterData.encounterType || "outpatient",
    "in_progress",
    startTime,
    encounterData.reasonForVisit,
    encounterData.chiefComplaint,
    JSON.stringify(encounterData.findings || {}),
    JSON.stringify(encounterData.vitalSigns || {}),
    encounterData.assessmentPlan,
    JSON.stringify(encounterData.diagnosisCodes || []),
  ];

  try {
    const result = await db.query(query, values);
    const encounter = result.rows[0];

    logger.info(
      { encounterId, patientId, doctorId, hospitalId },
      "Encounter started",
    );

    // Publish event
    if (kafkaProducer) {
      await kafkaProducer.send({
        topic: "consultations",
        messages: [
          {
            key: hospitalId,
            value: JSON.stringify({
              event: "consultation_started",
              encounterId,
              patientId,
              doctorId,
              hospitalId,
              timestamp: new Date().toISOString(),
            }),
          },
        ],
      });
    }

    // Clear patient cache
    await clearPatientEncounterCache(patientId);

    return encounter;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to start encounter");
    throw err;
  }
};

/**
 * Get encounter by ID
 */
const getEncounterById = async (hospitalId, encounterId) => {
  // Check cache
  const cacheKey = `encounter:${encounterId}`;
  if (redis) {
    const cached = await redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  const query = `
    SELECT e.*, 
           p.first_name, p.last_name, p.email,
           u.first_name as doctor_name,
           json_agg(vs.*) FILTER (WHERE vs.id IS NOT NULL) as vital_signs_records
    FROM encounters e
    LEFT JOIN patients p ON e.patient_id = p.id
    LEFT JOIN users u ON e.doctor_id = u.id
    LEFT JOIN vital_signs vs ON e.id = vs.encounter_id
    WHERE e.id = $1 AND e.hospital_id = $2
    GROUP BY e.id, p.id, u.id;
  `;

  try {
    const result = await db.query(query, [encounterId, hospitalId]);
    if (result.rows.length === 0) {
      return null;
    }

    const encounter = result.rows[0];

    // Parse JSON fields
    if (encounter.findings) {
      encounter.findings =
        typeof encounter.findings === "string"
          ? JSON.parse(encounter.findings)
          : encounter.findings;
    }
    if (encounter.vital_signs) {
      encounter.vital_signs =
        typeof encounter.vital_signs === "string"
          ? JSON.parse(encounter.vital_signs)
          : encounter.vital_signs;
    }
    if (encounter.diagnosis_codes) {
      encounter.diagnosis_codes =
        typeof encounter.diagnosis_codes === "string"
          ? JSON.parse(encounter.diagnosis_codes)
          : encounter.diagnosis_codes;
    }

    // Cache it
    if (redis) {
      await redis.setex(cacheKey, 1800, JSON.stringify(encounter)); // 30 min
    }

    return encounter;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get encounter");
    throw err;
  }
};

/**
 * Get all encounters for a patient
 */
const getPatientEncounters = async (
  hospitalId,
  patientId,
  limit = 50,
  offset = 0,
) => {
  const query = `
    SELECT e.*, 
           u.first_name as doctor_name, u.last_name as doctor_last_name,
           (SELECT COUNT(*) FROM vital_signs vs WHERE vs.encounter_id = e.id) as vital_signs_count,
           (SELECT COUNT(*) FROM prescriptions pr WHERE pr.encounter_id = e.id) as prescription_count
    FROM encounters e
    LEFT JOIN users u ON e.doctor_id = u.id
    WHERE e.patient_id = $1 AND e.hospital_id = $2
    ORDER BY e.start_time DESC
    LIMIT $3 OFFSET $4;
  `;

  try {
    const result = await db.query(query, [
      patientId,
      hospitalId,
      limit,
      offset,
    ]);

    // Parse JSON fields
    const encounters = result.rows.map((e) => {
      if (e.findings) {
        e.findings =
          typeof e.findings === "string" ? JSON.parse(e.findings) : e.findings;
      }
      if (e.vital_signs) {
        e.vital_signs =
          typeof e.vital_signs === "string"
            ? JSON.parse(e.vital_signs)
            : e.vital_signs;
      }
      if (e.diagnosis_codes) {
        e.diagnosis_codes =
          typeof e.diagnosis_codes === "string"
            ? JSON.parse(e.diagnosis_codes)
            : e.diagnosis_codes;
      }
      return e;
    });

    logger.info(
      { patientId, hospitalId, count: encounters.length },
      "Patient encounters retrieved",
    );
    return encounters;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get patient encounters");
    throw err;
  }
};

/**
 * Get all encounters for a doctor (optionally filtered by date)
 */
const getDoctorEncounters = async (
  hospitalId,
  doctorId,
  date = null,
  limit = 50,
  offset = 0,
) => {
  let query = `
    SELECT e.*, 
           p.first_name, p.last_name, p.email,
           (SELECT COUNT(*) FROM vital_signs vs WHERE vs.encounter_id = e.id) as vital_signs_count,
           (SELECT COUNT(*) FROM prescriptions pr WHERE pr.encounter_id = e.id) as prescription_count
    FROM encounters e
    LEFT JOIN patients p ON e.patient_id = p.id
    WHERE e.doctor_id = $1 AND e.hospital_id = $2
  `;

  const params = [doctorId, hospitalId];

  if (date) {
    query += ` AND DATE(e.start_time) = $3`;
    params.push(date);
  }

  query += ` ORDER BY e.start_time DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2};`;
  params.push(limit, offset);

  try {
    const result = await db.query(query, params);

    const encounters = result.rows.map((e) => {
      if (e.findings) {
        e.findings =
          typeof e.findings === "string" ? JSON.parse(e.findings) : e.findings;
      }
      if (e.vital_signs) {
        e.vital_signs =
          typeof e.vital_signs === "string"
            ? JSON.parse(e.vital_signs)
            : e.vital_signs;
      }
      if (e.diagnosis_codes) {
        e.diagnosis_codes =
          typeof e.diagnosis_codes === "string"
            ? JSON.parse(e.diagnosis_codes)
            : e.diagnosis_codes;
      }
      return e;
    });

    logger.info(
      { doctorId, hospitalId, count: encounters.length },
      "Doctor encounters retrieved",
    );
    return encounters;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get doctor encounters");
    throw err;
  }
};

/**
 * Update existing encounter
 */
const updateEncounter = async (
  hospitalId,
  encounterId,
  doctorId,
  updateData,
) => {
  // Check if encounter exists and status
  const checkQuery = `
    SELECT status FROM encounters WHERE id = $1 AND hospital_id = $2;
  `;

  try {
    const checkResult = await db.query(checkQuery, [encounterId, hospitalId]);
    if (checkResult.rows.length === 0) {
      throw new Error("Encounter not found");
    }

    const currentStatus = checkResult.rows[0].status;

    // Prevent updates to completed encounters
    if (currentStatus === "completed" && updateData.status !== "completed") {
      throw new Error("Cannot modify a completed encounter");
    }

    // Build dynamic update query
    const fields = [];
    const values = [];
    let paramCounter = 1;

    if (updateData.reasonForVisit !== undefined) {
      fields.push(`reason_for_visit = $${paramCounter++}`);
      values.push(updateData.reasonForVisit);
    }

    if (updateData.chiefComplaint !== undefined) {
      fields.push(`chief_complaint = $${paramCounter++}`);
      values.push(updateData.chiefComplaint);
    }

    if (updateData.findings !== undefined) {
      fields.push(`findings = $${paramCounter++}`);
      values.push(JSON.stringify(updateData.findings));
    }

    if (updateData.vitalSigns !== undefined) {
      fields.push(`vital_signs = $${paramCounter++}`);
      values.push(JSON.stringify(updateData.vitalSigns));
    }

    if (updateData.assessmentPlan !== undefined) {
      fields.push(`assessment_plan = $${paramCounter++}`);
      values.push(updateData.assessmentPlan);
    }

    if (updateData.diagnosisCodes !== undefined) {
      fields.push(`diagnosis_codes = $${paramCounter++}`);
      values.push(JSON.stringify(updateData.diagnosisCodes));
    }

    if (updateData.notes !== undefined) {
      fields.push(`notes = $${paramCounter++}`);
      values.push(updateData.notes);
    }

    if (updateData.status !== undefined) {
      fields.push(`status = $${paramCounter++}`);
      values.push(updateData.status);

      if (updateData.status === "completed") {
        fields.push(`end_time = NOW()`);
        fields.push(`is_complete = true`);
      }
    }

    fields.push(`updated_at = NOW()`);

    values.push(encounterId);
    values.push(hospitalId);

    const updateQuery = `
      UPDATE encounters
      SET ${fields.join(", ")}
      WHERE id = $${paramCounter + 1} AND hospital_id = $${paramCounter + 2}
      RETURNING *;
    `;

    const result = await db.query(updateQuery, values);
    const encounter = result.rows[0];

    logger.info({ encounterId, hospitalId }, "Encounter updated");

    // Publish event
    if (kafkaProducer) {
      await kafkaProducer.send({
        topic: "consultations",
        messages: [
          {
            key: hospitalId,
            value: JSON.stringify({
              event: "consultation_updated",
              encounterId,
              status: encounter.status,
              updatedBy: doctorId,
              hospitalId,
              timestamp: new Date().toISOString(),
            }),
          },
        ],
      });
    }

    // Clear cache
    await clearPatientEncounterCache(encounter.patient_id);

    return encounter;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to update encounter");
    throw err;
  }
};

/**
 * Add prescription to encounter
 */
const addPrescription = async (
  hospitalId,
  encounterId,
  doctorId,
  prescriptionData,
) => {
  // Check encounter exists and not completed
  const checkQuery = `
    SELECT patient_id, status FROM encounters WHERE id = $1 AND hospital_id = $2;
  `;

  try {
    const checkResult = await db.query(checkQuery, [encounterId, hospitalId]);
    if (checkResult.rows.length === 0) {
      throw new Error("Encounter not found");
    }

    if (checkResult.rows[0].status === "completed") {
      throw new Error("Cannot add prescription to completed encounter");
    }

    const patientId = checkResult.rows[0].patient_id;
    const prescriptionId = uuidv4();

    const prescriptionQuery = `
      INSERT INTO prescriptions (
        id, patient_id, hospital_id, encounter_id, doctor_id,
        medication_id, medication_name, dosage_value, dosage_unit,
        frequency, route_of_administration, duration_days, quantity,
        instructions, status, created_by, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'issued', $15, NOW(), NOW())
      RETURNING *;
    `;

    const values = [
      prescriptionId,
      patientId,
      hospitalId,
      encounterId,
      doctorId,
      prescriptionData.medicationId || null,
      prescriptionData.medicationName,
      prescriptionData.dosageValue,
      prescriptionData.dosageUnit,
      prescriptionData.frequency,
      prescriptionData.routeOfAdministration,
      prescriptionData.durationDays,
      prescriptionData.quantity,
      prescriptionData.instructions,
      doctorId,
    ];

    const result = await db.query(prescriptionQuery, values);
    const prescription = result.rows[0];

    logger.info(
      { prescriptionId, encounterId, patientId },
      "Prescription added",
    );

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
              patientId,
              encounterId,
              medicationName: prescriptionData.medicationName,
              hospitalId,
              timestamp: new Date().toISOString(),
            }),
          },
        ],
      });
    }

    // Clear caches
    await clearPatientEncounterCache(patientId);

    return prescription;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to add prescription");
    throw err;
  }
};

/**
 * Record vital signs for encounter
 */
const recordVitalSigns = async (
  hospitalId,
  encounterId,
  patientId,
  vitalSignsData,
  recordedByUserId,
) => {
  const vitalSignsId = uuidv4();

  const query = `
    INSERT INTO vital_signs (
      id, encounter_id, patient_id, measured_by,
      temperature_celsius, systolic_bp, diastolic_bp,
      heart_rate, respiratory_rate, weight_kg, height_cm,
      oxygen_saturation, measured_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
    RETURNING *;
  `;

  const values = [
    vitalSignsId,
    encounterId,
    patientId,
    recordedByUserId,
    vitalSignsData.temperature,
    vitalSignsData.systolicBp,
    vitalSignsData.diastolicBp,
    vitalSignsData.heartRate,
    vitalSignsData.respiratoryRate,
    vitalSignsData.weight,
    vitalSignsData.height,
    vitalSignsData.oxygenSaturation,
  ];

  try {
    const result = await db.query(query, values);
    const vitalSigns = result.rows[0];

    logger.info(
      { vitalSignsId, encounterId, hospitalId },
      "Vital signs recorded",
    );

    // Update encounter's vital_signs JSON
    const updateQuery = `
      UPDATE encounters
      SET vital_signs = $1
      WHERE id = $2 AND hospital_id = $3;
    `;

    const vitalSignsJson = {
      temperature: vitalSignsData.temperature,
      systolicBp: vitalSignsData.systolicBp,
      diastolicBp: vitalSignsData.diastolicBp,
      heartRate: vitalSignsData.heartRate,
      respiratoryRate: vitalSignsData.respiratoryRate,
      weight: vitalSignsData.weight,
      height: vitalSignsData.height,
      oxygenSaturation: vitalSignsData.oxygenSaturation,
      recordedAt: new Date().toISOString(),
    };

    await db.query(updateQuery, [
      JSON.stringify(vitalSignsJson),
      encounterId,
      hospitalId,
    ]);

    // Clear cache
    await clearPatientEncounterCache(patientId);

    return vitalSigns;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to record vital signs");
    throw err;
  }
};

/**
 * Get vital signs history for encounter
 */
const getEncounterVitalSigns = async (hospitalId, encounterId) => {
  const query = `
    SELECT vs.*, u.first_name as measured_by_name
    FROM vital_signs vs
    LEFT JOIN users u ON vs.measured_by = u.id
    WHERE vs.encounter_id = $1
    ORDER BY vs.measured_at DESC;
  `;

  try {
    const result = await db.query(query, [encounterId]);
    logger.info(
      { encounterId, count: result.rows.length },
      "Vital signs retrieved",
    );
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get vital signs");
    throw err;
  }
};

/**
 * Get encounter statistics for hospital
 */
const getEncounterStats = async (
  hospitalId,
  dateFrom = null,
  dateTo = null,
) => {
  let whereClause = "e.hospital_id = $1";
  const params = [hospitalId];
  let paramCounter = 2;

  if (dateFrom) {
    whereClause += ` AND e.start_time >= $${paramCounter}`;
    params.push(dateFrom);
    paramCounter++;
  }

  if (dateTo) {
    whereClause += ` AND e.start_time <= $${paramCounter}`;
    params.push(dateTo);
    paramCounter++;
  }

  const query = `
    SELECT 
      COUNT(*) as total_encounters,
      COUNT(CASE WHEN e.status = 'completed' THEN 1 END) as completed,
      COUNT(CASE WHEN e.status = 'in_progress' THEN 1 END) as in_progress,
      COUNT(CASE WHEN e.status = 'cancelled' THEN 1 END) as cancelled,
      COUNT(DISTINCT e.doctor_id) as unique_doctors,
      COUNT(DISTINCT e.patient_id) as unique_patients,
      AVG(EXTRACT(EPOCH FROM (e.end_time - e.start_time))/60) as avg_duration_minutes
    FROM encounters e
    WHERE ${whereClause};
  `;

  try {
    const result = await db.query(query, params);
    logger.info({ hospitalId }, "Encounter statistics retrieved");
    return result.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get encounter statistics");
    throw err;
  }
};

/**
 * Clear patient encounter cache
 */
const clearPatientEncounterCache = async (patientId) => {
  if (redis) {
    try {
      await redis.del(`patient:${patientId}`);
      await redis.del(`encounters:patient:${patientId}`);
    } catch (err) {
      logger.error({ error: err.message }, "Failed to clear encounter cache");
    }
  }
};

/**
 * Get encounters by date range
 */
const getEncountersByDateRange = async (
  hospitalId,
  startDate,
  endDate,
  limit = 100,
  offset = 0,
) => {
  const query = `
    SELECT e.*, 
           p.first_name, p.last_name,
           u.first_name as doctor_name
    FROM encounters e
    LEFT JOIN patients p ON e.patient_id = p.id
    LEFT JOIN users u ON e.doctor_id = u.id
    WHERE e.hospital_id = $1 
      AND DATE(e.start_time) >= $2 
      AND DATE(e.start_time) <= $3
    ORDER BY e.start_time DESC
    LIMIT $4 OFFSET $5;
  `;

  try {
    const result = await db.query(query, [
      hospitalId,
      startDate,
      endDate,
      limit,
      offset,
    ]);
    logger.info(
      { hospitalId, count: result.rows.length },
      "Encounters retrieved by date range",
    );
    return result.rows;
  } catch (err) {
    logger.error(
      { error: err.message },
      "Failed to get encounters by date range",
    );
    throw err;
  }
};

module.exports = {
  initialize,
  startEncounter,
  getEncounterById,
  getPatientEncounters,
  getDoctorEncounters,
  updateEncounter,
  addPrescription,
  recordVitalSigns,
  getEncounterVitalSigns,
  getEncounterStats,
  getEncountersByDateRange,
};
