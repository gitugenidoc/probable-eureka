/**
 * Doctor Schedule Service
 * Handles doctor availability, working hours, and time slots
 */

const logger = require("pino")();

let db = null;
let redis = null;

/**
 * Initialize doctor schedule service
 */
const initialize = (database, redisClient) => {
  db = database;
  redis = redisClient;
};

/**
 * Set doctor schedule (working hours)
 */
const setDoctorSchedule = async (doctorId, scheduleData) => {
  const query = `
    INSERT INTO doctor_schedules (
      doctor_id, day_of_week, start_time, end_time, 
      break_start, break_end, max_appointments, notes
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    ON CONFLICT (doctor_id, day_of_week) 
    DO UPDATE SET 
      start_time = EXCLUDED.start_time,
      end_time = EXCLUDED.end_time,
      break_start = EXCLUDED.break_start,
      break_end = EXCLUDED.break_end,
      max_appointments = EXCLUDED.max_appointments,
      notes = EXCLUDED.notes
    RETURNING *;
  `;

  const values = [
    doctorId,
    scheduleData.dayOfWeek, // 0-6 (Monday-Sunday)
    scheduleData.startTime, // HH:MM
    scheduleData.endTime, // HH:MM
    scheduleData.breakStart || null,
    scheduleData.breakEnd || null,
    scheduleData.maxAppointments || 10,
    scheduleData.notes || "",
  ];

  try {
    const result = await db.query(query, values);
    logger.info(
      { doctorId, day: scheduleData.dayOfWeek },
      "Doctor schedule updated",
    );

    // Invalidate cache
    await redis.del(`doctor:schedule:${doctorId}`);

    return result.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to set doctor schedule");
    throw err;
  }
};

/**
 * Get doctor schedule for all days
 */
