/**
 * Patient Routes
 * CRUD operations for patient management and medical records
 */

const express = require("express");
const Joi = require("joi");
const logger = require("pino")();

const patientService = require("../lib/patient-service");
const medicalRecordsService = require("../lib/medical-records-service");
const { checkPermission } = require("../middleware/permission-checker");

const router = express.Router();

// Validation schemas
const createPatientSchema = Joi.object({
  firstName: Joi.string().required(),
  lastName: Joi.string().required(),
  email: Joi.string().email(),
  phone: Joi.string(),
  dateOfBirth: Joi.date().required(),
  gender: Joi.string().valid("M", "F", "O"),
  nss: Joi.string(), // Numéro de Sécurité Sociale
  healthcareId: Joi.string(),
  address: Joi.string(),
  city: Joi.string(),
  postalCode: Joi.string(),
  country: Joi.string(),
  bloodType: Joi.string(),
});

const updatePatientSchema = Joi.object({
  firstName: Joi.string(),
  lastName: Joi.string(),
  email: Joi.string().email(),
  phone: Joi.string(),
  address: Joi.string(),
  bloodType: Joi.string(),
});

/**
 * GET /patients
 * List all patients in hospital
 */
router.get("/", checkPermission("patients:list"), async (req, res) => {
  try {
    const { limit = 50, offset = 0 } = req.query;
    const hospitalId = req.user.hospital; // From auth middleware

    const patients = await patientService.getPatientsByHospital(
      hospitalId,
      parseInt(limit),
      parseInt(offset),
    );

    const count = await patientService.getPatientCount(hospitalId);

    res.status(200).json({
      patients,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: count,
      },
    });
  } catch (err) {
    logger.error({ error: err.message }, "Get patients error");
    res.status(500).json({ error: "Failed to get patients" });
  }
});

/**
 * POST /patients
 * Create new patient
 */
router.post("/", checkPermission("patients:create"), async (req, res) => {
  try {
    const { error, value } = createPatientSchema.validate(req.body);
    if (error) {
      return res
        .status(400)
        .json({ error: `Validation error: ${error.details[0].message}` });
    }

    const hospitalId = req.user.hospital;

    const patient = await patientService.createPatient(
      value,
      hospitalId,
      req.user.userId,
    );

    res.status(201).json({
      message: "Patient created successfully",
      patient,
    });
  } catch (err) {
    logger.error({ error: err.message }, "Create patient error");
    res.status(500).json({ error: "Failed to create patient" });
  }
});

/**
 * GET /patients/search
 * Search patients by name, email, phone, NSS
 */
router.get("/search", checkPermission("patients:read"), async (req, res) => {
  try {
    const { q, limit = 20 } = req.query;
    if (!q) {
      return res.status(400).json({ error: "Search query required" });
    }

    const hospitalId = req.user.hospital;

    const patients = await patientService.searchPatients(
      hospitalId,
      q,
      parseInt(limit),
    );

    res.status(200).json({
      query: q,
      results: patients,
      count: patients.length,
    });
  } catch (err) {
    logger.error({ error: err.message }, "Search patients error");
    res.status(500).json({ error: "Failed to search patients" });
  }
});

/**
 * GET /patients/:id
 * Get patient by ID
 */
router.get("/:id", checkPermission("patients:read"), async (req, res) => {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospital;

    const patient = await patientService.getPatientById(id, hospitalId);
    if (!patient) {
      return res.status(404).json({ error: "Patient not found" });
    }

    res.status(200).json({ patient });
  } catch (err) {
    logger.error({ error: err.message }, "Get patient error");
    res.status(500).json({ error: "Failed to get patient" });
  }
});

/**
 * PUT /patients/:id
 * Update patient
 */
router.put("/:id", checkPermission("patients:update"), async (req, res) => {
  try {
    const { error, value } = updatePatientSchema.validate(req.body);
    if (error) {
      return res
        .status(400)
        .json({ error: `Validation error: ${error.details[0].message}` });
    }

    const { id } = req.params;
    const hospitalId = req.user.hospital;

    const patient = await patientService.updatePatient(id, value, hospitalId);
    if (!patient) {
      return res.status(404).json({ error: "Patient not found" });
    }

    res.status(200).json({
      message: "Patient updated successfully",
      patient,
    });
  } catch (err) {
    logger.error({ error: err.message }, "Update patient error");
    res.status(500).json({ error: "Failed to update patient" });
  }
});

/**
 * DELETE /patients/:id
 * Delete patient (soft delete)
 */
