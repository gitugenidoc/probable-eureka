const express = require("express");
const Joi = require("joi");
const logger = require("pino")();

const consultationService = require("../lib/consultation-service");

const router = express.Router();

/**
 * Middleware: Verify user has permission
 */
const checkPermission = (requiredPermission) => (req, res, next) => {
  const { user } = req;
  
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  
  // Basic role checking
  if (user.role === 'admin') return next();
  
  if (requiredPermission === 'create_consultation' && ['doctor'].includes(user.role)) return next();
  if (requiredPermission === 'read_consultation' && ['doctor', 'nurse', 'staff'].includes(user.role)) return next();
  if (requiredPermission === 'prescribe_medication' && ['doctor'].includes(user.role)) return next();
  
  return res.status(403).json({ error: "Forbidden: Insufficient permissions" });
};

// Validations
const encounterSchema = Joi.object({
  patientId: Joi.string().uuid().required(),
  encounterType: Joi.string().valid('outpatient', 'inpatient', 'emergency', 'telemedicine').default('outpatient'),
  reasonForVisit: Joi.string().allow('', null),
  chiefComplaint: Joi.string().allow('', null),
  findings: Joi.object().optional(),
  vitalSigns: Joi.object({
    temperature: Joi.number().optional(),
    systolicBp: Joi.number().optional(),
    diastolicBp: Joi.number().optional(),
    heartRate: Joi.number().optional(),
    respiratoryRate: Joi.number().optional(),
    weight: Joi.number().optional(),
    height: Joi.number().optional(),
    oxygenSaturation: Joi.number().optional()
  }).optional(),
  assessmentPlan: Joi.string().allow('', null),
  diagnosisCodes: Joi.array().items(
    Joi.object({
      code: Joi.string().required(),
      system: Joi.string().default('icd-10'),
      description: Joi.string().required()
    })
  ).optional()
});

const updateEncounterSchema = Joi.object({
  reasonForVisit: Joi.string().optional(),
  chiefComplaint: Joi.string().optional(),
  findings: Joi.object().optional(),
  vitalSigns: Joi.object().optional(),
  assessmentPlan: Joi.string().optional(),
  diagnosisCodes: Joi.array().optional(),
  notes: Joi.string().optional(),
  status: Joi.string().valid('planned', 'in_progress', 'completed').optional()
});

const prescriptionSchema = Joi.object({
  medicationId: Joi.string().uuid().optional(),
  medicationName: Joi.string().required(), // Minimal requirement if no ID
  dosageValue: Joi.number().required(),
  dosageUnit: Joi.string().required(),
  frequency: Joi.string().required(),
  routeOfAdministration: Joi.string().required(),
  durationDays: Joi.number().integer().min(1).required(),
  quantity: Joi.number().integer().min(1).required(),
  instructions: Joi.string().allow('', null)
});

// POST /api/consultations
router.post("/", checkPermission('create_consultation'), async (req, res) => {
  try {
    const { error, value } = encounterSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const tenantId = req.user.tenantId;
    const doctorId = req.user.userId;

    const encounter = await consultationService.startEncounter(tenantId, value.patientId, doctorId, value);
    res.status(201).json({ message: "Consultation started", encounter });
  } catch (err) {
    logger.error({ err }, "Failed to start consultation");
    res.status(500).json({ error: "Failed to start consultation" });
  }
});

// GET /api/consultations/patient/:patientId
router.get("/patient/:patientId", checkPermission('read_consultation'), async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const encounters = await consultationService.getPatientEncounters(tenantId, req.params.patientId);
    res.json({ encounters });
  } catch (err) {
    logger.error({ err }, "Failed to fetch patient encounters");
    res.status(500).json({ error: "Failed to fetch encounters" });
  }
});

// GET /api/consultations/doctor
router.get("/doctor", checkPermission('create_consultation'), async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const doctorId = req.user.userId;
    const { date } = req.query; // optional YYYY-MM-DD
    
    const encounters = await consultationService.getDoctorEncounters(tenantId, doctorId, date);
    res.json({ encounters });
  } catch (err) {
    logger.error({ err }, "Failed to fetch doctor encounters");
    res.status(500).json({ error: "Failed to fetch encounters" });
  }
});

// GET /api/consultations/:id
router.get("/:id", checkPermission('read_consultation'), async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const encounter = await consultationService.getEncounterById(tenantId, req.params.id);
    
    if (!encounter) {
      return res.status(404).json({ error: "Consultation not found" });
    }
    
    res.json({ encounter });
  } catch (err) {
    logger.error({ err }, "Failed to fetch consultation");
    res.status(500).json({ error: "Internal server error" });
  }
});

// PUT /api/consultations/:id
router.put("/:id", checkPermission('create_consultation'), async (req, res) => {
  try {
    const { error, value } = updateEncounterSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const tenantId = req.user.tenantId;
    const doctorId = req.user.userId;

    const encounter = await consultationService.updateEncounter(tenantId, req.params.id, doctorId, value);
    
    res.json({ message: "Consultation updated", encounter });
  } catch (err) {
    logger.error({ err }, "Failed to update consultation");
    
    if (err.message.includes("Cannot modify a completed encounter")) {
      return res.status(400).json({ error: err.message });
    }
    if (err.message.includes("Encounter") && err.message.includes("not found")) {
      return res.status(404).json({ error: "Consultation not found or unauthorized" });
    }
    
    res.status(500).json({ error: "Failed to update consultation" });
  }
});

// POST /api/consultations/:id/prescriptions
router.post("/:id/prescriptions", checkPermission('prescribe_medication'), async (req, res) => {
  try {
    const { error, value } = prescriptionSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const tenantId = req.user.tenantId;
    const doctorId = req.user.userId;

    const prescription = await consultationService.addPrescription(tenantId, req.params.id, doctorId, value);
    res.status(201).json({ message: "Prescription added", prescription });
  } catch (err) {
    logger.error({ err }, "Failed to add prescription");
    
    if (err.message.includes("completed encounter")) {
      return res.status(400).json({ error: err.message });
    }
    
    res.status(500).json({ error: "Failed to add prescription" });
  }
});

// POST /api/consultations/:id/complete
router.post("/:id/complete", checkPermission('create_consultation'), async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const doctorId = req.user.userId;

    const encounter = await consultationService.updateEncounter(tenantId, req.params.id, doctorId, { status: 'completed' });
    
    res.json({ message: "Consultation completed", encounter });
  } catch (err) {
    logger.error({ err }, "Failed to complete consultation");
    
    if (err.message.includes("completed encounter")) {
      return res.status(400).json({ error: err.message });
    }
    if (err.message.includes("Encounter") && err.message.includes("not found")) {
      return res.status(404).json({ error: "Consultation not found or unauthorized" });
    }
    
    res.status(500).json({ error: "Failed to complete consultation" });
  }
});

module.exports = router;
