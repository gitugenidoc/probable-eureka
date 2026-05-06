/**
 * Billing Service
 * Handles invoice generation, payment tracking, insurance claims, refunds
 * Integrates with consultations and prescriptions
 */

const logger = require("pino")();
const { v4: uuidv4 } = require("uuid");

let db = null;
let redis = null;
let kafkaProducer = null;

/**
 * Initialize billing service
 */
const initialize = (database, redisClient, producer) => {
  db = database;
  redis = redisClient;
  kafkaProducer = producer;
};

/**
 * Create invoice from consultation
 * Generates invoice based on consultation details, prescriptions, and procedures
 */
const createInvoiceFromConsultation = async (
  hospitalId,
  consultationId,
  items = [],
) => {
  const invoiceId = uuidv4();
  const invoiceDate = new Date();
  const dueDate = new Date(invoiceDate.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days

  try {
    // Get consultation details
    const consultationQuery = `
      SELECT c.*, p.first_name, p.last_name, p.patient_id,
             u.first_name as doctor_first_name, u.last_name as doctor_last_name
      FROM encounters c
      JOIN patients p ON c.patient_id = p.id
      JOIN users u ON c.doctor_id = u.id
      WHERE c.id = $1 AND c.hospital_id = $2
    `;
    const consultResult = await db.query(consultationQuery, [
      consultationId,
      hospitalId,
    ]);

    if (consultResult.rows.length === 0) {
      throw new Error("Consultation not found");
    }

    const consultation = consultResult.rows[0];

    // Build line items
    let lineItems = [];
    let totalAmount = 0;

    // Add consultation fee
    const consultationFee = 300; // Standard consultation fee (MAD)
    lineItems.push({
      description: "Medical Consultation",
      quantity: 1,
      unitPrice: consultationFee,
      amount: consultationFee,
      category: "consultation",
    });
    totalAmount += consultationFee;

    // Add procedures if any
    if (items && items.length > 0) {
      items.forEach((item) => {
        const itemAmount = item.quantity * item.unitPrice;
        lineItems.push({
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          amount: itemAmount,
          category: item.category || "procedure",
        });
        totalAmount += itemAmount;
      });
    }

    // Get prescriptions for consultation to add pharmacy fees
    const prescriptionQuery = `
      SELECT COUNT(*) as prescription_count FROM prescriptions
      WHERE encounter_id = $1 AND hospital_id = $2
    `;
    const prescResult = await db.query(prescriptionQuery, [
      consultationId,
      hospitalId,
    ]);

    const prescriptionCount = prescResult.rows[0].prescription_count || 0;
    if (prescriptionCount > 0) {
      const pharmacyFee = prescriptionCount * 50; // 50 MAD per prescription
      lineItems.push({
        description: `Pharmacy Service (${prescriptionCount} prescriptions)`,
        quantity: prescriptionCount,
        unitPrice: 50,
        amount: pharmacyFee,
        category: "pharmacy",
      });
      totalAmount += pharmacyFee;
    }

    // Calculate taxes and total
    const taxRate = 0.1; // 10% VAT
    const taxAmount = Math.round(totalAmount * taxRate);
    const finalAmount = totalAmount + taxAmount;

    // Create invoice
    const invoiceInsert = `
      INSERT INTO invoices (
        id, hospital_id, patient_id, consultation_id, encounter_date,
        issue_date, due_date, status, payment_method,
        subtotal, tax_amount, total_amount, currency, notes, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING *
    `;

    const invoiceResult = await db.query(invoiceInsert, [
      invoiceId,
      hospitalId,
      consultation.patient_id,
      consultationId,
      consultation.consultation_date,
      invoiceDate,
      dueDate,
      "draft", // initial status
      null, // payment method null until paid
      totalAmount,
      taxAmount,
      finalAmount,
      "MAD", // Moroccan Dirham
      `Invoice for consultation with Dr. ${consultation.doctor_first_name} ${consultation.doctor_last_name}`,
      new Date(),
    ]);

    const invoice = invoiceResult.rows[0];

    // Create invoice line items
    for (const item of lineItems) {
      const itemId = uuidv4();
      const itemInsert = `
        INSERT INTO invoice_items (
          id, invoice_id, description, quantity, unit_price, amount, category, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `;
      await db.query(itemInsert, [
        itemId,
        invoiceId,
        item.description,
        item.quantity,
        item.unitPrice,
        item.amount,
        item.category,
        new Date(),
      ]);
    }

    // Publish event
    if (kafkaProducer) {
      await kafkaProducer.send({
        topic: "billing-events",
        messages: [
          {
            key: invoiceId,
            value: JSON.stringify({
              event: "invoice_created",
              invoiceId,
              hospitalId,
              patientId: consultation.patient_id,
              consultationId,
              amount: finalAmount,
              timestamp: new Date().toISOString(),
            }),
          },
        ],
      });
    }

    logger.info(
      {
        invoiceId,
        consultationId,
        patientId: consultation.patient_id,
        amount: finalAmount,
      },
      "Invoice created",
    );

    return invoice;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to create invoice");
    throw err;
  }
};

/**
 * Get invoice by ID
 */
const getInvoiceById = async (hospitalId, invoiceId) => {
  const cacheKey = `invoice:${invoiceId}`;
  if (redis) {
    const cached = await redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  const query = `
    SELECT i.*, 
           p.first_name as patient_first_name, p.last_name as patient_last_name,
           p.email as patient_email, p.phone as patient_phone,
           h.name as hospital_name
    FROM invoices i
    JOIN patients p ON i.patient_id = p.id
    JOIN hospitals h ON i.hospital_id = h.id
    WHERE i.id = $1 AND i.hospital_id = $2
  `;

  try {
    const result = await db.query(query, [invoiceId, hospitalId]);

    if (result.rows.length === 0) {
      throw new Error("Invoice not found");
    }

    const invoice = result.rows[0];

    // Get line items
    const itemsQuery = `
      SELECT * FROM invoice_items WHERE invoice_id = $1 ORDER BY created_at
    `;
    const itemsResult = await db.query(itemsQuery, [invoiceId]);
    invoice.items = itemsResult.rows;

    // Cache for 1 hour
    if (redis) {
      await redis.setex(cacheKey, 3600, JSON.stringify(invoice));
    }

    return invoice;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get invoice");
    throw err;
  }
};

/**
 * Get patient invoices
 */
const getPatientInvoices = async (
  hospitalId,
  patientId,
  status = null,
  limit = 50,
  offset = 0,
) => {
  let query = `
    SELECT i.*, COUNT(ii.id) as item_count
    FROM invoices i
    LEFT JOIN invoice_items ii ON i.id = ii.invoice_id
    WHERE i.patient_id = $1 AND i.hospital_id = $2
  `;

  const params = [patientId, hospitalId];
  let paramIndex = 3;

  if (status) {
    query += ` AND i.status = $${paramIndex}`;
    params.push(status);
    paramIndex++;
  }

  query += ` GROUP BY i.id ORDER BY i.issue_date DESC LIMIT $${paramIndex} OFFSET $${
    paramIndex + 1
  }`;
  params.push(limit, offset);

  try {
    const result = await db.query(query, params);
    logger.info(
      { patientId, hospitalId, count: result.rows.length },
      "Patient invoices retrieved",
    );
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get patient invoices");
    throw err;
  }
};

/**
 * Record payment for invoice
 */
const recordPayment = async (
  hospitalId,
  invoiceId,
  paymentMethod,
  amount,
  referenceNumber,
) => {
  try {
    // Get invoice
    const invoiceQuery = `
      SELECT * FROM invoices WHERE id = $1 AND hospital_id = $2
    `;
    const invoiceResult = await db.query(invoiceQuery, [invoiceId, hospitalId]);

    if (invoiceResult.rows.length === 0) {
      throw new Error("Invoice not found");
    }

    const invoice = invoiceResult.rows[0];

    if (amount > invoice.total_amount) {
      throw new Error("Payment amount exceeds invoice total");
    }

    const paymentId = uuidv4();
    const paymentDate = new Date();

    // Record payment
    const paymentInsert = `
      INSERT INTO payments (
        id, invoice_id, amount, payment_method, reference_number,
        payment_date, status, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;

    const paymentResult = await db.query(paymentInsert, [
      paymentId,
      invoiceId,
      amount,
      paymentMethod,
      referenceNumber,
      paymentDate,
      "completed",
      new Date(),
    ]);

    // Update invoice status
    const isPaid = amount >= invoice.total_amount;
    const invoiceStatus = isPaid ? "paid" : "partial";

    const updateInvoice = `
      UPDATE invoices 
      SET status = $1, payment_method = $2, updated_at = $3
      WHERE id = $4
    `;
    await db.query(updateInvoice, [
      invoiceStatus,
      paymentMethod,
      new Date(),
      invoiceId,
    ]);

    // Publish payment event
    if (kafkaProducer) {
      await kafkaProducer.send({
        topic: "billing-events",
        messages: [
          {
            key: invoiceId,
            value: JSON.stringify({
              event: "payment_recorded",
              paymentId,
              invoiceId,
              hospitalId,
              amount,
              paymentMethod,
              timestamp: new Date().toISOString(),
            }),
          },
        ],
      });
    }

    logger.info(
      { paymentId, invoiceId, amount, paymentMethod },
      "Payment recorded",
    );

    return paymentResult.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to record payment");
    throw err;
  }
};

/**
 * Process refund
 */
const processRefund = async (hospitalId, invoiceId, amount, reason) => {
  try {
    const invoiceQuery = `
      SELECT * FROM invoices WHERE id = $1 AND hospital_id = $2 AND status IN ('paid', 'partial')
    `;
    const invoiceResult = await db.query(invoiceQuery, [invoiceId, hospitalId]);

    if (invoiceResult.rows.length === 0) {
      throw new Error("Invoice not found or not eligible for refund");
    }

    const invoice = invoiceResult.rows[0];

    if (amount > invoice.total_amount) {
      throw new Error("Refund amount exceeds invoice total");
    }

    const refundId = uuidv4();
    const refundDate = new Date();

    // Record refund
    const refundInsert = `
      INSERT INTO refunds (
        id, invoice_id, amount, reason, refund_date, status, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;

    const refundResult = await db.query(refundInsert, [
      refundId,
      invoiceId,
      amount,
      reason,
      refundDate,
      "pending",
      new Date(),
    ]);

    // Update invoice status
    const newStatus =
      amount >= invoice.total_amount ? "refunded" : "partial_refund";
    const updateInvoice = `
      UPDATE invoices SET status = $1, updated_at = $2 WHERE id = $3
    `;
    await db.query(updateInvoice, [newStatus, new Date(), invoiceId]);

    // Publish refund event
    if (kafkaProducer) {
      await kafkaProducer.send({
        topic: "billing-events",
        messages: [
          {
            key: invoiceId,
            value: JSON.stringify({
              event: "refund_initiated",
              refundId,
              invoiceId,
              hospitalId,
              amount,
              reason,
              timestamp: new Date().toISOString(),
            }),
          },
        ],
      });
    }

    logger.info({ refundId, invoiceId, amount, reason }, "Refund processed");

    return refundResult.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to process refund");
    throw err;
  }
};

/**
 * Get billing statistics
 */
const getBillingStats = async (hospitalId, startDate, endDate) => {
  try {
    const query = `
      SELECT 
        COUNT(DISTINCT i.id) as total_invoices,
        COUNT(DISTINCT CASE WHEN i.status = 'paid' THEN i.id END) as paid_invoices,
        COUNT(DISTINCT CASE WHEN i.status = 'partial' THEN i.id END) as partial_invoices,
        COUNT(DISTINCT CASE WHEN i.status = 'draft' THEN i.id END) as draft_invoices,
        SUM(i.total_amount) as total_revenue,
        SUM(CASE WHEN i.status = 'paid' THEN i.total_amount ELSE 0 END) as paid_amount,
        AVG(i.total_amount) as average_invoice_amount,
        MAX(i.total_amount) as highest_invoice_amount
      FROM invoices i
      WHERE i.hospital_id = $1 
        AND i.issue_date >= $2 
        AND i.issue_date <= $3
    `;

    const result = await db.query(query, [hospitalId, startDate, endDate]);
    return result.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get billing stats");
    throw err;
  }
};

/**
 * Generate insurance claim
 */
const generateInsuranceClaim = async (
  hospitalId,
  invoiceId,
  insuranceProvider,
  insurancePolicy,
) => {
  try {
    const invoice = await getInvoiceById(hospitalId, invoiceId);
    if (!invoice) {
      throw new Error("Invoice not found");
    }

    const claimId = uuidv4();
    const claimDate = new Date();

    const claimInsert = `
      INSERT INTO insurance_claims (
        id, invoice_id, insurance_provider, policy_number, claim_amount,
        claim_date, status, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;

    const claimResult = await db.query(claimInsert, [
      claimId,
      invoiceId,
      insuranceProvider,
      insurancePolicy,
      invoice.total_amount,
      claimDate,
      "submitted",
      new Date(),
    ]);

    // Publish claim event
    if (kafkaProducer) {
      await kafkaProducer.send({
        topic: "billing-events",
        messages: [
          {
            key: claimId,
            value: JSON.stringify({
              event: "insurance_claim_created",
              claimId,
              invoiceId,
              hospitalId,
              insuranceProvider,
              amount: invoice.total_amount,
              timestamp: new Date().toISOString(),
            }),
          },
        ],
      });
    }

    logger.info(
      { claimId, invoiceId, insuranceProvider },
      "Insurance claim generated",
    );

    return claimResult.rows[0];
  } catch (err) {
    logger.error({ error: err.message }, "Failed to generate insurance claim");
    throw err;
  }
};

/**
 * Get invoice summary report
 */
const getInvoiceSummary = async (hospitalId, limit = 50, offset = 0) => {
  const query = `
    SELECT 
      i.id, i.patient_id, i.issue_date, i.due_date, i.status,
      i.subtotal, i.tax_amount, i.total_amount,
      p.first_name, p.last_name, p.phone,
      COUNT(DISTINCT ii.id) as item_count
    FROM invoices i
    JOIN patients p ON i.patient_id = p.id
    LEFT JOIN invoice_items ii ON i.id = ii.invoice_id
    WHERE i.hospital_id = $1
    GROUP BY i.id, p.id
    ORDER BY i.issue_date DESC
    LIMIT $2 OFFSET $3
  `;

  try {
    const result = await db.query(query, [hospitalId, limit, offset]);
    return result.rows;
  } catch (err) {
    logger.error({ error: err.message }, "Failed to get invoice summary");
    throw err;
  }
};

module.exports = {
  initialize,
  createInvoiceFromConsultation,
  getInvoiceById,
  getPatientInvoices,
  recordPayment,
  processRefund,
  getBillingStats,
  generateInsuranceClaim,
  getInvoiceSummary,
};
