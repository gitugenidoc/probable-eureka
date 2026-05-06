/**
 * Prescriptions Routes - Gestion des prescriptions
 */

const express = require("express");
const router = express.Router();
const db = require("../db");
const {
  checkPermission,
  authenticateToken,
} = require("../middleware/auth-middleware");

/**
 * POST /prescriptions
 * Créer une prescription
 */
router.post(
  "/",
  authenticateToken,
  checkPermission("prescriptions:create"),
  async (req, res) => {
    try {
      const {
        patientId,
        medicationName,
        dosage,
        frequency,
        quantity,
        validityEnd,
        reason,
      } = req.body;

      const prescriberId = req.user.userId;
      const prescriptionId = `RX-${Date.now()}`;

      const result = await db.query(
        `INSERT INTO prescriptions (id, patient_id, prescriber_id, medication_name, dosage, frequency, quantity, validity_end, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active')
       RETURNING *`,
        [
          prescriptionId,
          patientId,
          prescriberId,
          medicationName,
          dosage,
          frequency,
          quantity,
          validityEnd,
        ],
      );

      const prescription = result.rows[0];

      // Ajouter à la DMP
      await db.query(
        `UPDATE dmp SET data = jsonb_set(data, '{medications, -1}', $1)
       WHERE patient_id = $2`,
        [
          JSON.stringify({
            id: prescriptionId,
            medication: medicationName,
            dosage,
            frequency,
            prescriber: req.user.email,
            date: new Date().toISOString(),
            reason,
          }),
          patientId,
        ],
      );

      res.status(201).json(prescription);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /prescriptions
 * Récupérer les prescriptions
 */
router.get("/", authenticateToken, async (req, res) => {
  try {
    const { patientId, status } = req.query;
    let query = "SELECT * FROM prescriptions WHERE 1=1";
    const params = [];

    if (patientId) {
      query += ` AND patient_id = $${params.length + 1}`;
      params.push(patientId);
    }

    if (status) {
      query += ` AND status = $${params.length + 1}`;
      params.push(status);
    }

    query += " ORDER BY prescribed_date DESC LIMIT 100";

    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /prescriptions/:id
 * Récupérer une prescription
 */
router.get("/:id", authenticateToken, async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM prescriptions WHERE id = $1", [
      req.params.id,
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Prescription not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /prescriptions/:id/dispense
 * Dispenser une prescription (pharmacist)
 */
router.post(
  "/:id/dispense",
  authenticateToken,
  checkPermission("prescriptions:dispense"),
  async (req, res) => {
    try {
      const { batchNumber, expiryDate, quantity } = req.body;

      const result = await db.query(
        `UPDATE prescriptions 
       SET status = 'dispensed', updated_at = NOW()
       WHERE id = $1 AND status = 'active'
       RETURNING *`,
        [req.params.id],
      );

      if (result.rows.length === 0) {
        return res
          .status(404)
          .json({ error: "Prescription not found or already dispensed" });
      }

      res.json({
        success: true,
        prescription: result.rows[0],
        dispensedAt: new Date(),
        batchNumber,
        expiryDate,
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * POST /prescriptions/:id/refill
 * Renouveler une prescription
 */
router.post(
  "/:id/refill",
  authenticateToken,
  checkPermission("prescriptions:create"),
  async (req, res) => {
    try {
      // Récupérer la prescription originale
      const originalResult = await db.query(
        "SELECT * FROM prescriptions WHERE id = $1",
        [req.params.id],
      );

      if (originalResult.rows.length === 0) {
        return res.status(404).json({ error: "Prescription not found" });
      }

      const original = originalResult.rows[0];
      const newPrescriptionId = `RX-${Date.now()}`;

      // Créer une nouvelle prescription
      const result = await db.query(
        `INSERT INTO prescriptions (id, patient_id, prescriber_id, medication_name, dosage, frequency, quantity, validity_end, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active')
       RETURNING *`,
        [
          newPrescriptionId,
          original.patient_id,
          req.user.userId,
          original.medication_name,
          original.dosage,
          original.frequency,
          original.quantity,
          new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 jours
        ],
      );

      res.status(201).json({
        success: true,
        originalPrescriptionId: req.params.id,
        newPrescription: result.rows[0],
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /prescriptions/:id/download
 * Télécharger une prescription (PDF)
 */
router.get("/:id/download", authenticateToken, async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM prescriptions WHERE id = $1", [
      req.params.id,
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Prescription not found" });
    }

    const prescription = result.rows[0];

    // Pour maintenant, renvoyer un JSON. En production, générer un PDF
    res.json({
      id: prescription.id,
      medication: prescription.medication_name,
      dosage: prescription.dosage,
      frequency: prescription.frequency,
      quantity: prescription.quantity,
      prescribedDate: prescription.prescribed_date,
      validityEnd: prescription.validity_end,
      status: prescription.status,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
