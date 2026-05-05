/**
 * FHIR Validator - Validation des ressources FHIR R4
 * Conformité RGPD, HIPAA, ISO 27001
 */

class FHIRValidator {
  /**
   * Valide une ressource FHIR
   */
  validateResource(resource) {
    const errors = [];

    // Validations obligatoires
    if (!resource.resourceType) {
      errors.push("resourceType is required");
    }

    if (!resource.id) {
      errors.push("id is required");
    }

    if (!resource.meta) {
      errors.push("meta is required");
    }

    if (!resource.meta?.profile || resource.meta.profile.length === 0) {
      errors.push("meta.profile is required");
    }

    // Validations spécifiques par type
    switch (resource.resourceType) {
      case "Patient":
        this.validatePatient(resource, errors);
        break;
      case "Practitioner":
        this.validatePractitioner(resource, errors);
        break;
      case "Organization":
        this.validateOrganization(resource, errors);
        break;
      case "Appointment":
        this.validateAppointment(resource, errors);
        break;
      case "MedicationRequest":
        this.validateMedicationRequest(resource, errors);
        break;
      case "Invoice":
        this.validateInvoice(resource, errors);
        break;
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Valide un Patient
   */
  validatePatient(patient, errors) {
    if (!patient.name || patient.name.length === 0) {
      errors.push("Patient must have at least one name");
    }

    if (!patient.gender) {
      errors.push("Patient must have a gender");
    }

    if (!patient.birthDate) {
      errors.push("Patient must have a birthDate");
    }

    // Validation email si présent
    if (patient.telecom) {
      patient.telecom.forEach((telecom) => {
        if (telecom.system === "email" && !this.isValidEmail(telecom.value)) {
          errors.push(`Invalid email format: ${telecom.value}`);
        }
        if (telecom.system === "phone" && !this.isValidPhone(telecom.value)) {
          errors.push(`Invalid phone format: ${telecom.value}`);
        }
      });
    }

    // RGPD: Vérifier le consentement
    if (!patient.extension) {
      errors.push("RGPD: Patient must have consent extensions");
    }
  }

  /**
   * Valide un Practitioner
   */
  validatePractitioner(practitioner, errors) {
    if (!practitioner.name || practitioner.name.length === 0) {
      errors.push("Practitioner must have at least one name");
    }

    if (
      !practitioner.qualification ||
      practitioner.qualification.length === 0
    ) {
      errors.push("Practitioner must have at least one qualification");
    }

    if (!practitioner.qualification[0].code) {
      errors.push("Practitioner qualification must have a code");
    }
  }

  /**
   * Valide une Organization
   */
  validateOrganization(org, errors) {
    if (!org.name) {
      errors.push("Organization must have a name");
    }

    if (!org.type || org.type.length === 0) {
      errors.push("Organization must have at least one type");
    }

    if (!org.accreditation) {
      errors.push(
        "Organization must have accreditation information (ISO 27001, RGPD, HIPAA)",
      );
    }
  }

  /**
   * Valide un Appointment
   */
  validateAppointment(appointment, errors) {
    if (!appointment.status) {
      errors.push("Appointment must have a status");
    }

    if (!appointment.start) {
      errors.push("Appointment must have a start time");
    }

    if (!appointment.end) {
      errors.push("Appointment must have an end time");
    }

    if (!appointment.participant || appointment.participant.length === 0) {
      errors.push("Appointment must have at least one participant");
    }

    const startTime = new Date(appointment.start);
    const endTime = new Date(appointment.end);

    if (startTime >= endTime) {
      errors.push("Appointment start time must be before end time");
    }
  }

  /**
   * Valide une MedicationRequest (Prescription)
   */
  validateMedicationRequest(request, errors) {
    if (!request.status) {
      errors.push("MedicationRequest must have a status");
    }

    if (!request.subject) {
      errors.push("MedicationRequest must have a subject (Patient reference)");
    }

    if (!request.medication) {
      errors.push("MedicationRequest must reference a Medication");
    }

    if (!request.dosageInstruction || request.dosageInstruction.length === 0) {
      errors.push("MedicationRequest must have dosage instructions");
    }

    if (!request.requester) {
      errors.push(
        "MedicationRequest must have a requester (Practitioner reference)",
      );
    }
  }

  /**
   * Valide une Invoice (Facturation)
   */
  validateInvoice(invoice, errors) {
    if (!invoice.status) {
      errors.push("Invoice must have a status");
    }

    if (!invoice.subject) {
      errors.push("Invoice must have a subject (Patient reference)");
    }

    if (!invoice.issuer) {
      errors.push("Invoice must have an issuer (Organization reference)");
    }

    if (!invoice.totalNet || invoice.totalNet.value === undefined) {
      errors.push("Invoice must have a totalNet amount");
    }

    if (!invoice.totalGross || invoice.totalGross.value === undefined) {
      errors.push("Invoice must have a totalGross amount");
    }

    if (invoice.totalGross.value < invoice.totalNet.value) {
      errors.push("Invoice totalGross cannot be less than totalNet");
    }
  }

  /**
   * Valide un email
   */
  isValidEmail(email) {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
  }

  /**
   * Valide un numéro de téléphone
   */
  isValidPhone(phone) {
    const regex = /^\+?[0-9\s\-\(\)]{10,}$/;
    return regex.test(phone);
  }

  /**
   * Valide la conformité RGPD
   */
  validateRGPDCompliance(resource) {
    const issues = [];

    // Vérifier le consentement patient
    if (resource.resourceType === "Patient") {
      if (!resource.extension) {
        issues.push({
          severity: "error",
          code: "rgpd",
          diagnostics: "RGPD: Patient consent extension is required",
        });
      }
    }

    // Vérifier les données sensibles
    const sensitiveFields = ["ssn", "bankAccount", "socialSecurityNumber"];
    JSON.stringify(resource)
      .split('"')
      .forEach((field, idx) => {
        if (sensitiveFields.includes(field) && idx % 2 === 0) {
          issues.push({
            severity: "warning",
            code: "rgpd",
            diagnostics: `Sensitive data field detected: ${field}. Ensure it's encrypted.`,
          });
        }
      });

    return issues;
  }

  /**
   * Valide la conformité HIPAA
   */
  validateHIPAACompliance(resource) {
    const issues = [];

    // HIPAA: Protected Health Information (PHI)
    const phiFields = [
      "ssn",
      "medicalRecordNumber",
      "healthPlanBeneficiaryNumber",
    ];

    // Vérifier l'authentification
    if (!resource.meta?.security) {
      issues.push({
        severity: "error",
        code: "hipaa",
        diagnostics: "HIPAA: Security classification is required",
      });
    }

    return issues;
  }

  /**
   * Valide la conformité ISO 27001
   */
  validateISO27001Compliance(resource) {
    const issues = [];

    // ISO 27001: Information Security Management
    if (!resource.meta?.lastUpdated) {
      issues.push({
        severity: "error",
        code: "iso27001",
        diagnostics: "ISO 27001: Audit trail (lastUpdated) is required",
      });
    }

    if (!resource.meta?.versionId) {
      issues.push({
        severity: "error",
        code: "iso27001",
        diagnostics: "ISO 27001: Version control (versionId) is required",
      });
    }

    return issues;
  }
}

module.exports = new FHIRValidator();
