/**
 * FHIR Service - Gestion dynamique des ressources FHIR
 * Conforme HL7 FHIR R4
 * Support: Patient, Practitioner, Organization, Appointment, MedicationRequest, Invoice
 */

const db = require("../db");
const crypto = require("crypto");

class FHIRService {
  /**
   * Crée une ressource FHIR Patient
   */
  async createPatient(patientData) {
    const patientId = `patient-${crypto.randomBytes(8).toString("hex")}`;

    const fhirResource = {
      resourceType: "Patient",
      id: patientId,
      meta: {
        profile: ["http://hl7.org/fhir/StructureDefinition/Patient"],
        lastUpdated: new Date().toISOString(),
        versionId: "1",
      },
      identifier: [
        {
          system: "http://genidoc-hayat.com/patient-id",
          value: patientData.geniDocId || patientId,
        },
        {
          system: "http://morocco.health-registry.gov",
          value: patientData.nationalId,
        },
      ],
      active: true,
      name: [
        {
          use: "official",
          family: patientData.lastName,
          given: [patientData.firstName],
        },
      ],
      telecom: [
        {
          system: "phone",
          value: patientData.phone,
          use: "mobile",
        },
        {
          system: "email",
          value: patientData.email,
        },
      ],
      gender: patientData.gender,
      birthDate: patientData.birthDate,
      address: [
        {
          use: "home",
          type: "both",
          text: patientData.address,
          city: patientData.city,
          state: patientData.state,
          postalCode: patientData.postalCode,
          country: patientData.country || "MA",
        },
      ],
      maritalStatus: patientData.maritalStatus
        ? {
            coding: [
              {
                system:
                  "http://terminology.hl7.org/CodeSystem/v3-MaritalStatus",
                code: patientData.maritalStatus,
              },
            ],
          }
        : undefined,
      contact: patientData.emergencyContact
        ? [
            {
              relationship: [
                {
                  coding: [
                    {
                      system: "http://terminology.hl7.org/CodeSystem/v2-0131",
                      code: "N",
                    },
                  ],
                },
              ],
              name: {
                family: patientData.emergencyContact.lastName,
                given: [patientData.emergencyContact.firstName],
              },
              telecom: [
                {
                  system: "phone",
                  value: patientData.emergencyContact.phone,
                },
              ],
            },
          ]
        : undefined,
      communication: [
        {
          language: {
            coding: [
              {
                system: "urn:iso:std:iso:639-1",
                code: patientData.language || "fr",
              },
            ],
          },
          preferred: true,
        },
      ],
    };

    // Sauvegarde en base de données
    await db.query(
      `INSERT INTO fhir_resources (id, resource_type, data, created_at, updated_at)
       VALUES ($1, $2, $3, NOW(), NOW())`,
      [patientId, "Patient", JSON.stringify(fhirResource)],
    );

    return fhirResource;
  }

  /**
   * Récupère un Patient par ID
   */
  async getPatient(patientId) {
    const result = await db.query(
      `SELECT data FROM fhir_resources 
       WHERE id = $1 AND resource_type = 'Patient'`,
      [patientId],
    );

    if (result.rows.length === 0) {
      throw new Error(`Patient ${patientId} not found`);
    }

    return JSON.parse(result.rows[0].data);
  }

  /**
   * Récupère tous les Patients (avec pagination)
   */
  async searchPatients(params = {}) {
    const { page = 1, limit = 20, name, birthDate } = params;
    const offset = (page - 1) * limit;

    let query = `SELECT data FROM fhir_resources 
                 WHERE resource_type = 'Patient'`;
    const values = [];

    if (name) {
      query += ` AND data->>'name' LIKE $${values.length + 1}`;
      values.push(`%${name}%`);
    }

    if (birthDate) {
      query += ` AND data->>'birthDate' = $${values.length + 1}`;
      values.push(birthDate);
    }

    query += ` ORDER BY created_at DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`;
    values.push(limit, offset);

    const result = await db.query(query, values);

    return result.rows.map((row) => JSON.parse(row.data));
  }

  /**
   * Met à jour un Patient
   */
  async updatePatient(patientId, updates) {
    const existing = await this.getPatient(patientId);

    const updated = {
      ...existing,
      ...updates,
      id: patientId,
      meta: {
        ...existing.meta,
        lastUpdated: new Date().toISOString(),
        versionId: String(parseInt(existing.meta.versionId) + 1),
      },
    };

    await db.query(
      `UPDATE fhir_resources SET data = $1, updated_at = NOW()
       WHERE id = $2 AND resource_type = 'Patient'`,
      [JSON.stringify(updated), patientId],
    );

    return updated;
  }

