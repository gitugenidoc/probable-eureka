/**
 * Appointment Service
 * Handles appointment scheduling, management, and business logic
 */

const logger = require("pino")();

let db = null;
let redis = null;

/**
 * Initialize appointment service
 */
const initialize = (database, redisClient) => {
  db = database;
  redis = redisClient;
};

/**
 * Create new appointment
 */
const createAppointment = async (appointmentData, hospitalId, userId) => {
  const query = `
    INSERT INTO appointments (
      hospital_id, patient_id, doctor_id, appointment_date, appointment_time,
      duration_minutes, reason, status, location, notes, created_by, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
    RETURNING *;
  `;

  const values = [
    hospitalId,
    appointmentData.patientId,
    appointmentData.doctorId,
    appointmentData.appointmentDate,
    appointmentData.appointmentTime,
    appointmentData.durationMinutes || 30,
    appointmentData.reason,
    appointmentData.status || "scheduled", // scheduled, confirmed, completed, cancelled
    appointmentData.location,
    appointmentData.notes,
    userId,
  ];

  try {
    const result = await db.query(query, values);
    const appointment = result.rows[0];

    logger.info(
      {
        appointmentId: appointment.id,
        patientId: appointmentData.patientId,
        doctorId: appointmentData.doctorId,
        date: appointmentData.appointmentDate,
      },
      "Appointment created",
    );

    // Invalidate doctor's schedule cache
    await redis.del(`doctor:schedule:${appointmentData.doctorId}`);

    return appointment;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to create appointment");
    throw err;
  }
};

/**
 * Get appointment by ID
 */
const getAppointmentById = async (appointmentId, hospitalId) => {
  const query = `
    SELECT a.*,
           p.first_name as patient_first_name,
           p.last_name as patient_last_name,
           d.display_name as doctor_name,
           d.specialization
    FROM appointments a
    LEFT JOIN patients p ON a.patient_id = p.id
    LEFT JOIN users d ON a.doctor_id = d.id
    WHERE a.id = $1 AND a.hospital_id = $2 AND a.deleted_at IS NULL;
  `;

  try {
    const result = await db.query(query, [appointmentId, hospitalId]);
    return result.rows.length > 0 ? result.rows[0] : null;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get appointment");
    throw err;
  }
};

/**
 * Get appointments for patient
 */
const getPatientAppointments = async (
  patientId,
  hospitalId,
  limit = 50,
  offset = 0,
) => {
  const query = `
    SELECT a.*,
           d.display_name as doctor_name,
           d.specialization
    FROM appointments a
    LEFT JOIN users d ON a.doctor_id = d.id
    WHERE a.patient_id = $1 AND a.hospital_id = $2 AND a.deleted_at IS NULL
    ORDER BY a.appointment_date DESC, a.appointment_time DESC
    LIMIT $3 OFFSET $4;
  `;

  try {
    const result = await db.query(query, [
      patientId,
      hospitalId,
      limit,
      offset,
    ]);
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get patient appointments");
    throw err;
  }
};

/**
 * Get appointments for doctor
 */
const getDoctorAppointments = async (
  doctorId,
  hospitalId,
  limit = 50,
  offset = 0,
) => {
  const query = `
    SELECT a.*,
           p.first_name as patient_first_name,
           p.last_name as patient_last_name,
           p.phone
    FROM appointments a
    LEFT JOIN patients p ON a.patient_id = p.id
    WHERE a.doctor_id = $1 AND a.hospital_id = $2 AND a.deleted_at IS NULL
    ORDER BY a.appointment_date DESC, a.appointment_time DESC
    LIMIT $3 OFFSET $4;
  `;

  try {
    const result = await db.query(query, [doctorId, hospitalId, limit, offset]);
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get doctor appointments");
    throw err;
  }
};

/**
 * List appointments for hospital
 */
const getHospitalAppointments = async (
  hospitalId,
  limit = 50,
  offset = 0,
  filters = {},
) => {
  let query = `
    SELECT a.*,
           p.first_name as patient_first_name,
           p.last_name as patient_last_name,
           d.display_name as doctor_name
    FROM appointments a
    LEFT JOIN patients p ON a.patient_id = p.id
    LEFT JOIN users d ON a.doctor_id = d.id
    WHERE a.hospital_id = $1 AND a.deleted_at IS NULL
  `;

  const values = [hospitalId];

  // Apply filters
  if (filters.status) {
    query += ` AND a.status = $${values.length + 1}`;
    values.push(filters.status);
  }

  if (filters.appointmentDate) {
    query += ` AND a.appointment_date = $${values.length + 1}`;
    values.push(filters.appointmentDate);
  }

  if (filters.doctorId) {
    query += ` AND a.doctor_id = $${values.length + 1}`;
    values.push(filters.doctorId);
  }

  query += ` ORDER BY a.appointment_date DESC, a.appointment_time DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2};`;
  values.push(limit, offset);

  try {
    const result = await db.query(query, values);
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get hospital appointments");
    throw err;
  }
};

/**
 * Update appointment
 */
