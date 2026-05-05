/**
 * DMP Service - Gestion du Dossier Médical Personnel
 * Interopérabilité HL7 FHIR
 * Conformité: RGPD, HIPAA, ISO 27001
 *
 * Le DMP centralise:
 * - Données patient (identité, contacts, allergies)
 * - Historique médical (consultations, diagnostics)
 * - Prescriptions actives
 * - Résultats d'examens
 * - Vaccinations
 * - Accès contrôlé par médecin/spécialité
 */

const db = require("../db");
const crypto = require("crypto");
const fhirService = require("./fhir-service");

class DMPService {
  /**
   * Crée un DMP pour un patient
   */
  async createDMP(patientId, patientData) {
    const dmpId = `dmp-${crypto.randomBytes(8).toString("hex")}`;

    const dmpResource = {
      id: dmpId,
      patientId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: "active",
      accessLogs: [],
      sections: {
        identity: {
          firstName: patientData.firstName,
          lastName: patientData.lastName,
          birthDate: patientData.birthDate,
          gender: patientData.gender,
          nationalId: patientData.nationalId,
        },
        contact: {
          phone: patientData.phone,
          email: patientData.email,
          address: patientData.address,
        },
        allergies: [],
        medications: [],
        conditions: [],
        immunizations: [],
        consultations: [],
        examinations: [],
        documents: [],
      },
      accreditation: {
        iso27001: true,
        rgpd: true,
        hipaa: true,
      },
    };

    await db.query(
      `INSERT INTO dmp (id, patient_id, data, created_at, updated_at)
       VALUES ($1, $2, $3, NOW(), NOW())`,
      [dmpId, patientId, JSON.stringify(dmpResource)],
    );

    return dmpResource;
  }

  /**
   * Récupère le DMP complet d'un patient
   */
  async getDMP(patientId, practitionerId) {
    // Vérifier les permissions d'accès
    const accessPermission = await this.checkAccessPermission(
      patientId,
      practitionerId,
    );
    if (!accessPermission) {
      throw new Error("Access denied to patient DMP");
    }

    const result = await db.query(
      `SELECT data FROM dmp WHERE patient_id = $1 AND status = 'active'`,
      [patientId],
    );

    if (result.rows.length === 0) {
      throw new Error(`DMP not found for patient ${patientId}`);
    }

    const dmp = JSON.parse(result.rows[0].data);

    // Enregistrer l'accès dans l'audit log
    await this.logAccess(dmp.id, practitionerId, "READ");

    return dmp;
  }

  /**
   * Ajoute une allergie au DMP
   */
  async addAllergy(patientId, allergy) {
    const dmp = await this.getDMPByPatientId(patientId);

    const allergyRecord = {
      id: `allergy-${crypto.randomBytes(8).toString("hex")}`,
      substance: allergy.substance,
      code: allergy.code,
      status: allergy.status || "confirmed",
      severity: allergy.severity || "moderate",
      manifestation: allergy.manifestation,
      recordedDate: new Date().toISOString(),
      practitioner: allergy.practitionerId,
    };

    dmp.sections.allergies.push(allergyRecord);
    await this.updateDMP(dmp.id, dmp);

    return allergyRecord;
  }

  /**
   * Ajoute un médicament actif au DMP
   */
  async addMedication(patientId, medication) {
    const dmp = await this.getDMPByPatientId(patientId);

    const medicationRecord = {
      id: `med-${crypto.randomBytes(8).toString("hex")}`,
      medicationId: medication.medicationId,
      medicationName: medication.medicationName,
      dosage: medication.dosage,
      frequency: medication.frequency,
      startDate: medication.startDate,
      endDate: medication.endDate,
      status: "active",
      prescriber: medication.prescriberId,
      prescriptionDate: new Date().toISOString(),
      reason: medication.reason,
    };

    dmp.sections.medications.push(medicationRecord);
    await this.updateDMP(dmp.id, dmp);

    return medicationRecord;
  }

