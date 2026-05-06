/**
 * Appointments Routes
 * Patient appointment booking, management, and scheduling
 */

const express = require("express");
const Joi = require("joi");
const logger = require("pino")();

const appointmentService = require("../lib/appointment-service");
const doctorScheduleService = require("../lib/doctor-schedule-service");
const {
  checkPermission,
  checkAnyPermission,
} = require("../middleware/permission-checker");

const router = express.Router();

// Validation schemas
const createAppointmentSchema = Joi.object({
  patientId: Joi.string().uuid().required(),
  doctorId: Joi.string().uuid().required(),
  appointmentDate: Joi.date().required(),
  appointmentTime: Joi.string()
    .pattern(/^([01]\d|2[0-3]):([0-5]\d)$/)
    .required(), // HH:MM
  durationMinutes: Joi.number().integer().min(15).max(240).optional(),
  reason: Joi.string().required(),
  location: Joi.string().optional(),
  notes: Joi.string().optional(),
});

const updateAppointmentSchema = Joi.object({
  appointmentDate: Joi.date().optional(),
  appointmentTime: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/),
  durationMinutes: Joi.number().integer().min(15).max(240),
  reason: Joi.string(),
  location: Joi.string(),
  notes: Joi.string(),
  status: Joi.string().valid(
    "scheduled",
    "confirmed",
    "completed",
    "cancelled",
  ),
});

/**
 * POST /appointments
 * Create new appointment
 */
router.post("/", checkPermission("appointments:create"), async (req, res) => {
  try {
    const { error, value } = createAppointmentSchema.validate(req.body);
    if (error) {
      return res
        .status(400)
        .json({ error: `Validation error: ${error.details[0].message}` });
    }

    const hospitalId = req.user.hospital;

    // Check for appointment conflicts
    const hasConflict = await appointmentService.checkAppointmentConflict(
      value.doctorId,
      value.appointmentDate,
      value.appointmentTime,
      value.durationMinutes || 30,
    );

    if (hasConflict) {
      return res
        .status(409)
        .json({
          error: "Time slot not available - conflict with existing appointment",
        });
    }

    // Check doctor availability
    const isAvailable = await doctorScheduleService.isDoctorAvailable(
      value.doctorId,
      value.appointmentDate,
    );

    if (!isAvailable) {
      return res
        .status(409)
        .json({ error: "Doctor is not available on this date" });
    }

    const appointment = await appointmentService.createAppointment(
      value,
      hospitalId,
      req.user.userId,
    );

    res.status(201).json({
      message: "Appointment created successfully",
      appointment,
    });
  } catch (err) {
    logger.error({ error: err.message }, "Create appointment error");
    res.status(500).json({ error: "Failed to create appointment" });
  }
});

/**
 * GET /appointments
 * List appointments
 */
router.get("/", checkPermission("appointments:read"), async (req, res) => {
  try {
    const { limit = 50, offset = 0, status, date, doctorId } = req.query;
    const hospitalId = req.user.hospital;

    const filters = {};
    if (status) filters.status = status;
    if (date) filters.appointmentDate = date;
    if (doctorId) filters.doctorId = doctorId;

    const appointments = await appointmentService.getHospitalAppointments(
      hospitalId,
      parseInt(limit),
      parseInt(offset),
      filters,
    );

    const count = await appointmentService.getAppointmentCount(
      hospitalId,
      status,
    );

    res.status(200).json({
      appointments,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: count,
      },
    });
  } catch (err) {
    logger.error({ error: err.message }, "Get appointments error");
    res.status(500).json({ error: "Failed to get appointments" });
  }
});

/**
 * GET /appointments/:id
 * Get appointment details
 */
router.get("/:id", checkPermission("appointments:read"), async (req, res) => {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospital;

    const appointment = await appointmentService.getAppointmentById(
      id,
      hospitalId,
    );
    if (!appointment) {
      return res.status(404).json({ error: "Appointment not found" });
    }

    res.status(200).json({ appointment });
  } catch (err) {
    logger.error({ error: err.message }, "Get appointment error");
    res.status(500).json({ error: "Failed to get appointment" });
  }
});

/**
 * PUT /appointments/:id
 * Update appointment
 */
