/**
 * Practitioners Routes - Récupérer les médecins, disponibilités, spécialités
 */

const express = require("express");
const router = express.Router();
const db = require("../db");
const { authenticateToken } = require("../middleware/auth-middleware");

/**
 * GET /practitioners
 * Récupérer les praticiens (filtres optionnels)
 */
router.get("/", authenticateToken, async (req, res) => {
  try {
    const { specialty, organization, search } = req.query;
    let query = `
      SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.avatar_url,
             u.created_at, COUNT(a.id) as patient_count
      FROM users u
      LEFT JOIN appointments a ON u.id = a.practitioner_id
      WHERE u.user_type = 'doctor'
    `;
    const params = [];

    if (specialty) {
      query += ` AND u.id IN (
        SELECT DISTINCT practitioner_id FROM organizations 
        WHERE data->>'specialty' = $${params.length + 1}
      )`;
      params.push(specialty);
    }

    if (search) {
      query += ` AND (u.first_name ILIKE $${params.length + 1} OR u.last_name ILIKE $${params.length + 1})`;
      params.push(`%${search}%`);
      params.push(`%${search}%`);
    }

    query += ` GROUP BY u.id ORDER BY u.first_name, u.last_name`;

    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /practitioners/:id
 * Récupérer un praticien spécifique
 */
router.get("/:id", authenticateToken, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.avatar_url, u.created_at,
              COUNT(DISTINCT a.id) as patient_count,
              COUNT(DISTINCT c.id) as consultation_count
       FROM users u
       LEFT JOIN appointments a ON u.id = a.practitioner_id
       LEFT JOIN consultations c ON u.id = c.practitioner_id
       WHERE u.id = $1 AND u.user_type = 'doctor'
       GROUP BY u.id`,
      [req.params.id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Practitioner not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /practitioners/:id/availability
 * Récupérer les créneaux disponibles
 */
router.get("/:id/availability", authenticateToken, async (req, res) => {
  try {
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({ error: "date parameter required" });
    }

    // Récupérer les rendez-vous du jour
    const result = await db.query(
      `SELECT start_time, end_time FROM appointments
       WHERE practitioner_id = $1 AND DATE(start_time) = $2 AND status IN ('proposed', 'booked')
       ORDER BY start_time`,
      [req.params.id, date],
    );

    const bookedSlots = result.rows.map((r) => ({
      start: new Date(r.start_time),
      end: new Date(r.end_time),
    }));

    // Générer les créneaux disponibles (8h-18h, par 30min)
    const dayStart = new Date(`${date}T08:00:00`);
    const dayEnd = new Date(`${date}T18:00:00`);
    const slots = [];

    for (
      let time = dayStart;
      time < dayEnd;
      time.setMinutes(time.getMinutes() + 30)
    ) {
      const slotEnd = new Date(time.getTime() + 30 * 60000);

      // Vérifier si le créneau est libre
      const isBooked = bookedSlots.some(
        (b) =>
          (time >= b.start && time < b.end) ||
          (slotEnd > b.start && slotEnd <= b.end),
      );

      if (!isBooked) {
        slots.push({
          time: time.toLocaleTimeString("fr-FR", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          available: true,
        });
      }
    }

    res.json({ date, slots });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /practitioners/:id/schedule
 * Récupérer le planning d'un praticien
 */
router.get("/:id/schedule", authenticateToken, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let query = `
      SELECT id, patient_id, start_time, end_time, reason, status
      FROM appointments
      WHERE practitioner_id = $1
    `;
    const params = [req.params.id];

    if (startDate) {
      query += ` AND start_time >= $${params.length + 1}`;
      params.push(startDate);
    }

    if (endDate) {
      query += ` AND start_time <= $${params.length + 1}`;
      params.push(endDate);
    }

    query += " ORDER BY start_time ASC";

    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /practitioners/:id/statistics
 * Récupérer les statistiques d'un praticien
 */
router.get("/:id/statistics", authenticateToken, async (req, res) => {
  try {
    const practitionerId = req.params.id;

    // Total des patients
    const patientsResult = await db.query(
      "SELECT COUNT(DISTINCT patient_id) as total FROM appointments WHERE practitioner_id = $1",
      [practitionerId],
    );

    // Total des consultations
    const consultationsResult = await db.query(
      "SELECT COUNT(*) as total FROM consultations WHERE practitioner_id = $1",
      [practitionerId],
    );

    // Consultations ce mois
    const thisMonthResult = await db.query(
      `SELECT COUNT(*) as total FROM consultations 
       WHERE practitioner_id = $1 AND DATE_TRUNC('month', consultation_date) = DATE_TRUNC('month', NOW())`,
      [practitionerId],
    );

    res.json({
      totalPatients: patientsResult.rows[0].total,
      totalConsultations: consultationsResult.rows[0].total,
      consultationsThisMonth: thisMonthResult.rows[0].total,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