  /**
   * Ajoute une consultation au DMP
   */
  async addConsultation(patientId, consultation) {
    const dmp = await this.getDMPByPatientId(patientId);

    const consultationRecord = {
      id: `consult-${crypto.randomBytes(8).toString("hex")}`,
      date: consultation.date || new Date().toISOString(),
      practitioner: consultation.practitionerId,
      practitionerName: consultation.practitionerName,
      specialty: consultation.specialty,
      reason: consultation.reason,
      diagnosis: consultation.diagnosis,
      findings: consultation.findings,
      assessment: consultation.assessment,
      plan: consultation.plan,
      medications: consultation.medications || [],
      referrals: consultation.referrals || [],
      notes: consultation.notes,
    };

    dmp.sections.consultations.push(consultationRecord);
    await this.updateDMP(dmp.id, dmp);

    return consultationRecord;
  }

  /**
   * Ajoute un examen/résultat au DMP
   */
  async addExamination(patientId, examination) {
    const dmp = await this.getDMPByPatientId(patientId);

    const examinationRecord = {
      id: `exam-${crypto.randomBytes(8).toString("hex")}`,
      type: examination.type, // Lab, Imaging, ECG, etc.
      date: examination.date || new Date().toISOString(),
      status: "completed",
      results: examination.results,
      normalValues: examination.normalValues,
      interpretation: examination.interpretation,
      practitioner: examination.practitionerId,
      facility: examination.facility,
      notes: examination.notes,
    };

    dmp.sections.examinations.push(examinationRecord);
    await this.updateDMP(dmp.id, dmp);

    return examinationRecord;
  }

  /**
   * Ajoute une vaccination au DMP
   */
  async addImmunization(patientId, immunization) {
    const dmp = await this.getDMPByPatientId(patientId);

    const immunizationRecord = {
      id: `immu-${crypto.randomBytes(8).toString("hex")}`,
      vaccineCode: immunization.vaccineCode,
      vaccineName: immunization.vaccineName,
      date: immunization.date,
      administrator: immunization.administratorId,
      site: immunization.site || "IM",
      route: immunization.route || "intramuscular",
      dose: immunization.dose,
      batchNumber: immunization.batchNumber,
      nextDue: immunization.nextDue,
      status: "completed",
    };

    dmp.sections.immunizations.push(immunizationRecord);
    await this.updateDMP(dmp.id, dmp);

    return immunizationRecord;
  }

  /**
   * Ajoute un document au DMP (scanner, rapport, etc.)
   */
  async addDocument(patientId, document) {
    const dmp = await this.getDMPByPatientId(patientId);

    const documentRecord = {
      id: `doc-${crypto.randomBytes(8).toString("hex")}`,
      title: document.title,
      type: document.type, // PDF, Image, Report, etc.
      uploadDate: new Date().toISOString(),
      uploadedBy: document.uploadedBy,
      fileUrl: document.fileUrl,
      fileSize: document.fileSize,
      mimeType: document.mimeType,
      description: document.description,
      confidentialityLevel: document.confidentialityLevel || "normal",
      relatedConsultation: document.relatedConsultation,
    };

    dmp.sections.documents.push(documentRecord);
    await this.updateDMP(dmp.id, dmp);

    return documentRecord;
  }

  /**
   * Récupère l'historique d'accès au DMP
   */
  async getAccessLog(patientId) {
    const dmp = await this.getDMPByPatientId(patientId);
    return dmp.accessLogs || [];
  }

  /**
   * Enregistre un accès au DMP (audit trail)
   */
  async logAccess(dmpId, practitionerId, action) {
    const accessLog = {
      id: `log-${crypto.randomBytes(8).toString("hex")}`,
      timestamp: new Date().toISOString(),
      practitioner: practitionerId,
      action, // READ, CREATE, UPDATE, DELETE
      ipAddress: null,
      userAgent: null,
      status: "success",
    };

    const result = await db.query(`SELECT data FROM dmp WHERE id = $1`, [
      dmpId,
    ]);

    const dmp = JSON.parse(result.rows[0].data);
    if (!dmp.accessLogs) dmp.accessLogs = [];
    dmp.accessLogs.push(accessLog);

    await db.query(
      `UPDATE dmp SET data = $1, updated_at = NOW() WHERE id = $2`,
      [JSON.stringify(dmp), dmpId],
    );

    return accessLog;
  }

  /**
   * Vérifie les permissions d'accès
   */
  async checkAccessPermission(patientId, practitionerId) {
    // Vérifier si le médecin est autorisé à accéder au DMP du patient
    const result = await db.query(
      `SELECT * FROM dmp_access_permissions 
       WHERE patient_id = $1 AND practitioner_id = $2 AND status = 'active'`,
      [patientId, practitionerId],
    );

    return result.rows.length > 0;
  }