router.put("/:id", checkPermission("appointments:update"), async (req, res) => {
  try {
    const { error, value } = updateAppointmentSchema.validate(req.body);
    if (error) {
      return res
        .status(400)
        .json({ error: `Validation error: ${error.details[0].message}` });
    }

    const { id } = req.params;
    const hospitalId = req.user.hospital;

    const appointment = await appointmentService.updateAppointment(
      id,
      value,
      hospitalId,
      req.user.userId,
    );

    if (!appointment) {
      return res.status(404).json({ error: "Appointment not found" });
    }

    res.status(200).json({
      message: "Appointment updated successfully",
      appointment,
    });
  } catch (err) {
    logger.error({ error: err.message }, "Update appointment error");
    res.status(500).json({ error: "Failed to update appointment" });
  }
});

/**
 * POST /appointments/:id/confirm
 * Confirm appointment
 */
router.post(
  "/:id/confirm",
  checkPermission("appointments:update"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const hospitalId = req.user.hospital;

      const appointment = await appointmentService.confirmAppointment(
        id,
        hospitalId,
      );
      if (!appointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }

      res.status(200).json({
        message: "Appointment confirmed",
        appointment,
      });
    } catch (err) {
      logger.error({ error: err.message }, "Confirm appointment error");
      res.status(500).json({ error: "Failed to confirm appointment" });
    }
  },
);

/**
 * POST /appointments/:id/cancel
 * Cancel appointment
 */
router.post(
  "/:id/cancel",
  checkPermission("appointments:update"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      const hospitalId = req.user.hospital;

      const appointment = await appointmentService.cancelAppointment(
        id,
        hospitalId,
        reason,
      );
      if (!appointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }

      res.status(200).json({
        message: "Appointment cancelled",
        appointment,
      });
    } catch (err) {
      logger.error({ error: err.message }, "Cancel appointment error");
      res.status(500).json({ error: "Failed to cancel appointment" });
    }
  },
);

/**
 * DELETE /appointments/:id
 * Delete appointment (soft delete)
 */
router.delete(
  "/:id",
  checkPermission("appointments:delete"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const hospitalId = req.user.hospital;

      const success = await appointmentService.deleteAppointment(
        id,
        hospitalId,
      );
      if (!success) {
        return res.status(404).json({ error: "Appointment not found" });
      }

      res.status(200).json({ message: "Appointment deleted successfully" });
    } catch (err) {
      logger.error({ error: err.message }, "Delete appointment error");
      res.status(500).json({ error: "Failed to delete appointment" });
    }
  },
);

/**
 * GET /appointments/patient/:patientId
 * Get patient's appointments
 */
router.get(
  "/patient/:patientId",
  checkPermission("appointments:read"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      const { limit = 20, offset = 0 } = req.query;
      const hospitalId = req.user.hospital;

      const appointments = await appointmentService.getPatientAppointments(
        patientId,
        hospitalId,
        parseInt(limit),
        parseInt(offset),
      );

      res.status(200).json({
        appointments,
        count: appointments.length,
      });
    } catch (err) {
      logger.error({ error: err.message }, "Get patient appointments error");
      res.status(500).json({ error: "Failed to get patient appointments" });
    }
  },
);

/**
 * GET /appointments/doctor/:doctorId
 * Get doctor's appointments
 */
router.get(
  "/doctor/:doctorId",
  checkPermission("appointments:read"),
  async (req, res) => {
    try {
      const { doctorId } = req.params;
      const { limit = 20, offset = 0 } = req.query;
      const hospitalId = req.user.hospital;

      const appointments = await appointmentService.getDoctorAppointments(
        doctorId,
        hospitalId,
        parseInt(limit),
        parseInt(offset),
      );

      res.status(200).json({
        appointments,
        count: appointments.length,
      });
    } catch (err) {
      logger.error({ error: err.message }, "Get doctor appointments error");
      res.status(500).json({ error: "Failed to get doctor appointments" });
    }
  },
);

/**
 * GET /appointments/doctor/:doctorId/availability/:date
 * Get available slots for doctor on specific date
 */
router.get("/doctor/:doctorId/availability/:date", async (req, res) => {
  try {
    const { doctorId, date } = req.params;
    const { slotDuration = 30 } = req.query;

    const slots = await doctorScheduleService.getAvailableSlots(
      doctorId,
      date,
      parseInt(slotDuration),
    );

    res.status(200).json({
      date,
      doctorId,
      slotDuration: parseInt(slotDuration),
      slots,
    });
  } catch (err) {
    logger.error({ error: err.message }, "Get available slots error");
    res.status(500).json({ error: "Failed to get available slots" });
  }
});

