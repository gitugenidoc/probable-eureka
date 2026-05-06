/**
 * Billing & Invoicing Routes
 * Handles invoice creation, payment recording, refunds, and insurance claims
 */

const express = require("express");
const router = express.Router();
const { v4: uuidv4 } = require("uuid");
const { authenticateToken } = require("../middleware/auth");
const { checkPermission } = require("../middleware/permission-checker");
const billingService = require("../lib/billing-service");

/**
 * POST /api/billing/invoices
 * Create invoice from consultation
 * Required: hospitalId, consultationId
 * Optional: items (procedures/services)
 */
router.post(
  "/invoices",
  authenticateToken,
  checkPermission("billing:create"),
  async (req, res) => {
    try {
      const { hospitalId, consultationId, items } = req.body;

      if (!hospitalId || !consultationId) {
        return res.status(400).json({
          error: "Missing required fields: hospitalId, consultationId",
        });
      }

      const invoice = await billingService.createInvoiceFromConsultation(
        hospitalId,
        consultationId,
        items || [],
      );

      res.status(201).json({
        success: true,
        invoice,
        message: "Invoice created successfully",
      });
    } catch (error) {
      res.status(500).json({
        error: error.message || "Failed to create invoice",
      });
    }
  },
);

/**
 * GET /api/billing/invoices/:invoiceId
 * Get invoice by ID with line items
 */
router.get(
  "/invoices/:invoiceId",
  authenticateToken,
  checkPermission("billing:read"),
  async (req, res) => {
    try {
      const { invoiceId } = req.params;
      const { hospitalId } = req.query;

      if (!hospitalId) {
        return res.status(400).json({ error: "Missing hospitalId" });
      }

      const invoice = await billingService.getInvoiceById(
        hospitalId,
        invoiceId,
      );

      res.status(200).json({
        success: true,
        invoice,
      });
    } catch (error) {
      res.status(404).json({
        error: error.message || "Invoice not found",
      });
    }
  },
);

/**
 * GET /api/billing/patients/:patientId/invoices
 * Get all invoices for patient
 * Query params: status (optional), limit, offset
 */
router.get(
  "/patients/:patientId/invoices",
  authenticateToken,
  checkPermission("billing:read"),
  async (req, res) => {
    try {
      const { patientId } = req.params;
      const { hospitalId, status, limit = 50, offset = 0 } = req.query;

      if (!hospitalId) {
        return res.status(400).json({ error: "Missing hospitalId" });
      }

      const invoices = await billingService.getPatientInvoices(
        hospitalId,
        patientId,
        status || null,
        parseInt(limit),
        parseInt(offset),
      );

      res.status(200).json({
        success: true,
        invoices,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          count: invoices.length,
        },
      });
    } catch (error) {
      res.status(500).json({
        error: error.message || "Failed to retrieve invoices",
      });
    }
  },
);

/**
 * POST /api/billing/invoices/:invoiceId/payments
 * Record payment for invoice
 * Required: paymentMethod, amount, referenceNumber
 */
router.post(
  "/invoices/:invoiceId/payments",
  authenticateToken,
  checkPermission("billing:update"),
  async (req, res) => {
    try {
      const { invoiceId } = req.params;
      const { hospitalId, paymentMethod, amount, referenceNumber } = req.body;

      if (!hospitalId || !paymentMethod || !amount) {
        return res.status(400).json({
          error: "Missing required fields: hospitalId, paymentMethod, amount",
        });
      }

      if (amount <= 0) {
        return res.status(400).json({ error: "Amount must be greater than 0" });
      }

      const payment = await billingService.recordPayment(
        hospitalId,
        invoiceId,
        paymentMethod,
        amount,
        referenceNumber || `PAY-${uuidv4()}`,
      );

      res.status(201).json({
        success: true,
        payment,
        message: "Payment recorded successfully",
      });
    } catch (error) {
      res.status(500).json({
        error: error.message || "Failed to record payment",
      });
    }
  },
);

/**
 * POST /api/billing/invoices/:invoiceId/refunds
 * Process refund for invoice
 * Required: amount, reason
 */
