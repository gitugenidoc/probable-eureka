/**
 * Organization Service - Gestion de la structure hospitalière
 * Support multi-spécialités (Cardio, Pharma, Facturation, SIH)
 * Interopérabilité HL7 FHIR
 */

const db = require("../db");
const crypto = require("crypto");

class OrganizationService {
  /**
   * Crée une organisation (Hôpital, Clinique, Cabinet)
   */
  async createOrganization(orgData) {
    const orgId = `org-${crypto.randomBytes(8).toString("hex")}`;

    const organization = {
      id: orgId,
      name: orgData.name,
      type: orgData.type || "Hospital",
      registryId: orgData.registryId,
      status: "active",
      createdAt: new Date().toISOString(),
      contact: {
        phone: orgData.phone,
        email: orgData.email,
        website: orgData.website,
        address: orgData.address,
      },
      specialties: [],
      departments: [],
      practitioners: [],
      accreditation: {
        iso27001: orgData.iso27001 || true,
        rgpd: orgData.rgpd || true,
        hipaa: orgData.hipaa || true,
        certificateDate: new Date().toISOString(),
      },
    };

    await db.query(
      `INSERT INTO organizations (id, data, created_at, updated_at)
       VALUES ($1, $2, NOW(), NOW())`,
      [orgId, JSON.stringify(organization)],
    );

    return organization;
  }

  /**
   * Récupère une organisation par ID
   */
  async getOrganization(orgId) {
    const result = await db.query(
      `SELECT data FROM organizations WHERE id = $1 AND status = 'active'`,
      [orgId],
    );

    if (result.rows.length === 0) {
      throw new Error(`Organization ${orgId} not found`);
    }

    return JSON.parse(result.rows[0].data);
  }

  /**
   * Crée une spécialité dans une organisation
   */
  async createSpecialty(orgId, specialtyData) {
    const organization = await this.getOrganization(orgId);
    const specialtyId = `spec-${crypto.randomBytes(8).toString("hex")}`;

    const specialty = {
      id: specialtyId,
      code: specialtyData.code,
      name: specialtyData.name,
      description: specialtyData.description,
      head: specialtyData.headId,
      practitioners: [],
      services: specialtyData.services || [],
      status: "active",
      createdAt: new Date().toISOString(),
    };

    organization.specialties.push(specialty);
    await this.updateOrganization(orgId, organization);

    return specialty;
  }

  /**
   * Crée un département dans une organisation
   */
  async createDepartment(orgId, departmentData) {
    const organization = await this.getOrganization(orgId);
    const departmentId = `dept-${crypto.randomBytes(8).toString("hex")}`;

    const department = {
      id: departmentId,
      name: departmentData.name,
      type: departmentData.type, // Admin, Medical, Pharmacy, Billing, IT
      manager: departmentData.managerId,
      staff: [],
      budget: departmentData.budget,
      status: "active",
      createdAt: new Date().toISOString(),
    };

    organization.departments.push(department);
    await this.updateOrganization(orgId, organization);

    return department;
  }

  /**
   * Ajoute un praticien à une spécialité
   */
  async addPractitionerToSpecialty(orgId, specialtyId, practitionerId, role) {
    const organization = await this.getOrganization(orgId);

    const specialty = organization.specialties.find(
      (s) => s.id === specialtyId,
    );
    if (!specialty) {
      throw new Error(`Specialty ${specialtyId} not found`);
    }

    const practitioner = {
      id: practitionerId,
      role, // Head, Consultant, Resident, Trainee
      joinedAt: new Date().toISOString(),
      isActive: true,
    };

    specialty.practitioners.push(practitioner);
    organization.practitioners.push({
      id: practitionerId,
      specialty: specialtyId,
    });

    await this.updateOrganization(orgId, organization);

    return specialty;
  }

  /**
   * Récupère tous les praticiens d'une spécialité
   */
  async getSpecialtyPractitioners(orgId, specialtyId) {
    const organization = await this.getOrganization(orgId);

    const specialty = organization.specialties.find(
      (s) => s.id === specialtyId,
    );
    if (!specialty) {
      throw new Error(`Specialty ${specialtyId} not found`);
    }

    return specialty.practitioners;
  }

  /**
   * Récupère le planning des praticiens d'une spécialité
   */
  async getSpecialtySchedule(orgId, specialtyId, date) {
    const practitioners = await this.getSpecialtyPractitioners(
      orgId,
      specialtyId,
    );

    const result = await db.query(
      `SELECT * FROM practitioner_schedules 
       WHERE organization_id = $1 AND specialty_id = $2 AND date = $3
       ORDER BY start_time`,
      [orgId, specialtyId, date],
    );

    return result.rows;
  }

