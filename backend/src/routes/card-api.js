/**
 * Card Routes - Scanner GeniDoc & validation
 * NFC/QR code reading et patient data access
 */

const express = require("express");
const router = express.Router();
const db = require("../db");
const crypto = require("crypto");
const { checkPermission } = require("../middleware/auth");

/**
 * POST /api/card/scan
 * Scan et validate la carte GeniDoc
 */
router.post("/scan", async (req, res) => {
  try {
    const { cardId, cardData } = req.body;

    if (!cardId) {
      return res.status(400).json({ error: "cardId required" });
    }

    // Récupérer les infos de la carte depuis la BD
    const result = await db.query(
      `SELECT * FROM genidoc_cards WHERE card_id = $1 AND status = 'active'`,
      [cardId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Card not found or inactive" });
    }

    const card = result.rows[0];

    // Vérifier si la carte est valide (date expiration)
    if (new Date(card.expiry_date) < new Date()) {
      return res.status(403).json({ error: "Card expired" });
    }

    // Récupérer les données du patient
    const patientResult = await db.query(
      "SELECT * FROM users WHERE id = $1 AND user_type = $2",
      [card.patient_id, "patient"],
    );

    if (patientResult.rows.length === 0) {
      return res.status(404).json({ error: "Patient not found" });
    }

    const patient = patientResult.rows[0];

    // Enregistrer le scan
    await db.query(
      `INSERT INTO card_scans (card_id, patient_id, scanned_at, ip_address)
       VALUES ($1, $2, NOW(), $3)`,
      [cardId, card.patient_id, req.ip],
    );

    res.json({
      success: true,
      card: {
        cardId: card.card_id,
        issueDate: card.issue_date,
        expiryDate: card.expiry_date,
        status: card.status,
      },
      patient: {
        id: patient.id,
        firstName: patient.first_name,
        lastName: patient.last_name,
        email: patient.email,
        phone: patient.phone,
      },
      redirectUrl: `/dmp-dashboard.html?patientId=${patient.id}`,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/card/activate
 * Activer une carte GeniDoc (nouveau patient)
 */
router.post(
  "/activate",
  checkPermission("cards:activate"),
  async (req, res) => {
    try {
      const { patientId, cardNumber } = req.body;

      if (!patientId || !cardNumber) {
        return res
          .status(400)
          .json({ error: "patientId and cardNumber required" });
      }

      // Vérifier que le patient existe
      const patientCheck = await db.query(
        "SELECT id FROM users WHERE id = $1 AND user_type = $2",
        [patientId, "patient"],
      );

      if (patientCheck.rows.length === 0) {
        return res.status(404).json({ error: "Patient not found" });
      }

      const cardId = `GHCARD-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
      const issueDate = new Date();
      const expiryDate = new Date(
        issueDate.getFullYear() + 5,
        issueDate.getMonth(),
        issueDate.getDate(),
      );

      const result = await db.query(
        `INSERT INTO genidoc_cards (card_id, patient_id, card_number, issue_date, expiry_date, status, created_at)
       VALUES ($1, $2, $3, $4, $5, 'active', NOW())
       RETURNING *`,
        [cardId, patientId, cardNumber, issueDate, expiryDate],
      );

      const card = result.rows[0];

      res.status(201).json({
        success: true,
        message: "Card activated",
        card: {
          cardId: card.card_id,
          cardNumber: card.card_number,
          issueDate: card.issue_date,
          expiryDate: card.expiry_date,
          status: card.status,
        },
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /api/card/history
 * Historique des scans
 */
router.get("/history", checkPermission("cards:read"), async (req, res) => {
  try {
    const userId = req.user.userId;

    const result = await db.query(
      `SELECT cs.*, u.email as scanned_by_email
       FROM card_scans cs
       LEFT JOIN users u ON cs.scanned_by = u.id
       WHERE cs.patient_id = (SELECT id FROM users WHERE id = $1)
       ORDER BY cs.scanned_at DESC
       LIMIT 50`,
      [userId],
    );

    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/card/:cardId
 * Récupérer les infos d'une carte
 */
router.get("/:cardId", async (req, res) => {
  try {
    const result = await db.query(
      `SELECT * FROM genidoc_cards WHERE card_id = $1`,
      [req.params.cardId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Card not found" });
    }

    const card = result.rows[0];
    res.json(card);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/card/:cardId/deactivate
 * Désactiver une carte
 */
router.post(
  "/:cardId/deactivate",
  checkPermission("cards:manage"),
  async (req, res) => {
    try {
      const result = await db.query(
        `UPDATE genidoc_cards SET status = 'deactivated' WHERE card_id = $1 RETURNING *`,
        [req.params.cardId],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Card not found" });
      }

      res.json({
        success: true,
        message: "Card deactivated",
        card: result.rows[0],
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

module.exports = router;
