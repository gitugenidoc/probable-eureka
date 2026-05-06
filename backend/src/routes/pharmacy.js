const express = require("express");
const logger = require("pino")();

const pharmacyService = require("../lib/pharmacy-service");

const router = express.Router();

/**
 * Middleware: Check permission
 */
const checkPermission = (requiredPermission) => (req, res, next) => {
  const { user } = req;

  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (user.role === "admin") return next();

  if (
    requiredPermission === "pharmacy:dispense" &&
    ["pharmacist", "admin"].includes(user.role)
  )
    return next();

  if (
    requiredPermission === "pharmacy:read" &&
    ["pharmacist", "nurse", "doctor", "admin"].includes(user.role)
  )
    return next();

  return res.status(403).json({ error: "Forbidden: Insufficient permissions" });
};

/**
 * POST /api/pharmacy/dispense
 * Dispense medication
 */
router.post(
  "/dispense",
  checkPermission("pharmacy:dispense"),
  async (req, res) => {
    try {
      const {
        prescriptionId,
        batchNumber,
        expiryDate,
        quantityDispensed,
        unitPrice,
        totalPrice,
        notes,
      } = req.body;

      // Validation
      if (!prescriptionId || !quantityDispensed || !unitPrice) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const hospitalId = req.user.hospitalId;
      const pharmacistId = req.user.userId;

      const dispensing = await pharmacyService.dispenseMedication(
        hospitalId,
        prescriptionId,
        pharmacistId,
        {
          batchNumber,
          expiryDate,
          quantityDispensed,
          unitPrice,
          totalPrice,
          notes,
        },
      );

      res.status(201).json({
        message: "Medication dispensed successfully",
        dispensing,
      });
    } catch (err) {
      logger.error({ err }, "Failed to dispense medication");

      if (err.message.includes("not found")) {
        return res.status(404).json({ error: err.message });
      }

      if (
        err.message.includes("Cannot dispense") ||
        err.message.includes("No refills")
      ) {
        return res.status(400).json({ error: err.message });
      }

      res.status(500).json({ error: "Failed to dispense medication" });
    }
  },
);

/**
 * GET /api/pharmacy/queue
 * Get pharmacy queue
 */
router.get("/queue", checkPermission("pharmacy:read"), async (req, res) => {
  try {
    const { limit = 50, offset = 0 } = req.query;
    const hospitalId = req.user.hospitalId;

    const queue = await pharmacyService.getPharmacyQueue(
      hospitalId,
      parseInt(limit),
      parseInt(offset),
    );

    res.json({
      queue,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: queue.length,
      },
    });
  } catch (err) {
    logger.error({ err }, "Failed to fetch pharmacy queue");
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * GET /api/pharmacy/dispensing/:prescriptionId
 * Get dispensing history for prescription
 */
router.get(
  "/dispensing/:prescriptionId",
  checkPermission("pharmacy:read"),
  async (req, res) => {
    try {
      const hospitalId = req.user.hospitalId;
      const prescriptionId = req.params.prescriptionId;

      const history = await pharmacyService.getDispensingHistory(
        hospitalId,
        prescriptionId,
      );

      res.json({ history });
    } catch (err) {
      logger.error({ err }, "Failed to fetch dispensing history");
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

/**
 * GET /api/pharmacy/inventory
 * Get medication inventory
 */
router.get("/inventory", checkPermission("pharmacy:read"), async (req, res) => {
  try {
    const { medicationId } = req.query;
    const hospitalId = req.user.hospitalId;

    const inventory = await pharmacyService.getMedicationInventory(
      hospitalId,
      medicationId,
    );

    res.json({ inventory });
  } catch (err) {
    logger.error({ err }, "Failed to fetch inventory");
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * GET /api/pharmacy/expired
 * Get expired medications
 */
router.get("/expired", checkPermission("pharmacy:read"), async (req, res) => {
  try {
    const hospitalId = req.user.hospitalId;

    const expired = await pharmacyService.getExpiredMedications(hospitalId);

    res.json({ expired });
  } catch (err) {
    logger.error({ err }, "Failed to fetch expired medications");
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * POST /api/pharmacy/expired/:dispensingId
 * Mark medication as expired
 */
router.post(
  "/expired/:dispensingId",
  checkPermission("pharmacy:dispense"),
  async (req, res) => {
    try {
      const hospitalId = req.user.hospitalId;
      const dispensingId = req.params.dispensingId;

      const result = await pharmacyService.markMedicationExpired(
        hospitalId,
        dispensingId,
      );

      res.json({
        message: "Medication marked as expired",
        dispensing: result,
      });
    } catch (err) {
      logger.error({ err }, "Failed to mark medication expired");
      res.status(500).json({ error: "Failed to mark medication expired" });
    }
  },
);

/**
 * GET /api/pharmacy/stats
 * Get pharmacy statistics
 */
router.get("/stats", checkPermission("pharmacy:read"), async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;
    const hospitalId = req.user.hospitalId;

    const stats = await pharmacyService.getPharmacyStats(
      hospitalId,
      dateFrom,
      dateTo,
    );

    res.json({ stats });
  } catch (err) {
    logger.error({ err }, "Failed to fetch pharmacy statistics");
    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