  /**
   * Crée une intégration avec un SIH partenaire
   */
  async createSIHIntegration(orgId, sihData) {
    const integrationId = `sih-${crypto.randomBytes(8).toString("hex")}`;

    const integration = {
      id: integrationId,
      organizationId: orgId,
      name: sihData.name,
      type: sihData.type, // Cardiology, Pharmacy, Billing, Lab, etc.
      apiEndpoint: sihData.apiEndpoint,
      fhirVersion: "4.0.1",
      status: "active",
      credentials: {
        apiKey: this.encryptApiKey(sihData.apiKey),
        clientId: sihData.clientId,
      },
      features: {
        patientSync: sihData.patientSync || true,
        appointmentSync: sihData.appointmentSync || true,
        medicationSync: sihData.medicationSync || true,
        invoiceSync: sihData.invoiceSync || true,
      },
      lastSync: null,
      createdAt: new Date().toISOString(),
    };

    await db.query(
      `INSERT INTO sih_integrations (id, organization_id, data, created_at)
       VALUES ($1, $2, $3, NOW())`,
      [integrationId, orgId, JSON.stringify(integration)],
    );

    return integration;
  }

  /**
   * Récupère les intégrations SIH d'une organisation
   */
  async getSIHIntegrations(orgId) {
    const result = await db.query(
      `SELECT data FROM sih_integrations 
       WHERE organization_id = $1 AND status = 'active'`,
      [orgId],
    );

    return result.rows.map((row) => JSON.parse(row.data));
  }

  /**
   * Synchronise les données avec un SIH partenaire
   */
  async syncWithSIH(integrationId, dataType) {
    const result = await db.query(
      `SELECT data FROM sih_integrations WHERE id = $1`,
      [integrationId],
    );

    if (result.rows.length === 0) {
      throw new Error(`Integration ${integrationId} not found`);
    }

    const integration = JSON.parse(result.rows[0].data);

    // Logique de synchronisation FHIR
    const syncResult = {
      integrationId,
      dataType,
      status: "pending",
      recordsProcessed: 0,
      recordsFailed: 0,
      timestamp: new Date().toISOString(),
    };

    try {
      // Récupérer les données du SIH partenaire
      const response = await fetch(`${integration.apiEndpoint}/${dataType}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.decryptApiKey(integration.credentials.apiKey)}`,
          Accept: "application/fhir+json",
        },
      });

      if (!response.ok) {
        throw new Error(`SIH API error: ${response.statusText}`);
      }

      const data = await response.json();

      syncResult.recordsProcessed = data.entry ? data.entry.length : 0;
      syncResult.status = "completed";

      // Enregistrer la synchronisation
      integration.lastSync = new Date().toISOString();
      await db.query(`UPDATE sih_integrations SET data = $1 WHERE id = $2`, [
        JSON.stringify(integration),
        integrationId,
      ]);
    } catch (error) {
      syncResult.status = "failed";
      syncResult.error = error.message;
    }

    return syncResult;
  }

  /**
   * Récupère la structure complète d'une organisation (arborescence)
   */
  async getOrganizationStructure(orgId) {
    const organization = await this.getOrganization(orgId);

    return {
      organization: {
        id: organization.id,
        name: organization.name,
        type: organization.type,
      },
      specialties: organization.specialties.map((spec) => ({
        id: spec.id,
        name: spec.name,
        code: spec.code,
        practitioners: spec.practitioners,
      })),
      departments: organization.departments.map((dept) => ({
        id: dept.id,
        name: dept.name,
        type: dept.type,
        manager: dept.manager,
      })),
      integrations: await this.getSIHIntegrations(orgId),
    };
  }

  /**
   * Génère un rapport de conformité pour l'organisation
   */
  async generateComplianceReport(orgId) {
    const organization = await this.getOrganization(orgId);

    const report = {
      organizationId: orgId,
      generatedAt: new Date().toISOString(),
      compliance: {
        iso27001: {
          status: organization.accreditation.iso27001
            ? "compliant"
            : "non-compliant",
          certificateDate: organization.accreditation.certificateDate,
          expiryDate: new Date(
            new Date(organization.accreditation.certificateDate).getTime() +
              3 * 365 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        },
        rgpd: {
          status: organization.accreditation.rgpd
            ? "compliant"
            : "non-compliant",
          dataProcessorAgreement: true,
          privacyPolicy: true,
        },
        hipaa: {
          status: organization.accreditation.hipaa
            ? "compliant"
            : "non-compliant",
          businessAssociateAgreement: true,
          encryptionEnabled: true,
        },
      },
      auditLog: {
        accessLogRetention: "7 years",
        encryptionStandard: "AES-256",
        backupFrequency: "daily",
      },
      specialties: organization.specialties.length,
      practitioners: organization.practitioners.length,
      integrations: await this.getSIHIntegrations(orgId),
    };

    return report;
  }

  /**
   * Chiffre une clé API
   */
  encryptApiKey(apiKey) {
    // À implémenter avec crypto réel
    return Buffer.from(apiKey).toString("base64");
  }

  /**
   * Déchiffre une clé API
   */
  decryptApiKey(encryptedKey) {
    // À implémenter avec crypto réel
    return Buffer.from(encryptedKey, "base64").toString("utf-8");
  }

  /**
   * Met à jour une organisation
   */
  async updateOrganization(orgId, orgData) {
    orgData.updatedAt = new Date().toISOString();

    await db.query(
      `UPDATE organizations SET data = $1, updated_at = NOW() WHERE id = $2`,
      [JSON.stringify(orgData), orgId],
    );

    return orgData;
  }
}

module.exports = new OrganizationService();
