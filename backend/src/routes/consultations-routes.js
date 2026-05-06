/**
 * Consultations Routes - Enregistrement et gestion des consultations
 */

const express = require("express");
const router = express.Router();
const db = require("../db");
const {
  checkPermission,
  authenticateToken,
} = require("../middleware/auth-middleware");

/**
 * POST /consultations
 * Enregistrer une consultation
 */
router.post(
  "/",
  authenticateToken,
  checkPermission("consultations:create"),
  async (req, res) => {
    try {
      const {
        patientId,
        appointmentId,
        diagnosis,
        findings,
        assessment,
        plan,
        specialty,
        vitalSigns,
        prescriptions,
      } = req.body;

      const practitionerId = req.user.userId;
      const consultationId = `CONS-${Date.now()}`;

      // Créer la consultation
      const result = await db.query(
        `INSERT INTO consultations (id, patient_id, practitioner_id, appointment_id, diagnosis, findings, assessment, plan, specialty, consultation_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
       RETURNING *`,
        [
          consultationId,
          patientId,
          practitionerId,
          appointmentId,
          diagnosis,
          findings,
          assessment,
          plan,
          specialty,
        ],
      );

      const consultation = result.rows[0];

      // Ajouter à la DMP
      if (diagnosis || findings) {
        await db.query(
          `UPDATE dmp SET data = jsonb_set(data, '{consultations, -1}', $1)
         WHERE patient_id = $2`,
          [
            JSON.stringify({
              id: consultationId,
              date: new Date().toISOString(),
              doctor: req.user.email,
              specialty,
              diagnosis,
              findings,
            }),
            patientId,
          ],
        );
      }

      // Marquer le rendez-vous comme complété
      if (appointmentId) {
        await db.query("UPDATE appointments SET status = $1 WHERE id = $2", [
          "completed",
          appointmentId,
        ]);
      }

      res.status(201).json(consultation);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /consultations
 * Récupérer les consultations
 */
router.get("/", authenticateToken, async (req, res) => {
  try {
    const { patientId, practitionerId, status } = req.query;
    let query = "SELECT * FROM consultations WHERE 1=1";
    const params = [];

    if (patientId) {
      query += ` AND patient_id = $${params.length + 1}`;
      params.push(patientId);
    }

    if (practitionerId) {
      query += ` AND practitioner_id = $${params.length + 1}`;
      params.push(practitionerId);
    }

    query += " ORDER BY consultation_date DESC LIMIT 100";

    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /consultations/:id
 * Récupérer une consultation
 */
router.get("/:id", authenticateToken, async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM consultations WHERE id = $1", [
      req.params.id,
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Consultation not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * PUT /consultations/:id
 * Mettre à jour une consultation
 */
router.put(
  "/:id",
  authenticateToken,
  checkPermission("consultations:update"),
  async (req, res) => {
    try {
      const { diagnosis, findings, assessment, plan } = req.body;

      let query = "UPDATE consultations SET ";
      const params = [];
      const updates = [];

      if (diagnosis) {
        updates.push(`diagnosis = $${params.length + 1}`);
        params.push(diagnosis);
      }

      if (findings) {
        updates.push(`findings = $${params.length + 1}`);
        params.push(findings);
      }

      if (assessment) {
        updates.push(`assessment = $${params.length + 1}`);
        params.push(assessment);
      }

      if (plan) {
        updates.push(`plan = $${params.length + 1}`);
        params.push(plan);
      }

      updates.push(`updated_at = NOW()`);

      query += updates.join(", ");
      query += ` WHERE id = $${params.length + 1} RETURNING *`;
      params.push(req.params.id);

      const result = await db.query(query, params);

      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Consultation not found" });
      }

      res.json(result.rows[0]);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

module.exports = router;