  /**
   * Crée une ressource FHIR Practitioner (Médecin)
   */
  async createPractitioner(practitionerData) {
    const practitionerId = `practitioner-${crypto.randomBytes(8).toString("hex")}`;

    const fhirResource = {
      resourceType: "Practitioner",
      id: practitionerId,
      meta: {
        profile: ["http://hl7.org/fhir/StructureDefinition/Practitioner"],
        lastUpdated: new Date().toISOString(),
        versionId: "1",
      },
      identifier: [
        {
          system: "http://genidoc-hayat.com/practitioner-id",
          value: practitionerId,
        },
        {
          system: "http://morocco.medical-board.gov/license",
          value: practitionerData.license,
        },
      ],
      active: true,
      name: [
        {
          use: "official",
          family: practitionerData.lastName,
          given: [practitionerData.firstName],
        },
      ],
      telecom: [
        {
          system: "phone",
          value: practitionerData.phone,
          use: "work",
        },
        {
          system: "email",
          value: practitionerData.email,
        },
      ],
      address: [
        {
          use: "work",
          text: practitionerData.address,
          city: practitionerData.city,
          country: practitionerData.country || "MA",
        },
      ],
      gender: practitionerData.gender,
      birthDate: practitionerData.birthDate,
      qualification: [
        {
          identifier: [
            {
              system: "http://morocco.medical-board.gov/license",
              value: practitionerData.license,
            },
          ],
          code: {
            coding: [
              {
                system: "http://terminology.hl7.org/CodeSystem/v2-0360",
                code: "MD",
                display: "Doctor of Medicine",
              },
            ],
          },
          issuer: {
            display: practitionerData.issuingBody || "Moroccan Medical Board",
          },
          period: {
            start: practitionerData.licenseStart,
            end: practitionerData.licenseEnd,
          },
        },
      ],
      specialties: practitionerData.specialties || [],
      communication: [
        {
          coding: [{ system: "urn:iso:std:iso:639-1", code: "fr" }],
        },
      ],
    };

    await db.query(
      `INSERT INTO fhir_resources (id, resource_type, data, created_at, updated_at)
       VALUES ($1, $2, $3, NOW(), NOW())`,
      [practitionerId, "Practitioner", JSON.stringify(fhirResource)],
    );

    return fhirResource;
  }

  /**
   * Crée une ressource FHIR Organization (Hôpital/Clinique)
   */
  async createOrganization(orgData) {
    const orgId = `org-${crypto.randomBytes(8).toString("hex")}`;

    const fhirResource = {
      resourceType: "Organization",
      id: orgId,
      meta: {
        profile: ["http://hl7.org/fhir/StructureDefinition/Organization"],
        lastUpdated: new Date().toISOString(),
        versionId: "1",
      },
      identifier: [
        {
          system: "http://genidoc-hayat.com/organization-id",
          value: orgId,
        },
        {
          system: "http://morocco.health-registry.gov",
          value: orgData.registryId,
        },
      ],
      active: true,
      type: [
        {
          coding: [
            {
              system: "http://terminology.hl7.org/CodeSystem/organization-type",
              code: orgData.type || "prov",
              display: "Healthcare Provider",
            },
          ],
        },
      ],
      name: orgData.name,
      telecom: [
        {
          system: "phone",
          value: orgData.phone,
          use: "work",
        },
        {
          system: "email",
          value: orgData.email,
        },
        {
          system: "url",
          value: orgData.website,
        },
      ],
      address: [
        {
          use: "work",
          text: orgData.address,
          city: orgData.city,
          postalCode: orgData.postalCode,
          country: orgData.country || "MA",
        },
      ],
      specialties: orgData.specialties || [],
      accreditation: orgData.accreditation || [],
    };

    await db.query(
      `INSERT INTO fhir_resources (id, resource_type, data, created_at, updated_at)
       VALUES ($1, $2, $3, NOW(), NOW())`,
      [orgId, "Organization", JSON.stringify(fhirResource)],
    );

    return fhirResource;
  }

