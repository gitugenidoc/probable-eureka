const db = require("../db");
const logger = require("../logger");
const crypto = require("crypto");
const QRCode = require("qrcode");

/**
 * Digital Card Service
 * Manages patient digital health cards (QR code + NFC)
 * Enables quick access to patient info without authentication
 */
class DigitalCardService {
  constructor() {
    this.cardCache = new Map();
    this.nfcDataCache = new Map();
  }

  /**
   * Initialize service with database connection
   */
  async initialize(database, redis) {
    this.db = database;
    this.redis = redis;
    logger.info("Digital Card Service initialized");
  }

  /**
   * Generate unique card ID (UUID-based with patient ID)
   */
  generateCardId(patientId) {
    const hash = crypto
      .createHash("sha256")
      .update(`${patientId}-${Date.now()}`)
      .digest("hex");
    return `CARD-${patientId}-${hash.substring(0, 12)}`.toUpperCase();
  }

  /**
   * Create digital card for patient
   */
  async createDigitalCard(hospitalId, patientId, cardType = "standard") {
    try {
      logger.info(`Creating digital card for patient ${patientId}`);

      // Get patient info
      const patientQuery = `
        SELECT id, first_name, last_name, date_of_birth, gender, blood_type, 
               phone, email, address, insurance_provider, insurance_policy_number
        FROM patients
        WHERE id = $1 AND hospital_id = $2
      `;
      const patientResult = await this.db.query(patientQuery, [
        patientId,
        hospitalId,
      ]);

      if (patientResult.rows.length === 0) {
        throw new Error("Patient not found");
      }

      const patient = patientResult.rows[0];
      const cardId = this.generateCardId(patientId);
      const issuedAt = new Date();
      const expiresAt = new Date();
      expiresAt.setFullYear(expiresAt.getFullYear() + 5); // 5 year validity

      // Prepare card data
      const cardData = {
        cardId,
        patientId,
        hospitalId,
        firstName: patient.first_name,
        lastName: patient.last_name,
        dateOfBirth: patient.date_of_birth,
        gender: patient.gender,
        bloodType: patient.blood_type,
        phone: patient.phone,
        email: patient.email,
        address: patient.address,
        insuranceProvider: patient.insurance_provider,
        insurancePolicyNumber: patient.insurance_policy_number,
        issuedAt,
        expiresAt,
        cardType,
      };

      // Generate QR code data (JSON stringify limited to essential fields)
      const qrData = {
        cid: cardId,
        pid: patientId,
        hid: hospitalId,
        fn: patient.first_name,
        ln: patient.last_name,
        dob: patient.date_of_birth,
        bt: patient.blood_type,
        exp: expiresAt.toISOString(),
      };

      // Generate QR code image (PNG)
      const qrCodeImage = await QRCode.toDataURL(JSON.stringify(qrData), {
        errorCorrectionLevel: "H",
        type: "image/png",
        width: 300,
        margin: 2,
      });

      // Generate NFC data (NFC standard format)
      const nfcData = this.generateNFCData(cardData);

      // Store in database
      const insertQuery = `
        INSERT INTO digital_cards (
          card_id, patient_id, hospital_id, card_type, qr_code_image,
          nfc_data, issued_at, expires_at, is_active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *
      `;

      const result = await this.db.query(insertQuery, [
        cardId,
        patientId,
        hospitalId,
        cardType,
        qrCodeImage,
        JSON.stringify(nfcData),
        issuedAt,
        expiresAt,
        true,
      ]);

      logger.info(`Digital card created: ${cardId}`);

      return {
        success: true,
        card: {
          cardId: result.rows[0].card_id,
          patientId: result.rows[0].patient_id,
          cardType: result.rows[0].card_type,
          qrCode: result.rows[0].qr_code_image,
          nfcData,
          issuedAt: result.rows[0].issued_at,
          expiresAt: result.rows[0].expires_at,
          isActive: result.rows[0].is_active,
        },
      };
    } catch (error) {
      logger.error(`Error creating digital card: ${error.message}`);
      throw error;
    }
  }

