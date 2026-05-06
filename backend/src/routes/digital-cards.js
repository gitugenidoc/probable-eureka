const express = require("express");
const router = express.Router();
const digitalCardService = require("../lib/digital-card-service");
const { checkPermission } = require("../middleware/permission-checker");
const logger = require("../logger");

/**
 * POST /api/digital-cards
 * Create new digital card for patient
 */
router.post("/", checkPermission("digital_card:create"), async (req, res) => {
  try {
    const { patientId, cardType = "standard" } = req.body;
    const hospitalId = req.user.hospitalId;

    if (!patientId) {
      return res.status(400).json({ error: "patientId is required" });
    }

    const result = await digitalCardService.createDigitalCard(
      hospitalId,
      patientId,
      cardType,
    );

    res.json(result);
  } catch (error) {
    logger.error(`Error creating digital card: ${error.message}`);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/digital-cards/:cardId
 * Get digital card by ID
 */
router.get(
  "/:cardId",
  checkPermission("digital_card:read"),
  async (req, res) => {
    try {
      const { cardId } = req.params;
      const hospitalId = req.user.hospitalId;

      const card = await digitalCardService.getDigitalCardById(
        hospitalId,
        cardId,
      );

      res.json({
        success: true,
        card,
      });
    } catch (error) {
      logger.error(`Error retrieving digital card: ${error.message}`);
      res.status(404).json({ error: error.message });
    }
  },
);

/**
 * GET /api/digital-cards/patient/:patientId
 * Get patient's current digital card
 */
router.get(
  "/patient/:patientId",
  checkPermission("digital_card:read"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      const hospitalId = req.user.hospitalId;

      const card = await digitalCardService.getPatientCard(
        hospitalId,
        patientId,
      );

      if (!card) {
        return res.status(404).json({ error: "No active card found" });
      }

      res.json({
        success: true,
        card,
      });
    } catch (error) {
      logger.error(`Error retrieving patient card: ${error.message}`);
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /api/digital-cards/patient/:patientId/history
 * Get patient's card history
 */
router.get(
  "/patient/:patientId/history",
  checkPermission("digital_card:read"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      const hospitalId = req.user.hospitalId;
      const limit = Math.min(parseInt(req.query.limit) || 10, 50);
      const offset = parseInt(req.query.offset) || 0;

      const history = await digitalCardService.getPatientCardHistory(
        hospitalId,
        patientId,
        limit,
        offset,
      );

      res.json({
        success: true,
        ...history,
      });
    } catch (error) {
      logger.error(`Error retrieving card history: ${error.message}`);
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * POST /api/digital-cards/:cardId/revoke
 * Revoke digital card
 */
router.post(
  "/:cardId/revoke",
  checkPermission("digital_card:delete"),
  async (req, res) => {
    try {
      const { cardId } = req.params;
      const { reason } = req.body;
      const hospitalId = req.user.hospitalId;

      const result = await digitalCardService.revokeCard(
        hospitalId,
        cardId,
        reason,
      );

      res.json(result);
    } catch (error) {
      logger.error(`Error revoking card: ${error.message}`);
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * POST /api/digital-cards/:patientId/replace
 * Generate replacement card
 */
router.post(
  "/:patientId/replace",
  checkPermission("digital_card:create"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      const { reason = "Replacement requested" } = req.body;
      const hospitalId = req.user.hospitalId;

      const result = await digitalCardService.generateReplacementCard(
        hospitalId,
        patientId,
        reason,
      );

      res.json(result);
    } catch (error) {
      logger.error(`Error generating replacement card: ${error.message}`);
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * GET /api/digital-cards/:cardId/export
 * Export card as PDF
 */
router.get(
  "/:cardId/export",
  checkPermission("digital_card:read"),
  async (req, res) => {
    try {
      const { cardId } = req.params;
      const hospitalId = req.user.hospitalId;

      const data = await digitalCardService.exportCardAsPDF(hospitalId, cardId);

      // Return data for PDF generation on client
      res.json({
        success: true,
        data,
        message: "Ready for PDF export",
      });
    } catch (error) {
      logger.error(`Error exporting card: ${error.message}`);
      res.status(500).json({ error: error.message });
    }
  },
);

/**
 * POST /api/digital-cards/scan/qrcode
 * Scan QR code and retrieve card data
 */
router.post("/scan/qrcode", async (req, res) => {
  try {
    const { qrCodeData } = req.body;

    if (!qrCodeData) {
      return res.status(400).json({ error: "qrCodeData is required" });
    }

    const result = await digitalCardService.scanCardByQRCode(qrCodeData);

    res.json(result);
  } catch (error) {
    logger.error(`Error scanning QR code: ${error.message}`);
    res.status(400).json({ error: error.message });
  }
});

/**
 * POST /api/digital-cards/scan/nfc
 * Scan NFC and retrieve card data
 * In real implementation, NFC data would come from device
 */
router.post("/scan/nfc", async (req, res) => {
  try {
    const { nfcData } = req.body;

    if (!nfcData || !nfcData.cardId) {
      return res.status(400).json({ error: "nfcData with cardId is required" });
    }

    // For NFC scans, we just need to retrieve the card by ID
    const hospitalId = req.user?.hospitalId || nfcData.hospitalId;
    const card = await digitalCardService.getDigitalCardById(
      hospitalId,
      nfcData.cardId,
    );

    res.json({
      success: true,
      card,
      scanType: "NFC",
      message: "Card scanned via NFC successfully",
    });
  } catch (error) {
    logger.error(`Error scanning NFC: ${error.message}`);
    res.status(400).json({ error: error.message });
  }
});

/**
 * GET /api/digital-cards/statistics
 * Get card statistics
 */
router.get(
  "/statistics",
  checkPermission("digital_card:read"),
  async (req, res) => {
    try {
      const hospitalId = req.user.hospitalId;
      const startDate = req.query.startDate
        ? new Date(req.query.startDate)
        : new Date(new Date().setMonth(new Date().getMonth() - 1));
      const endDate = req.query.endDate
        ? new Date(req.query.endDate)
        : new Date();

      const stats = await digitalCardService.getCardStatistics(
        hospitalId,
        startDate,
        endDate,
      );

      res.json({
        success: true,
        ...stats,
      });
    } catch (error) {
      logger.error(`Error getting card statistics: ${error.message}`);
      res.status(500).json({ error: error.message });
    }
  },
);

module.exports = router;