  /**
   * Crée une ressource FHIR Appointment (Rendez-vous)
   */
  async createAppointment(appointmentData) {
    const appointmentId = `appt-${crypto.randomBytes(8).toString("hex")}`;

    const fhirResource = {
      resourceType: "Appointment",
      id: appointmentId,
      meta: {
        profile: ["http://hl7.org/fhir/StructureDefinition/Appointment"],
        lastUpdated: new Date().toISOString(),
        versionId: "1",
      },
      identifier: [
        {
          system: "http://genidoc-hayat.com/appointment-id",
          value: appointmentId,
        },
      ],
      status: appointmentData.status || "proposed",
      statusHistory: [
        {
          status: "proposed",
          period: {
            start: new Date().toISOString(),
          },
        },
      ],
      serviceCategory: appointmentData.serviceCategory,
      serviceType: appointmentData.serviceType,
      specialty: appointmentData.specialty,
      appointmentType: appointmentData.appointmentType,
      reason: [
        {
          text: appointmentData.reason,
        },
      ],
      description: appointmentData.description,
      start: appointmentData.start,
      end: appointmentData.end,
      minutesDuration: appointmentData.minutesDuration || 30,
      participant: [
        {
          type: [
            {
              coding: [
                {
                  system:
                    "http://terminology.hl7.org/CodeSystem/v3-ParticipationType",
                  code: "ATND",
                  display: "Attendee",
                },
              ],
            },
          ],
          actor: {
            reference: `Patient/${appointmentData.patientId}`,
            display: appointmentData.patientName,
          },
          required: true,
          status: "accepted",
        },
        {
          type: [
            {
              coding: [
                {
                  system:
                    "http://terminology.hl7.org/CodeSystem/v3-ParticipationType",
                  code: "PPRF",
                  display: "Primary performer",
                },
              ],
            },
          ],
          actor: {
            reference: `Practitioner/${appointmentData.practitionerId}`,
            display: appointmentData.practitionerName,
          },
          required: true,
          status: "accepted",
        },
      ],
      requestedPeriod: [
        {
          start: appointmentData.start,
          end: appointmentData.end,
        },
      ],
    };

    await db.query(
      `INSERT INTO fhir_resources (id, resource_type, data, created_at, updated_at)
       VALUES ($1, $2, $3, NOW(), NOW())`,
      [appointmentId, "Appointment", JSON.stringify(fhirResource)],
    );

    return fhirResource;
  }

  /**
   * Crée une ressource FHIR MedicationRequest (Prescription)
   */
  async createMedicationRequest(prescriptionData) {
    const prescriptionId = `rx-${crypto.randomBytes(8).toString("hex")}`;

    const fhirResource = {
      resourceType: "MedicationRequest",
      id: prescriptionId,
      meta: {
        profile: ["http://hl7.org/fhir/StructureDefinition/MedicationRequest"],
        lastUpdated: new Date().toISOString(),
        versionId: "1",
      },
      identifier: [
        {
          system: "http://genidoc-hayat.com/prescription-id",
          value: prescriptionId,
        },
      ],
      status: prescriptionData.status || "active",
      statusReason: prescriptionData.statusReason,
      intent: "order",
      category: [
        {
          coding: [
            {
              system:
                "http://terminology.hl7.org/CodeSystem/medicationrequest-category",
              code: prescriptionData.category || "outpatient",
            },
          ],
        },
      ],
      priority: prescriptionData.priority || "routine",
      subject: {
        reference: `Patient/${prescriptionData.patientId}`,
        display: prescriptionData.patientName,
      },
      encounter: {
        reference: `Encounter/${prescriptionData.encounterId}`,
      },
      authoredOn: new Date().toISOString(),
      requester: {
        reference: `Practitioner/${prescriptionData.prescriberId}`,
        display: prescriptionData.prescriberName,
      },
      medication: {
        reference: `Medication/${prescriptionData.medicationId}`,
        display: prescriptionData.medicationName,
      },
      dosageInstruction: [
        {
          text: prescriptionData.dosageInstruction,
          timing: {
            repeat: {
              frequency: prescriptionData.frequency || 1,
              period: prescriptionData.period || 1,
              periodUnit: prescriptionData.periodUnit || "d",
            },
          },
          route: {
            coding: [
              {
                system: "http://snomed.info/sct",
                code: prescriptionData.route || "26643006",
                display: "Oral route",
              },
            ],
          },
          doseAndRate: [
            {
              doseQuantity: {
                value: prescriptionData.dose,
                unit: prescriptionData.doseUnit || "mg",
                system: "http://unitsofmeasure.org",
                code: prescriptionData.doseUnit || "mg",
              },
            },
          ],
        },
      ],
      dispenseRequest: {
        validityPeriod: {
          start: new Date().toISOString(),
          end: prescriptionData.validityEnd,
        },
        numberOfRepeatsAllowed: prescriptionData.numberOfRepeats || 0,
        quantity: {
          value: prescriptionData.quantity,
          unit: prescriptionData.quantityUnit || "tablet",
          system: "http://unitsofmeasure.org",
          code: prescriptionData.quantityUnit || "tablet",
        },
        expectedSupplyDuration: {
          value: prescriptionData.supplyDuration || 30,
          unit: "days",
          system: "http://unitsofmeasure.org",
          code: "d",
        },
      },
      substitution: {
        allowed: prescriptionData.substitutionAllowed || false,
      },
    };

    await db.query(
      `INSERT INTO fhir_resources (id, resource_type, data, created_at, updated_at)
       VALUES ($1, $2, $3, NOW(), NOW())`,
      [prescriptionId, "MedicationRequest", JSON.stringify(fhirResource)],
    );

    return fhirResource;
  }