  /**
   * Generate NFC data format
   * NDEF (NFC Data Exchange Format) compliant
   */
  generateNFCData(cardData) {
    return {
      // NDEF Header
      version: "1.0",
      type: "PATIENT_CARD",
      protocol: "NDEF",

      // Essential Medical Data
      cardId: cardData.cardId,
      patientId: cardData.patientId,
      hospitalId: cardData.hospitalId,
      firstName: cardData.firstName,
      lastName: cardData.lastName,
      dateOfBirth: cardData.dateOfBirth,
      gender: cardData.gender,
      bloodType: cardData.bloodType,

      // Emergency Contact
      phone: cardData.phone,
      email: cardData.email,

      // Insurance
      insuranceProvider: cardData.insuranceProvider,
      insurancePolicyNumber: cardData.insurancePolicyNumber,

      // Validity
      issuedAt: cardData.issuedAt,
      expiresAt: cardData.expiresAt,

      // Access URLs
      patientPortalUrl: `https://genidochayat.example.com/patient/${cardData.patientId}/card/${cardData.cardId}`,
      apiEndpoint: `https://api.genidochayat.example.com/cards/${cardData.cardId}`,
    };
  }

  /**
   * Get digital card by ID
   */
  async getDigitalCardById(hospitalId, cardId) {
    try {
      // Check cache first
      const cacheKey = `card:${cardId}`;
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      const query = `
        SELECT * FROM digital_cards
        WHERE card_id = $1 AND hospital_id = $2 AND is_active = true
      `;

      const result = await this.db.query(query, [cardId, hospitalId]);

      if (result.rows.length === 0) {
        throw new Error("Card not found or inactive");
      }

      const card = result.rows[0];
      const cardResponse = {
        cardId: card.card_id,
        patientId: card.patient_id,
        cardType: card.card_type,
        qrCode: card.qr_code_image,
        nfcData: JSON.parse(card.nfc_data),
        issuedAt: card.issued_at,
        expiresAt: card.expires_at,
        isActive: card.is_active,
      };

      // Cache for 24 hours
      await this.redis.setex(cacheKey, 86400, JSON.stringify(cardResponse));

      return cardResponse;
    } catch (error) {
      logger.error(`Error retrieving digital card: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get patient's digital card
   */
  async getPatientCard(hospitalId, patientId) {
    try {
      const query = `
        SELECT * FROM digital_cards
        WHERE patient_id = $1 AND hospital_id = $2 AND is_active = true
        ORDER BY issued_at DESC
        LIMIT 1
      `;

      const result = await this.db.query(query, [patientId, hospitalId]);

      if (result.rows.length === 0) {
        return null;
      }

      const card = result.rows[0];
      return {
        cardId: card.card_id,
        patientId: card.patient_id,
        cardType: card.card_type,
        qrCode: card.qr_code_image,
        nfcData: JSON.parse(card.nfc_data),
        issuedAt: card.issued_at,
        expiresAt: card.expires_at,
        isActive: card.is_active,
      };
    } catch (error) {
      logger.error(`Error retrieving patient card: ${error.message}`);
      throw error;
    }
  }

  /**
   * List patient's all cards (history)
   */
  async getPatientCardHistory(hospitalId, patientId, limit = 10, offset = 0) {
    try {
      const query = `
        SELECT card_id, card_type, issued_at, expires_at, is_active
        FROM digital_cards
        WHERE patient_id = $1 AND hospital_id = $2
        ORDER BY issued_at DESC
        LIMIT $3 OFFSET $4
      `;

      const result = await this.db.query(query, [
        patientId,
        hospitalId,
        limit,
        offset,
      ]);

      const countQuery = `
        SELECT COUNT(*) as total FROM digital_cards
        WHERE patient_id = $1 AND hospital_id = $2
      `;
      const countResult = await this.db.query(countQuery, [
        patientId,
        hospitalId,
      ]);

      return {
        cards: result.rows.map((row) => ({
          cardId: row.card_id,
          cardType: row.card_type,
          issuedAt: row.issued_at,
          expiresAt: row.expires_at,
          isActive: row.is_active,
        })),
        total: parseInt(countResult.rows[0].total),
        limit,
        offset,
      };
    } catch (error) {
      logger.error(`Error retrieving card history: ${error.message}`);
      throw error;
    }
  }

  /**
   * Revoke digital card
   */
  async revokeCard(hospitalId, cardId, reason = "Requested by user") {
    try {
      logger.info(`Revoking card ${cardId}, reason: ${reason}`);

      const query = `
        UPDATE digital_cards
        SET is_active = false, revoked_at = NOW(), revocation_reason = $1
        WHERE card_id = $2 AND hospital_id = $3
        RETURNING *
      `;

      const result = await this.db.query(query, [reason, cardId, hospitalId]);

      if (result.rows.length === 0) {
        throw new Error("Card not found");
      }

      // Clear cache
      await this.redis.del(`card:${cardId}`);

      return {
        success: true,
        message: "Card revoked successfully",
        revokedAt: result.rows[0].revoked_at,
      };
    } catch (error) {
      logger.error(`Error revoking card: ${error.message}`);
      throw error;
    }
  }

  /**
   * Generate replacement card (when expired or lost)
   */
  async generateReplacementCard(
    hospitalId,
    patientId,
    reason = "Replacement requested",
  ) {
    try {
      logger.info(`Generating replacement card for patient ${patientId}`);

      // Revoke old card
      const oldCardQuery = `
        SELECT card_id FROM digital_cards
        WHERE patient_id = $1 AND hospital_id = $2 AND is_active = true
        LIMIT 1
      `;
      const oldCardResult = await this.db.query(oldCardQuery, [
        patientId,
        hospitalId,
      ]);

      if (oldCardResult.rows.length > 0) {
        await this.revokeCard(
          hospitalId,
          oldCardResult.rows[0].card_id,
          reason,
        );
      }

      // Create new card
      return await this.createDigitalCard(hospitalId, patientId, "standard");
    } catch (error) {
      logger.error(`Error generating replacement card: ${error.message}`);
      throw error;
    }
  }

  /**
   * Export card as PDF (for printing)
   */
  async exportCardAsPDF(hospitalId, cardId) {
    try {
      const card = await this.getDigitalCardById(hospitalId, cardId);

      // Get patient details for PDF
      const patientQuery = `
        SELECT first_name, last_name, date_of_birth, gender, blood_type
        FROM patients WHERE id = $1
      `;
      const patientResult = await this.db.query(patientQuery, [card.patientId]);
      const patient = patientResult.rows[0];

      // PDF generation would be done by external service
      // This just returns the data to be formatted
      return {
        cardId: card.cardId,
        patientName: `${patient.first_name} ${patient.last_name}`,
        dateOfBirth: patient.date_of_birth,
        gender: patient.gender,
        bloodType: patient.blood_type,
        qrCode: card.qrCode,
        issuedAt: card.issuedAt,
        expiresAt: card.expiresAt,
        emergencyPhone: card.nfcData.phone,
        insuranceProvider: card.nfcData.insuranceProvider,
      };
    } catch (error) {
      logger.error(`Error exporting card as PDF: ${error.message}`);
      throw error;
    }
  }

  /**
   * Scan QR code and retrieve card data
   * Simulates NFC scan functionality
   */
  async scanCardByQRCode(qrCodeData) {
    try {
      // Parse QR code data
      const data = JSON.parse(qrCodeData);
      const { cid, hid } = data;

      // Get full card data
      const card = await this.getDigitalCardById(hid, cid);

      // Check if card is expired
      if (new Date(card.expiresAt) < new Date()) {
        throw new Error("Card is expired");
      }

      return {
        success: true,
        card,
        message: "Card scanned successfully",
      };
    } catch (error) {
      logger.error(`Error scanning QR code: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get statistics about digital cards
   */
  async getCardStatistics(hospitalId, startDate, endDate) {
    try {
      const query = `
        SELECT 
          COUNT(*) as total_cards,
          COUNT(CASE WHEN is_active = true THEN 1 END) as active_cards,
          COUNT(CASE WHEN is_active = false THEN 1 END) as revoked_cards,
          COUNT(CASE WHEN expires_at < NOW() THEN 1 END) as expired_cards,
          card_type,
          COUNT(*) as count
        FROM digital_cards
        WHERE hospital_id = $1 
          AND issued_at BETWEEN $2 AND $3
        GROUP BY card_type
      `;

      const result = await this.db.query(query, [
        hospitalId,
        startDate,
        endDate,
      ]);

      return {
        statistics: result.rows,
        period: {
          startDate,
          endDate,
        },
      };
    } catch (error) {
      logger.error(`Error getting card statistics: ${error.message}`);
      throw error;
    }
  }
}

module.exports = new DigitalCardService();
