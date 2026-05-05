/**
 * Appointments Routes - Gestion des rendez-vous
 */

const express = require("express");
const router = express.Router();
const db = require("../db");
const {
  checkPermission,
  authenticateToken,
} = require("../middleware/auth-middleware");

/**
 * POST /appointments
 * Créer un rendez-vous
 */
router.post(
  "/",
  authenticateToken,
  checkPermission("appointments:create"),
  async (req, res) => {
    try {
      const { practitionerId, startTime, endTime, reason } = req.body;
      const patientId = req.user.userId;

      if (!practitionerId || !startTime) {
        return res
          .status(400)
          .json({ error: "practitionerId and startTime required" });
      }

      const appointmentId = `APT-${Date.now()}`;
      const result = await db.query(
        `INSERT INTO appointments (id, patient_id, practitioner_id, start_time, end_time, reason, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'proposed')
       RETURNING *`,
        [appointmentId, patientId, practitionerId, startTime, endTime, reason],
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /appointments
 * Récupérer les rendez-vous
 */
router.get("/", authenticateToken, async (req, res) => {
  try {
    const { patientId, practitionerId, status } = req.query;
    let query = "SELECT * FROM appointments WHERE 1=1";
    const params = [];

    if (patientId) {
      query += ` AND patient_id = $${params.length + 1}`;
      params.push(patientId);
    }

    if (practitionerId) {
      query += ` AND practitioner_id = $${params.length + 1}`;
      params.push(practitionerId);
    }

    if (status) {
      query += ` AND status = $${params.length + 1}`;
      params.push(status);
    }

    query += " ORDER BY start_time DESC LIMIT 100";

    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /appointments/:id
 * Récupérer un rendez-vous spécifique
 */
router.get("/:id", authenticateToken, async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM appointments WHERE id = $1", [
      req.params.id,
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Appointment not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * PUT /appointments/:id
 * Mettre à jour un rendez-vous
 */
router.put(
  "/:id",
  authenticateToken,
  checkPermission("appointments:update"),
  async (req, res) => {
    try {
      const { status, startTime, endTime } = req.body;

      let query = "UPDATE appointments SET ";
      const params = [];
      const updates = [];

      if (status) {
        updates.push(`status = $${params.length + 1}`);
        params.push(status);
      }

      if (startTime) {
        updates.push(`start_time = $${params.length + 1}`);
        params.push(startTime);
      }

      if (endTime) {
        updates.push(`end_time = $${params.length + 1}`);
        params.push(endTime);
      }

      if (updates.length === 0) {
        return res.status(400).json({ error: "No fields to update" });
      }

      query += updates.join(", ");
      query += ` WHERE id = $${params.length + 1} RETURNING *`;
      params.push(req.params.id);

      const result = await db.query(query, params);

      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Appointment not found" });
      }

      res.json(result.rows[0]);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * DELETE /appointments/:id
 * Annuler un rendez-vous
 */
router.delete(
  "/:id",
  authenticateToken,
  checkPermission("appointments:cancel"),
  async (req, res) => {
    try {
      const result = await db.query(
        "UPDATE appointments SET status = $1 WHERE id = $2 RETURNING *",
        ["cancelled", req.params.id],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Appointment not found" });
      }

      res.json({ success: true, appointment: result.rows[0] });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

module.exports = router;