const getDoctorSchedule = async (doctorId) => {
  // Check cache
  const cacheKey = `doctor:schedule:${doctorId}`;
  if (redis) {
    const cached = await redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  const query = `
    SELECT *
    FROM doctor_schedules
    WHERE doctor_id = $1
    ORDER BY day_of_week ASC;
  `;

  try {
    const result = await db.query(query, [doctorId]);
    const schedule = result.rows;

    // Cache for 24 hours
    if (redis && schedule.length > 0) {
      await redis.setex(cacheKey, 86400, JSON.stringify(schedule));
    }

    return schedule;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get doctor schedule");
    throw err;
  }
};

/**
 * Get available time slots for doctor on specific date
 */
const getAvailableSlots = async (
  doctorId,
  appointmentDate,
  slotDuration = 30,
) => {
  // Get schedule for that day
  const dayOfWeek = new Date(appointmentDate).getDay();

  const scheduleQuery = `
    SELECT * FROM doctor_schedules
    WHERE doctor_id = $1 AND day_of_week = $2;
  `;

  try {
    const scheduleResult = await db.query(scheduleQuery, [doctorId, dayOfWeek]);
    if (scheduleResult.rows.length === 0) {
      return []; // Doctor not working that day
    }

    const schedule = scheduleResult.rows[0];

    // Get existing appointments for that day
    const appointmentsQuery = `
      SELECT appointment_time, duration_minutes
      FROM appointments
      WHERE doctor_id = $1
        AND appointment_date = $2
        AND status != 'cancelled'
        AND deleted_at IS NULL
      ORDER BY appointment_time ASC;
    `;

    const appointmentsResult = await db.query(appointmentsQuery, [
      doctorId,
      appointmentDate,
    ]);
    const appointments = appointmentsResult.rows;

    // Generate available slots
    const slots = [];
    const startTime = new Date(`2000-01-01 ${schedule.start_time}`);
    const endTime = new Date(`2000-01-01 ${schedule.end_time}`);
    const breakStart = schedule.break_start
      ? new Date(`2000-01-01 ${schedule.break_start}`)
      : null;
    const breakEnd = schedule.break_end
      ? new Date(`2000-01-01 ${schedule.break_end}`)
      : null;

    let currentTime = new Date(startTime);

    while (currentTime < endTime) {
      // Skip break time
      if (
        breakStart &&
        breakEnd &&
        currentTime >= breakStart &&
        currentTime < breakEnd
      ) {
        currentTime = new Date(breakEnd);
        continue;
      }

      const slotEnd = new Date(currentTime.getTime() + slotDuration * 60000);

      // Check if slot is not past end time
      if (slotEnd > endTime) {
        break;
      }

      // Check if slot conflicts with existing appointments
      let isAvailable = true;
      for (const apt of appointments) {
        const aptTime = new Date(`2000-01-01 ${apt.appointment_time}`);
        const aptEnd = new Date(
          aptTime.getTime() + apt.duration_minutes * 60000,
        );

        if (currentTime < aptEnd && slotEnd > aptTime) {
          isAvailable = false;
          break;
        }
      }

      if (isAvailable) {
        slots.push({
          time: currentTime.toTimeString().slice(0, 5),
          available: true,
        });
      }

      currentTime = new Date(currentTime.getTime() + slotDuration * 60000);
    }

    return slots;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get available slots");
    throw err;
  }
};

/**
 * Set doctor unavailable/on-leave
 */
const setDoctorUnavailable = async (
  doctorId,
  startDate,
  endDate,
  reason = "",
) => {
  const query = `
    INSERT INTO doctor_unavailability (doctor_id, start_date, end_date, reason)
    VALUES ($1, $2, $3, $4)
    RETURNING *;
  `;

  try {
    const result = await db.query(query, [
      doctorId,
      startDate,
      endDate,
      reason,
    ]);
    logger.info({ doctorId, startDate, endDate }, "Doctor set unavailable");

    // Invalidate cache
    await redis.del(`doctor:schedule:${doctorId}`);

    return result.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to set doctor unavailable");
    throw err;
  }
};

/**
 * Get doctor unavailability periods
 */
const getDoctorUnavailability = async (
  doctorId,
  fromDate = null,
  toDate = null,
) => {
  let query = `
    SELECT * FROM doctor_unavailability
    WHERE doctor_id = $1 AND end_date >= NOW()
  `;

  const values = [doctorId];

  if (fromDate && toDate) {
    query += ` AND start_date <= $2 AND end_date >= $3`;
    values.push(toDate, fromDate);
  }

  query += ` ORDER BY start_date ASC;`;

  try {
    const result = await db.query(query, values);
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get doctor unavailability");
    throw err;
  }
};

/**
 * Check if doctor is available on specific date
 */
const isDoctorAvailable = async (doctorId, appointmentDate) => {
  // Check unavailability
  const unavailQuery = `
    SELECT COUNT(*) as count
    FROM doctor_unavailability
    WHERE doctor_id = $1
      AND start_date <= $2
      AND end_date >= $2;
  `;

  try {
    const result = await db.query(unavailQuery, [doctorId, appointmentDate]);
    const unavailCount = parseInt(result.rows[0].count, 10);

    if (unavailCount > 0) {
      return false;
    }

    // Check schedule exists for that day
    const dayOfWeek = new Date(appointmentDate).getDay();
    const scheduleQuery = `
      SELECT COUNT(*) as count
      FROM doctor_schedules
      WHERE doctor_id = $1 AND day_of_week = $2;
    `;

    const scheduleResult = await db.query(scheduleQuery, [doctorId, dayOfWeek]);
    return parseInt(scheduleResult.rows[0].count, 10) > 0;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to check doctor availability");
    throw err;
  }
};

/**
 * Get doctor appointment count for date
 */
const getDoctorAppointmentCountForDate = async (doctorId, appointmentDate) => {
  const query = `
    SELECT COUNT(*) as count
    FROM appointments
    WHERE doctor_id = $1
      AND appointment_date = $2
      AND status != 'cancelled'
      AND deleted_at IS NULL;
  `;

  try {
    const result = await db.query(query, [doctorId, appointmentDate]);
    return parseInt(result.rows[0].count, 10);
  } catch (err) {
    logger.error(
      { error: err.message },
      "Failed to get doctor appointment count",
    );
    throw err;
  }
};

/**
 * Get doctors by specialization
 */
const getDoctorsBySpecialization = async (specialization, hospitalId) => {
  const query = `
    SELECT id, display_name, specialization, email, phone
    FROM users
    WHERE specialization = $1
      AND hospital_id = $2
      AND role = 'doctor'
      AND deleted_at IS NULL
    ORDER BY display_name ASC;
  `;

  try {
    const result = await db.query(query, [specialization, hospitalId]);
    return result.rows;
  } catch (err) {
    logger.error(
      { error: err.message },
      "Failed to get doctors by specialization",
    );
    throw err;
  }
};

/**
 * Get all doctors in hospital
 */
const getHospitalDoctors = async (hospitalId) => {
  const query = `
    SELECT id, display_name, specialization, email, phone
    FROM users
    WHERE hospital_id = $1
      AND role = 'doctor'
      AND deleted_at IS NULL
    ORDER BY display_name ASC;
  `;

  try {
    const result = await db.query(query, [hospitalId]);
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get hospital doctors");
    throw err;
  }
};

/**
 * Get doctor availability calendar (next 30 days)
 */
const getDoctorAvailabilityCalendar = async (doctorId, daysAhead = 30) => {
  const calendar = [];
  const today = new Date();

  for (let i = 0; i < daysAhead; i++) {
    const date = new Date(today.getTime() + i * 24 * 60 * 60 * 1000);
    const dateString = date.toISOString().split("T")[0];
    const dayOfWeek = date.getDay();

    const isAvailable = await isDoctorAvailable(doctorId, dateString);
    const appointmentCount = await getDoctorAppointmentCountForDate(
      doctorId,
      dateString,
    );

    calendar.push({
      date: dateString,
      dayOfWeek,
      available: isAvailable,
      appointmentCount,
    });
  }

  return calendar;
};

module.exports = {
  initialize,
  setDoctorSchedule,
  getDoctorSchedule,
  getAvailableSlots,
  setDoctorUnavailable,
  getDoctorUnavailability,
  isDoctorAvailable,
  getDoctorAppointmentCountForDate,
  getDoctorsBySpecialization,
  getHospitalDoctors,
  getDoctorAvailabilityCalendar,
};