const updateAppointment = async (
  appointmentId,
  updateData,
  hospitalId,
  userId,
) => {
  const allowedFields = [
    "appointmentDate",
    "appointmentTime",
    "durationMinutes",
    "reason",
    "status",
    "location",
    "notes",
  ];

  const updates = [];
  const values = [];
  let paramCount = 1;

  for (const [key, value] of Object.entries(updateData)) {
    const dbField = key.replace(/([A-Z])/g, "_$1").toLowerCase();
    if (allowedFields.includes(key)) {
      updates.push(`${dbField} = $${paramCount}`);
      values.push(value);
      paramCount++;
    }
  }

  if (updates.length === 0) {
    return null;
  }

  values.push(userId, appointmentId, hospitalId);

  const query = `
    UPDATE appointments
    SET ${updates.join(", ")}, updated_by = $${paramCount}, updated_at = NOW()
    WHERE id = $${paramCount + 1} AND hospital_id = $${paramCount + 2} AND deleted_at IS NULL
    RETURNING *;
  `;

  try {
    const result = await db.query(query, values);
    if (result.rows.length === 0) {
      return null;
    }

    logger.info({ appointmentId }, "Appointment updated");

    // Invalidate cache
    const appointment = result.rows[0];
    await redis.del(`doctor:schedule:${appointment.doctor_id}`);

    return appointment;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to update appointment");
    throw err;
  }
};

/**
 * Cancel appointment
 */
const cancelAppointment = async (appointmentId, hospitalId, reason = "") => {
  const query = `
    UPDATE appointments
    SET status = 'cancelled', notes = CONCAT(notes, ' | Cancellation: ', $1), updated_at = NOW()
    WHERE id = $2 AND hospital_id = $3 AND deleted_at IS NULL
    RETURNING *;
  `;

  try {
    const result = await db.query(query, [reason, appointmentId, hospitalId]);
    if (result.rows.length === 0) {
      return null;
    }

    logger.info({ appointmentId }, "Appointment cancelled");

    // Invalidate doctor's schedule cache
    const appointment = result.rows[0];
    await redis.del(`doctor:schedule:${appointment.doctor_id}`);

    return result.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to cancel appointment");
    throw err;
  }
};

/**
 * Confirm appointment
 */
const confirmAppointment = async (appointmentId, hospitalId) => {
  const query = `
    UPDATE appointments
    SET status = 'confirmed', updated_at = NOW()
    WHERE id = $1 AND hospital_id = $2 AND deleted_at IS NULL
    RETURNING *;
  `;

  try {
    const result = await db.query(query, [appointmentId, hospitalId]);
    if (result.rows.length === 0) {
      return null;
    }

    logger.info({ appointmentId }, "Appointment confirmed");
    return result.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to confirm appointment");
    throw err;
  }
};

/**
 * Get appointments for date range
 */
const getAppointmentsByDateRange = async (
  hospitalId,
  startDate,
  endDate,
  doctorId = null,
) => {
  let query = `
    SELECT a.*,
           p.first_name as patient_first_name,
           p.last_name as patient_last_name,
           d.display_name as doctor_name
    FROM appointments a
    LEFT JOIN patients p ON a.patient_id = p.id
    LEFT JOIN users d ON a.doctor_id = d.id
    WHERE a.hospital_id = $1 AND a.appointment_date BETWEEN $2 AND $3 AND a.deleted_at IS NULL
  `;

  const values = [hospitalId, startDate, endDate];

  if (doctorId) {
    query += ` AND a.doctor_id = $4`;
    values.push(doctorId);
  }

  query += ` ORDER BY a.appointment_date ASC, a.appointment_time ASC;`;

  try {
    const result = await db.query(query, values);
    return result.rows;
  } catch (err) {
    logger.error(
      { error: err.message },
      "Failed to get appointments by date range",
    );
    throw err;
  }
};

/**
 * Check appointment conflict
 */
const checkAppointmentConflict = async (
  doctorId,
  appointmentDate,
  appointmentTime,
  durationMinutes,
) => {
  const query = `
    SELECT COUNT(*) as count
    FROM appointments
    WHERE doctor_id = $1
      AND appointment_date = $2
      AND status != 'cancelled'
      AND deleted_at IS NULL
      AND (
        (appointment_time < $3 AND TIME(appointment_time) + INTERVAL '1 minute' * $4 > $3)
        OR (appointment_time >= $3 AND appointment_time < TIME($3) + INTERVAL '1 minute' * $4)
      );
  `;

  try {
    const result = await db.query(query, [
      doctorId,
      appointmentDate,
      appointmentTime,
      durationMinutes,
    ]);
    return parseInt(result.rows[0].count, 10) > 0;
  } catch (err) {
    logger.error(
      { error: err.message },
      "Failed to check appointment conflict",
    );
    throw err;
  }
};

/**
 * Get appointment count
 */
const getAppointmentCount = async (hospitalId, status = null) => {
  let query = `SELECT COUNT(*) FROM appointments WHERE hospital_id = $1 AND deleted_at IS NULL`;
  const values = [hospitalId];

  if (status) {
    query += ` AND status = $2`;
    values.push(status);
  }

  try {
    const result = await db.query(query, values);
    return parseInt(result.rows[0].count, 10);
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get appointment count");
    throw err;
  }
};

/**
 * Delete appointment (soft delete)
 */
const deleteAppointment = async (appointmentId, hospitalId) => {
  const query = `
    UPDATE appointments
    SET deleted_at = NOW()
    WHERE id = $1 AND hospital_id = $2
    RETURNING *;
  `;

  try {
    const result = await db.query(query, [appointmentId, hospitalId]);
    if (result.rows.length === 0) {
      return null;
    }

    logger.info({ appointmentId }, "Appointment deleted");
    return result.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to delete appointment");
    throw err;
  }
};

module.exports = {
  initialize,
  createAppointment,
  getAppointmentById,
  getPatientAppointments,
  getDoctorAppointments,
  getHospitalAppointments,
  updateAppointment,
  cancelAppointment,
  confirmAppointment,
  getAppointmentsByDateRange,
  checkAppointmentConflict,
  getAppointmentCount,
  deleteAppointment,
};