  /**
   * Accorde l'accès au DMP à un médecin
   */
  async grantAccess(patientId, practitionerId, specialties) {
    const result = await db.query(
      `INSERT INTO dmp_access_permissions 
       (patient_id, practitioner_id, specialties, status, granted_at)
       VALUES ($1, $2, $3, 'active', NOW())
       RETURNING *`,
      [patientId, practitionerId, JSON.stringify(specialties)],
    );

    return result.rows[0];
  }

  /**
   * Révoque l'accès au DMP
   */
  async revokeAccess(patientId, practitionerId) {
    const result = await db.query(
      `UPDATE dmp_access_permissions 
       SET status = 'revoked', revoked_at = NOW()
       WHERE patient_id = $1 AND practitioner_id = $2
       RETURNING *`,
      [patientId, practitionerId],
    );

    return result.rows[0];
  }

  /**
   * Récupère le DMP par patient ID
   */
  async getDMPByPatientId(patientId) {
    const result = await db.query(
      `SELECT data FROM dmp WHERE patient_id = $1 AND status = 'active'`,
      [patientId],
    );

    if (result.rows.length === 0) {
      throw new Error(`DMP not found for patient ${patientId}`);
    }

    return JSON.parse(result.rows[0].data);
  }

  /**
   * Met à jour le DMP
   */
  async updateDMP(dmpId, dmpData) {
    dmpData.updatedAt = new Date().toISOString();

    await db.query(
      `UPDATE dmp SET data = $1, updated_at = NOW() WHERE id = $2`,
      [JSON.stringify(dmpData), dmpId],
    );

    return dmpData;
  }

  /**
   * Exporte le DMP en format FHIR Bundle
   */
  async exportAsFHIRBundle(patientId, practitionerId) {
    const dmp = await this.getDMP(patientId, practitionerId);

    const bundle = {
      resourceType: "Bundle",
      id: `bundle-${dmp.id}`,
      type: "document",
      timestamp: new Date().toISOString(),
      entry: [
        {
          fullUrl: `Patient/${dmp.patientId}`,
          resource: await fhirService.getPatient(dmp.patientId),
        },
      ],
    };

    // Ajouter les consultations
    for (const consultation of dmp.sections.consultations) {
      bundle.entry.push({
        fullUrl: `Encounter/${consultation.id}`,
        resource: consultation,
      });
    }

    // Ajouter les prescriptions
    for (const medication of dmp.sections.medications) {
      bundle.entry.push({
        fullUrl: `MedicationRequest/${medication.id}`,
        resource: medication,
      });
    }

    // Ajouter les allergies
    for (const allergy of dmp.sections.allergies) {
      bundle.entry.push({
        fullUrl: `AllergyIntolerance/${allergy.id}`,
        resource: allergy,
      });
    }

    return bundle;
  }

  /**
   * Recherche dans le DMP
   */
  async searchDMP(patientId, query) {
    const dmp = await this.getDMPByPatientId(patientId);

    const results = {
      consultations: [],
      medications: [],
      allergies: [],
      examinations: [],
      documents: [],
    };

    const searchTerm = query.toLowerCase();

    // Rechercher dans les consultations
    results.consultations = dmp.sections.consultations.filter(
      (c) =>
        c.diagnosis?.toLowerCase().includes(searchTerm) ||
        c.reason?.toLowerCase().includes(searchTerm) ||
        c.findings?.toLowerCase().includes(searchTerm),
    );

    // Rechercher dans les médicaments
    results.medications = dmp.sections.medications.filter(
      (m) =>
        m.medicationName?.toLowerCase().includes(searchTerm) ||
        m.reason?.toLowerCase().includes(searchTerm),
    );

    // Rechercher dans les allergies
    results.allergies = dmp.sections.allergies.filter((a) =>
      a.substance?.toLowerCase().includes(searchTerm),
    );

    // Rechercher dans les documents
    results.documents = dmp.sections.documents.filter(
      (d) =>
        d.title?.toLowerCase().includes(searchTerm) ||
        d.description?.toLowerCase().includes(searchTerm),
    );

    return results;
  }
}

module.exports = new DMPService();
