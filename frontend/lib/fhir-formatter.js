/**
 * FHIR Formatter - Conversion FHIR JSON → Format d'affichage
 * Utilities pour formater les données healthcare
 */

class FHIRFormatter {
  /**
   * Formater un Patient FHIR
   */
  static formatPatient(patient) {
    if (!patient) return null;

    const name = patient.name?.[0] || {};
    const telecom = patient.telecom || [];
    const address = patient.address?.[0] || {};

    return {
      id: patient.id,
      firstName: name.given?.[0] || "",
      lastName: name.family || "",
      fullName: `${name.given?.[0] || ""} ${name.family || ""}`.trim(),
      birthDate: patient.birthDate,
      age: this.calculateAge(patient.birthDate),
      gender: patient.gender,
      email: telecom.find((t) => t.system === "email")?.value,
      phone: telecom.find((t) => t.system === "phone")?.value,
      address: `${address.line?.join(", ") || ""} ${address.postalCode} ${address.city}`,
      maritalStatus: patient.maritalStatus?.coding?.[0]?.display,
      photo: patient.photo?.[0]?.url,
    };
  }

  /**
   * Formater un Practitioner FHIR
   */
  static formatPractitioner(practitioner) {
    if (!practitioner) return null;

    const name = practitioner.name?.[0] || {};
    const telecom = practitioner.telecom || [];

    return {
      id: practitioner.id,
      firstName: name.given?.[0] || "",
      lastName: name.family || "",
      fullName: `Dr. ${name.given?.[0] || ""} ${name.family || ""}`.trim(),
      email: telecom.find((t) => t.system === "email")?.value,
      phone: telecom.find((t) => t.system === "phone")?.value,
      qualifications:
        practitioner.qualification?.map((q) => q.code?.text) || [],
      specialties:
        practitioner.extension
          ?.filter((e) => e.url.includes("specialty"))
          .map((e) => e.valueString) || [],
    };
  }

  /**
   * Formater une Appointment FHIR
   */
  static formatAppointment(appointment) {
    if (!appointment) return null;

    return {
      id: appointment.id,
      status: appointment.status,
      reason: appointment.reasonCode?.[0]?.text,
      description: appointment.description,
      startTime: appointment.start,
      endTime: appointment.end,
      duration: this.calculateDuration(appointment.start, appointment.end),
      participants:
        appointment.participant?.map((p) => ({
          actor: p.actor?.reference,
          status: p.status,
        })) || [],
      startDateTime: new Date(appointment.start),
      startDateTimeFormatted: this.formatDateTime(appointment.start),
      endDateTimeFormatted: this.formatDateTime(appointment.end),
    };
  }

  /**
   * Formater une MedicationRequest FHIR
   */
  static formatMedicationRequest(request) {
    if (!request) return null;

    const dosage = request.dosageInstruction?.[0] || {};

    return {
      id: request.id,
      status: request.status,
      medicationName:
        request.medicationCodeableConcept?.text ||
        request.medicationReference?.display,
      dosage: this.formatDosage(dosage),
      quantity: request.dispenseRequest?.quantity?.value,
      unit: request.dispenseRequest?.quantity?.unit,
      refills: request.dispenseRequest?.numberOfRepeatsAllowed,
      authoredOn: request.authoredOn,
      validityStart:
        request.dosageInstruction?.[0]?.timing?.repeat?.boundsPeriod?.start,
      validityEnd:
        request.dosageInstruction?.[0]?.timing?.repeat?.boundsPeriod?.end,
      requester: request.requester?.display,
      reasonCode: request.reasonCode?.map((r) => r.text) || [],
    };
  }

  /**
   * Formater un Invoice FHIR
   */
  static formatInvoice(invoice) {
    if (!invoice) return null;

    const total = invoice.totalNet
      ? {
          net: invoice.totalNet?.value,
          gross: invoice.totalGross?.value,
          tax: (invoice.totalGross?.value - invoice.totalNet?.value).toFixed(2),
        }
      : null;

    return {
      id: invoice.id,
      status: invoice.status,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDatetime,
      issueDateFormatted: this.formatDate(invoice.issueDate),
      dueDateFormatted: this.formatDate(invoice.dueDatetime),
      account: invoice.account?.reference,
      subject: invoice.subject?.reference,
      total,
      currency: invoice.totalGross?.currency,
      lines:
        invoice.lineItem?.map((l) => ({
          description: l.description,
          quantity: l.quantity?.value,
          unitPrice: l.priceComponent?.find((p) => p.type === "base")?.amount
            ?.value,
          total: l.priceComponent?.find((p) => p.type === "total")?.amount
            ?.value,
        })) || [],
    };
  }

  /**
   * Calculer l'âge à partir de la date de naissance
   */
  static calculateAge(birthDate) {
    if (!birthDate) return null;
    const today = new Date();
    const birth = new Date(birthDate);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (
      monthDiff < 0 ||
      (monthDiff === 0 && today.getDate() < birth.getDate())
    ) {
      age--;
    }
    return age;
  }

  /**
   * Formater la durée entre deux dates
   */
  static calculateDuration(start, end) {
    if (!start || !end) return null;
    const ms = new Date(end) - new Date(start);
    const minutes = Math.floor(ms / 60000);
    const hours = Math.floor(minutes / 60);
    return hours > 0 ? `${hours}h ${minutes % 60}min` : `${minutes} min`;
  }

  /**
   * Formater le dosage
   */
  static formatDosage(dosage) {
    if (!dosage) return null;

    const dose = dosage.doseAndRate?.[0];
    const timing = dosage.timing?.repeat;

    let text = [];
    if (dose?.doseQuantity) {
      text.push(`${dose.doseQuantity.value} ${dose.doseQuantity.unit}`);
    }
    if (timing?.frequency && timing?.period) {
      text.push(
        `${timing.frequency} fois par ${timing.period} ${timing.periodUnit}`,
      );
    }

    return text.join(" - ");
  }

  /**
   * Formater une date simple
   */
  static formatDate(dateString) {
    if (!dateString) return null;
    return new Date(dateString).toLocaleDateString("fr-FR");
  }

  /**
   * Formater date + heure
   */
  static formatDateTime(dateString) {
    if (!dateString) return null;
    return new Date(dateString).toLocaleString("fr-FR", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  /**
   * Formater un statut
   */
  static getStatusBadge(status) {
    const badges = {
      active: { color: "blue", label: "Actif" },
      completed: { color: "green", label: "Complété" },
      cancelled: { color: "red", label: "Annulé" },
      pending: { color: "yellow", label: "En attente" },
      proposed: { color: "gray", label: "Proposé" },
      accepted: { color: "blue", label: "Accepté" },
      declined: { color: "red", label: "Refusé" },
      tentative: { color: "yellow", label: "Provisoire" },
      booked: { color: "green", label: "Confirmé" },
      arrived: { color: "green", label: "Arrivé" },
      fulfilled: { color: "green", label: "Dispensé" },
      "no-show": { color: "red", label: "Absence" },
    };

    return badges[status] || { color: "gray", label: status };
  }

  /**
   * Extraire les codes d'erreur FHIR
   */
  static extractErrors(operationOutcome) {
    if (!operationOutcome || !operationOutcome.issue) return [];

    return operationOutcome.issue.map((issue) => ({
      severity: issue.severity,
      code: issue.code,
      message: issue.diagnostics || issue.details?.text,
      location: issue.location?.join(", "),
    }));
  }
}

// Export pour utilisation
window.FHIRFormatter = FHIRFormatter;
