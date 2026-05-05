/**
 * DMP Routes - Gestion du Dossier Médical Personnel
 * Endpoints pour accéder et modifier les données du DMP
 */

const express = require("express");
const router = express.Router();
const dmpService = require("../lib/dmp-service");
const { checkPermission } = require("../middleware/auth");

/**
 * GET /api/dmp/:patientId
 * Récupère le DMP complet d'un patient
 */
router.get("/:patientId", checkPermission("dmp:read"), async (req, res) => {
  try {
    const { patientId } = req.params;
    const practitionerId = req.user?.userId;

    const dmp = await dmpService.getDMP(patientId, practitionerId);
    res.json(dmp);
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

/**
 * POST /api/dmp/:patientId
 * Crée un DMP pour un patient
 */
router.post("/:patientId", checkPermission("dmp:create"), async (req, res) => {
  try {
    const { patientId } = req.params;
    const dmp = await dmpService.createDMP(patientId, req.body);
    res.status(201).json(dmp);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/dmp/:patientId/allergies
 * Ajoute une allergie au DMP
 */
router.post(
  "/:patientId/allergies",
  checkPermission("dmp:update"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      const allergy = await dmpService.addAllergy(patientId, req.body);
      res.status(201).json(allergy);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * POST /api/dmp/:patientId/medications
 * Ajoute un médicament au DMP
 */
router.post(
  "/:patientId/medications",
  checkPermission("dmp:update"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      const medication = await dmpService.addMedication(patientId, req.body);
      res.status(201).json(medication);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * POST /api/dmp/:patientId/consultations
 * Ajoute une consultation au DMP
 */
router.post(
  "/:patientId/consultations",
  checkPermission("dmp:update"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      const consultation = await dmpService.addConsultation(
        patientId,
        req.body,
      );
      res.status(201).json(consultation);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * POST /api/dmp/:patientId/examinations
 * Ajoute un examen/résultat au DMP
 */
router.post(
  "/:patientId/examinations",
  checkPermission("dmp:update"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      const exam = await dmpService.addExamination(patientId, req.body);
      res.status(201).json(exam);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * POST /api/dmp/:patientId/immunizations
 * Ajoute une vaccination au DMP
 */
router.post(
  "/:patientId/immunizations",
  checkPermission("dmp:update"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      const immunization = await dmpService.addImmunization(
        patientId,
        req.body,
      );
      res.status(201).json(immunization);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * POST /api/dmp/:patientId/documents
 * Ajoute un document au DMP
 */
router.post(
  "/:patientId/documents",
  checkPermission("dmp:update"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      const document = await dmpService.addDocument(patientId, req.body);
      res.status(201).json(document);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /api/dmp/:patientId/access-log
 * Récupère l'historique d'accès au DMP (Audit trail)
 */
router.get(
  "/:patientId/access-log",
  checkPermission("dmp:read"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      const logs = await dmpService.getAccessLog(patientId);
      res.json(logs);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /api/dmp/:patientId/search
 * Recherche dans le DMP
 */
router.get(
  "/:patientId/search",
  checkPermission("dmp:read"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      const { q } = req.query;

      if (!q) {
        return res.status(400).json({ error: "Search query required" });
      }

      const results = await dmpService.searchDMP(patientId, q);
      res.json(results);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /api/dmp/:patientId/export
 * Exporte le DMP en FHIR Bundle
 */
router.get(
  "/:patientId/export",
  checkPermission("dmp:read"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      const practitionerId = req.user?.userId;

      const bundle = await dmpService.exportAsFHIRBundle(
        patientId,
        practitionerId,
      );
      res.json(bundle);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * POST /api/dmp/:patientId/grant-access
 * Accorder l'accès au DMP à un médecin
 */
router.post(
  "/:patientId/grant-access",
  checkPermission("dmp:manage"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      const { practitionerId, specialties } = req.body;

      const permission = await dmpService.grantAccess(
        patientId,
        practitionerId,
        specialties,
      );
      res.status(201).json(permission);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * DELETE /api/dmp/:patientId/revoke-access/:practitionerId
 * Révoquer l'accès au DMP
 */
router.delete(
  "/:patientId/revoke-access/:practitionerId",
  checkPermission("dmp:manage"),
  async (req, res) => {
    try {
      const { patientId, practitionerId } = req.params;

      const result = await dmpService.revokeAccess(patientId, practitionerId);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

module.exports = router;