router.post(
  "/invoices/:invoiceId/refunds",
  authenticateToken,
  checkPermission("billing:update"),
  async (req, res) => {
    try {
      const { invoiceId } = req.params;
      const { hospitalId, amount, reason } = req.body;

      if (!hospitalId || !amount || !reason) {
        return res.status(400).json({
          error: "Missing required fields: hospitalId, amount, reason",
        });
      }

      if (amount <= 0) {
        return res.status(400).json({ error: "Amount must be greater than 0" });
      }

      const refund = await billingService.processRefund(
        hospitalId,
        invoiceId,
        amount,
        reason,
      );

      res.status(201).json({
        success: true,
        refund,
        message: "Refund processed successfully",
      });
    } catch (error) {
      res.status(500).json({
        error: error.message || "Failed to process refund",
      });
    }
  },
);

/**
 * GET /api/billing/statistics
 * Get billing statistics for date range
 * Query params: hospitalId, startDate, endDate
 */
router.get(
  "/statistics",
  authenticateToken,
  checkPermission("billing:read"),
  async (req, res) => {
    try {
      const { hospitalId, startDate, endDate } = req.query;

      if (!hospitalId || !startDate || !endDate) {
        return res.status(400).json({
          error:
            "Missing required query params: hospitalId, startDate, endDate",
        });
      }

      const stats = await billingService.getBillingStats(
        hospitalId,
        new Date(startDate),
        new Date(endDate),
      );

      res.status(200).json({
        success: true,
        statistics: stats,
      });
    } catch (error) {
      res.status(500).json({
        error: error.message || "Failed to retrieve statistics",
      });
    }
  },
);

/**
 * POST /api/billing/invoices/:invoiceId/insurance-claims
 * Generate insurance claim for invoice
 * Required: insuranceProvider, insurancePolicy
 */
router.post(
  "/invoices/:invoiceId/insurance-claims",
  authenticateToken,
  checkPermission("billing:create"),
  async (req, res) => {
    try {
      const { invoiceId } = req.params;
      const { hospitalId, insuranceProvider, insurancePolicy } = req.body;

      if (!hospitalId || !insuranceProvider || !insurancePolicy) {
        return res.status(400).json({
          error:
            "Missing required fields: hospitalId, insuranceProvider, insurancePolicy",
        });
      }

      const claim = await billingService.generateInsuranceClaim(
        hospitalId,
        invoiceId,
        insuranceProvider,
        insurancePolicy,
      );

      res.status(201).json({
        success: true,
        claim,
        message: "Insurance claim generated successfully",
      });
    } catch (error) {
      res.status(500).json({
        error: error.message || "Failed to generate insurance claim",
      });
    }
  },
);

/**
 * GET /api/billing/invoices
 * Get all invoices summary (paginated)
 * Query params: hospitalId, limit, offset
 */
router.get(
  "/invoices",
  authenticateToken,
  checkPermission("billing:read"),
  async (req, res) => {
    try {
      const { hospitalId, limit = 50, offset = 0 } = req.query;

      if (!hospitalId) {
        return res.status(400).json({ error: "Missing hospitalId" });
      }

      const invoices = await billingService.getInvoiceSummary(
        hospitalId,
        parseInt(limit),
        parseInt(offset),
      );

      res.status(200).json({
        success: true,
        invoices,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          count: invoices.length,
        },
      });
    } catch (error) {
      res.status(500).json({
        error: error.message || "Failed to retrieve invoices",
      });
    }
  },
);

/**
 * GET /api/billing/invoices/:invoiceId/export
 * Export invoice as PDF
 */
router.get(
  "/invoices/:invoiceId/export",
  authenticateToken,
  checkPermission("billing:read"),
  async (req, res) => {
    try {
      const { invoiceId } = req.params;
      const { hospitalId, format = "pdf" } = req.query;

      if (!hospitalId) {
        return res.status(400).json({ error: "Missing hospitalId" });
      }

      const invoice = await billingService.getInvoiceById(
        hospitalId,
        invoiceId,
      );

      if (format === "pdf") {
        // For now, return JSON with export data
        // In production, use a PDF generation library like pdfkit
        res.status(200).json({
          success: true,
          export: {
            format: "pdf",
            invoice,
            exportDate: new Date().toISOString(),
            message: "Use PDF generation library to generate actual PDF",
          },
        });
      } else if (format === "csv") {
        res.status(200).json({
          success: true,
          export: {
            format: "csv",
            invoice,
            exportDate: new Date().toISOString(),
          },
        });
      } else {
        res.status(400).json({ error: "Unsupported format. Use pdf or csv" });
      }
    } catch (error) {
      res.status(500).json({
        error: error.message || "Failed to export invoice",
      });
    }
  },
);

module.exports = router;