router.delete("/:id", checkPermission("patients:delete"), async (req, res) => {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospital;

    const success = await patientService.deletePatient(id, hospitalId);
    if (!success) {
      return res.status(404).json({ error: "Patient not found" });
    }

    res.status(200).json({ message: "Patient deleted successfully" });
  } catch (err) {
    logger.error({ error: err.message }, "Delete patient error");
    res.status(500).json({ error: "Failed to delete patient" });
  }
});

/**
 * GET /patients/:id/dpi
 * Get patient DPI (Dossier Patient Informatisé)
 */
router.get("/:id/dpi", checkPermission("dpi:read"), async (req, res) => {
  try {
    const { id } = req.params;
    const hospitalId = req.user.hospital;

    const dpi = await medicalRecordsService.getPatientDPI(id, hospitalId);

    res.status(200).json({
      dpi,
    });
  } catch (err) {
    logger.error({ error: err.message }, "Get patient DPI error");
    res.status(500).json({ error: "Failed to get patient DPI" });
  }
});

/**
 * GET /patients/:id/dmp
 * Get patient DMP (Dossier Médical Partagé) - shared across hospitals
 */
router.get("/:id/dmp", checkPermission("dpi:read"), async (req, res) => {
  try {
    const { id } = req.params;
    // DMP fetches from all hospitals (future implementation)

    res.status(200).json({
      message: "Get patient DMP endpoint (Phase 3)",
    });
  } catch (err) {
    logger.error({ error: err.message }, "Get patient DMP error");
    res.status(500).json({ error: "Failed to get patient DMP" });
  }
});

/**
 * POST /patients/:id/allergies
 * Add allergy to patient
 */
router.post(
  "/:id/allergies",
  checkPermission("dpi:update"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { substance, severity, reaction, notes } = req.body;

      const allergy = await medicalRecordsService.addAllergy(
        id,
        { substance, severity, reaction, notes },
        req.user.userId,
      );

      res.status(201).json({
        message: "Allergy added",
        allergy,
      });
    } catch (err) {
      logger.error({ error: err.message }, "Add allergy error");
      res.status(500).json({ error: "Failed to add allergy" });
    }
  },
);

/**
 * GET /patients/:id/allergies
 * Get patient allergies
 */
router.get("/:id/allergies", checkPermission("dpi:read"), async (req, res) => {
  try {
    const { id } = req.params;

    const allergies = await medicalRecordsService.getPatientAllergies(id);

    res.status(200).json({ allergies });
  } catch (err) {
    logger.error({ error: err.message }, "Get allergies error");
    res.status(500).json({ error: "Failed to get allergies" });
  }
});

/**
 * POST /patients/:id/conditions
 * Add medical condition to patient
 */
router.post(
  "/:id/conditions",
  checkPermission("dpi:update"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { cim10Code, conditionName, status, notes } = req.body;

      const condition = await medicalRecordsService.addCondition(
        id,
        { cim10Code, conditionName, status, notes },
        req.user.userId,
      );

      res.status(201).json({
        message: "Condition added",
        condition,
      });
    } catch (err) {
      logger.error({ error: err.message }, "Add condition error");
      res.status(500).json({ error: "Failed to add condition" });
    }
  },
);

/**
 * GET /patients/:id/conditions
 * Get patient medical conditions
 */
router.get("/:id/conditions", checkPermission("dpi:read"), async (req, res) => {
  try {
    const { id } = req.params;

    const conditions = await medicalRecordsService.getPatientConditions(id);

    res.status(200).json({ conditions });
  } catch (err) {
    logger.error({ error: err.message }, "Get conditions error");
    res.status(500).json({ error: "Failed to get conditions" });
  }
});

/**
 * POST /patients/:id/vital-signs
 * Record vital signs
 */
router.post(
  "/:id/vital-signs",
  checkPermission("dpi:update"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const vitalsData = req.body;

      const vitals = await medicalRecordsService.recordVitalSigns(
        id,
        vitalsData,
        req.user.userId,
      );

      res.status(201).json({
        message: "Vital signs recorded",
        vitals,
      });
    } catch (err) {
      logger.error({ error: err.message }, "Record vital signs error");
      res.status(500).json({ error: "Failed to record vital signs" });
    }
  },
);

/**
 * GET /patients/:id/vital-signs
 * Get patient vital signs
 */
router.get(
  "/:id/vital-signs",
  checkPermission("dpi:read"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { limit = 10 } = req.query;

      const vitals = await medicalRecordsService.getRecentVitalSigns(
        id,
        parseInt(limit),
      );

      res.status(200).json({ vitals });
    } catch (err) {
      logger.error({ error: err.message }, "Get vital signs error");
      res.status(500).json({ error: "Failed to get vital signs" });
    }
  },
);

module.exports = router;