  /**
   * Crée une ressource FHIR Invoice (Facturation)
   */
  async createInvoice(invoiceData) {
    const invoiceId = `inv-${crypto.randomBytes(8).toString("hex")}`;

    const fhirResource = {
      resourceType: "Invoice",
      id: invoiceId,
      meta: {
        profile: ["http://hl7.org/fhir/StructureDefinition/Invoice"],
        lastUpdated: new Date().toISOString(),
        versionId: "1",
      },
      identifier: [
        {
          system: "http://genidoc-hayat.com/invoice-id",
          value: invoiceId,
        },
      ],
      status: invoiceData.status || "draft",
      type: {
        coding: [
          {
            system: "http://terminology.hl7.org/CodeSystem/v3-ActCode",
            code: "CINV",
            display: "Clinical Invoice",
          },
        ],
      },
      subject: {
        reference: `Patient/${invoiceData.patientId}`,
        display: invoiceData.patientName,
      },
      date: new Date().toISOString(),
      issuer: {
        reference: `Organization/${invoiceData.organizationId}`,
        display: invoiceData.organizationName,
      },
      account: {
        reference: `Account/${invoiceData.accountId}`,
      },
      totalNet: {
        value: invoiceData.totalNet,
        currency: invoiceData.currency || "MAD",
      },
      totalGross: {
        value: invoiceData.totalGross,
        currency: invoiceData.currency || "MAD",
      },
      paymentTerms: invoiceData.paymentTerms,
      lineItem: invoiceData.lineItems || [],
    };

    await db.query(
      `INSERT INTO fhir_resources (id, resource_type, data, created_at, updated_at)
       VALUES ($1, $2, $3, NOW(), NOW())`,
      [invoiceId, "Invoice", JSON.stringify(fhirResource)],
    );

    return fhirResource;
  }

  /**
   * Valide une ressource FHIR
   */
  async validateResource(resource) {
    const errors = [];

    if (!resource.resourceType) {
      errors.push("resourceType is required");
    }

    if (!resource.id) {
      errors.push("id is required");
    }

    if (!resource.meta) {
      errors.push("meta is required");
    }

    if (!resource.meta.profile || resource.meta.profile.length === 0) {
      errors.push("meta.profile is required");
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Supprime une ressource FHIR (soft delete)
   */
  async deleteResource(resourceId, resourceType) {
    await db.query(
      `UPDATE fhir_resources SET deleted_at = NOW() 
       WHERE id = $1 AND resource_type = $2`,
      [resourceId, resourceType],
    );

    return { success: true, message: `${resourceType} ${resourceId} deleted` };
  }

  /**
   * Récupère l'historique d'une ressource
   */
  async getResourceHistory(resourceId) {
    const result = await db.query(
      `SELECT data, updated_at FROM fhir_resources 
       WHERE id = $1 
       ORDER BY updated_at DESC`,
      [resourceId],
    );

    return result.rows.map((row) => ({
      resource: JSON.parse(row.data),
      timestamp: row.updated_at,
    }));
  }
}

module.exports = new FHIRService();