/**
 * GET /appointments/doctor/:doctorId/calendar
 * Get doctor availability calendar (next 30 days)
 */
router.get("/doctor/:doctorId/calendar", async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { daysAhead = 30 } = req.query;

    const calendar = await doctorScheduleService.getDoctorAvailabilityCalendar(
      doctorId,
      parseInt(daysAhead),
    );

    res.status(200).json({
      doctorId,
      calendar,
    });
  } catch (err) {
    logger.error({ error: err.message }, "Get calendar error");
    res.status(500).json({ error: "Failed to get calendar" });
  }
});

/**
 * POST /appointments/schedule/set
 * Set doctor working hours (admin only)
 */
router.post(
  "/schedule/set",
  checkPermission("appointments:manage_schedule"),
  async (req, res) => {
    try {
      const {
        doctorId,
        dayOfWeek,
        startTime,
        endTime,
        breakStart,
        breakEnd,
        maxAppointments,
        notes,
      } = req.body;

      if (!doctorId || dayOfWeek === undefined || !startTime || !endTime) {
        return res.status(400).json({
          error:
            "Missing required fields: doctorId, dayOfWeek, startTime, endTime",
        });
      }

      const schedule = await doctorScheduleService.setDoctorSchedule(doctorId, {
        dayOfWeek: parseInt(dayOfWeek),
        startTime,
        endTime,
        breakStart,
        breakEnd,
        maxAppointments: parseInt(maxAppointments) || 10,
        notes,
      });

      res.status(201).json({
        message: "Doctor schedule updated",
        schedule,
      });
    } catch (err) {
      logger.error({ error: err.message }, "Set doctor schedule error");
      res.status(500).json({ error: "Failed to set doctor schedule" });
    }
  },
);

/**
 * GET /appointments/schedule/:doctorId
 * Get doctor schedule
 */
router.get("/schedule/:doctorId", async (req, res) => {
  try {
    const { doctorId } = req.params;

    const schedule = await doctorScheduleService.getDoctorSchedule(doctorId);

    res.status(200).json({
      doctorId,
      schedule,
    });
  } catch (err) {
    logger.error({ error: err.message }, "Get doctor schedule error");
    res.status(500).json({ error: "Failed to get doctor schedule" });
  }
});

/**
 * POST /appointments/unavailable/set
 * Set doctor unavailable (leave)
 */
router.post(
  "/unavailable/set",
  checkPermission("appointments:manage_schedule"),
  async (req, res) => {
    try {
      const { doctorId, startDate, endDate, reason } = req.body;

      if (!doctorId || !startDate || !endDate) {
        return res.status(400).json({
          error: "Missing required fields: doctorId, startDate, endDate",
        });
      }

      const unavailability = await doctorScheduleService.setDoctorUnavailable(
        doctorId,
        startDate,
        endDate,
        reason,
      );

      res.status(201).json({
        message: "Doctor set unavailable",
        unavailability,
      });
    } catch (err) {
      logger.error({ error: err.message }, "Set doctor unavailable error");
      res.status(500).json({ error: "Failed to set doctor unavailable" });
    }
  },
);

/**
 * GET /appointments/doctors/specialization/:spec
 * Get doctors by specialization
 */
router.get("/doctors/specialization/:spec", async (req, res) => {
  try {
    const { spec } = req.params;
    const hospitalId = req.user.hospital;

    const doctors = await doctorScheduleService.getDoctorsBySpecialization(
      spec,
      hospitalId,
    );

    res.status(200).json({
      specialization: spec,
      doctors,
      count: doctors.length,
    });
  } catch (err) {
    logger.error({ error: err.message }, "Get doctors by specialization error");
    res.status(500).json({ error: "Failed to get doctors" });
  }
});

/**
 * GET /appointments/doctors/all
 * Get all doctors in hospital
 */
router.get("/doctors/all", async (req, res) => {
  try {
    const hospitalId = req.user.hospital;

    const doctors = await doctorScheduleService.getHospitalDoctors(hospitalId);

    res.status(200).json({
      hospitalId,
      doctors,
      count: doctors.length,
    });
  } catch (err) {
    logger.error({ error: err.message }, "Get hospital doctors error");
    res.status(500).json({ error: "Failed to get doctors" });
  }
});

module.exports = router;
