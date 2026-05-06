/**
 * FHIR API Routes
 * Endpoints RESTful conformes HL7 FHIR R4
 * Authentification SMART on FHIR avec OAuth2
 */

const express = require("express");
const router = express.Router();
const fhirService = require("../lib/fhir-service");
const fhirValidator = require("../lib/fhir-validator");
const { checkPermission } = require("../middleware/auth");

/**
 * ============================================
 * PATIENT ENDPOINTS
 * ============================================
 */

/**
 * POST /fhir/Patient
 * Crée un nouveau Patient
 */
router.post(
  "/Patient",
  checkPermission("patients:create"),
  async (req, res) => {
    try {
      const patient = await fhirService.createPatient(req.body);

      const validation = await fhirValidator.validateResource(patient);
      if (!validation.valid) {
        return res.status(400).json({
          resourceType: "OperationOutcome",
          issue: validation.errors.map((error) => ({
            severity: "error",
            code: "invalid",
            diagnostics: error,
          })),
        });
      }

      res.status(201).json(patient);
    } catch (error) {
      res.status(500).json({
        resourceType: "OperationOutcome",
        issue: [
          {
            severity: "error",
            code: "exception",
            diagnostics: error.message,
          },
        ],
      });
    }
  },
);

/**
 * GET /fhir/Patient/:id
 * Récupère un Patient par ID
 */
router.get(
  "/Patient/:id",
  checkPermission("patients:read"),
  async (req, res) => {
    try {
      const patient = await fhirService.getPatient(req.params.id);
      res.json(patient);
    } catch (error) {
      res.status(404).json({
        resourceType: "OperationOutcome",
        issue: [
          {
            severity: "error",
            code: "not-found",
            diagnostics: error.message,
          },
        ],
      });
    }
  },
);

/**
 * GET /fhir/Patient
 * Recherche de Patients avec pagination
 */
router.get("/Patient", checkPermission("patients:list"), async (req, res) => {
  try {
    const patients = await fhirService.searchPatients(req.query);

    res.json({
      resourceType: "Bundle",
      type: "searchset",
      total: patients.length,
      entry: patients.map((patient) => ({
        fullUrl: `${process.env.FHIR_BASE_URL}/Patient/${patient.id}`,
        resource: patient,
      })),
    });
  } catch (error) {
    res.status(500).json({
      resourceType: "OperationOutcome",
      issue: [
        {
          severity: "error",
          code: "exception",
          diagnostics: error.message,
        },
      ],
    });
  }
});

/**
 * PUT /fhir/Patient/:id
 * Met à jour un Patient
 */
router.put(
  "/Patient/:id",
  checkPermission("patients:update"),
  async (req, res) => {
    try {
      const patient = await fhirService.updatePatient(req.params.id, req.body);
      res.json(patient);
    } catch (error) {
      res.status(500).json({
        resourceType: "OperationOutcome",
        issue: [
          {
            severity: "error",
            code: "exception",
            diagnostics: error.message,
          },
        ],
      });
    }
  },
);

/**
 * DELETE /fhir/Patient/:id
 * Supprime un Patient (soft delete)
 */
router.delete(
  "/Patient/:id",
  checkPermission("patients:delete"),
  async (req, res) => {
    try {
      const result = await fhirService.deleteResource(req.params.id, "Patient");
      res.json(result);
    } catch (error) {
      res.status(500).json({
        resourceType: "OperationOutcome",
        issue: [
          {
            severity: "error",
            code: "exception",
            diagnostics: error.message,
          },
        ],
      });
    }
  },
);

/**
 * ============================================
 * PRACTITIONER ENDPOINTS
 * ============================================
 */

/**
 * POST /fhir/Practitioner
 * Crée un nouveau Practitioner (Médecin)
 */
router.post(
  "/Practitioner",
  checkPermission("practitioners:create"),
  async (req, res) => {
    try {
      const practitioner = await fhirService.createPractitioner(req.body);
      res.status(201).json(practitioner);
    } catch (error) {
      res.status(500).json({
        resourceType: "OperationOutcome",
        issue: [
          {
            severity: "error",
            code: "exception",
            diagnostics: error.message,
          },
        ],
      });
    }
  },
);

/**
 * GET /fhir/Practitioner/:id
 * Récupère un Practitioner par ID
 */
router.get(
  "/Practitioner/:id",
  checkPermission("practitioners:read"),
  async (req, res) => {
    try {
      const practitioner = await fhirService.getPractitioner(req.params.id);
      res.json(practitioner);
    } catch (error) {
      res.status(404).json({
        resourceType: "OperationOutcome",
        issue: [
          {
            severity: "error",
            code: "not-found",
            diagnostics: error.message,
          },
        ],
      });
    }
  },
);

/**
 * ============================================
 * ORGANIZATION ENDPOINTS
 * ============================================
 */

/**
 * POST /fhir/Organization
 * Crée une nouvelle Organization (Hôpital/Clinique)
 */
router.post(
  "/Organization",
  checkPermission("organizations:create"),
  async (req, res) => {
    try {
      const organization = await fhirService.createOrganization(req.body);
      res.status(201).json(organization);
    } catch (error) {
      res.status(500).json({
        resourceType: "OperationOutcome",
        issue: [
          {
            severity: "error",
            code: "exception",
            diagnostics: error.message,
          },
        ],
      });
    }
  },
);

/**
 * GET /fhir/Organization/:id
 * Récupère une Organization par ID
 */
router.get(
  "/Organization/:id",
  checkPermission("organizations:read"),
  async (req, res) => {
    try {
      const organization = await fhirService.getOrganization(req.params.id);
      res.json(organization);
    } catch (error) {
      res.status(404).json({
        resourceType: "OperationOutcome",
        issue: [
          {
            severity: "error",
            code: "not-found",
            diagnostics: error.message,
          },
        ],
      });
    }
  },
);

/**
 * ============================================
 * APPOINTMENT ENDPOINTS
 * ============================================
 */

/**
 * POST /fhir/Appointment
 * Crée un nouveau Appointment (Rendez-vous)
 */
router.post(
  "/Appointment",
  checkPermission("appointments:create"),
  async (req, res) => {
    try {
      const appointment = await fhirService.createAppointment(req.body);
      res.status(201).json(appointment);
    } catch (error) {
      res.status(500).json({
        resourceType: "OperationOutcome",
        issue: [
          {
            severity: "error",
            code: "exception",
            diagnostics: error.message,
          },
        ],
      });
    }
  },
);

/**
 * GET /fhir/Appointment/:id
 * Récupère un Appointment par ID
 */
router.get(
  "/Appointment/:id",
  checkPermission("appointments:read"),
  async (req, res) => {
    try {
      const appointment = await fhirService.getAppointment(req.params.id);
      res.json(appointment);
    } catch (error) {
      res.status(404).json({
        resourceType: "OperationOutcome",
        issue: [
          {
            severity: "error",
            code: "not-found",
            diagnostics: error.message,
          },
        ],
      });
    }
  },
);

/**
 * ============================================
 * MEDICATION REQUEST ENDPOINTS (Prescriptions)
 * ============================================
 */

/**
 * POST /fhir/MedicationRequest
 * Crée une nouvelle MedicationRequest (Prescription)
 */
router.post(
  "/MedicationRequest",
  checkPermission("prescriptions:create"),
  async (req, res) => {
    try {
      const prescription = await fhirService.createMedicationRequest(req.body);
      res.status(201).json(prescription);
    } catch (error) {
      res.status(500).json({
        resourceType: "OperationOutcome",
        issue: [
          {
            severity: "error",
            code: "exception",
            diagnostics: error.message,
          },
        ],
      });
    }
  },
);

/**
 * GET /fhir/MedicationRequest/:id
 * Récupère une MedicationRequest par ID
 */
router.get(
  "/MedicationRequest/:id",
  checkPermission("prescriptions:read"),
  async (req, res) => {
    try {
      const prescription = await fhirService.getMedicationRequest(
        req.params.id,
      );
      res.json(prescription);
    } catch (error) {
      res.status(404).json({
        resourceType: "OperationOutcome",
        issue: [
          {
            severity: "error",
            code: "not-found",
            diagnostics: error.message,
          },
        ],
      });
    }
  },
);

/**
 * ============================================
 * INVOICE ENDPOINTS
 * ============================================
 */

/**
 * POST /fhir/Invoice
 * Crée une nouvelle Invoice (Facturation)
 */
router.post("/Invoice", checkPermission("billing:create"), async (req, res) => {
  try {
    const invoice = await fhirService.createInvoice(req.body);
    res.status(201).json(invoice);
  } catch (error) {
    res.status(500).json({
      resourceType: "OperationOutcome",
      issue: [
        {
          severity: "error",
          code: "exception",
          diagnostics: error.message,
        },
      ],
    });
  }
});

/**
 * GET /fhir/Invoice/:id
 * Récupère une Invoice par ID
 */
router.get(
  "/Invoice/:id",
  checkPermission("billing:read"),
  async (req, res) => {
    try {
      const invoice = await fhirService.getInvoice(req.params.id);
      res.json(invoice);
    } catch (error) {
      res.status(404).json({
        resourceType: "OperationOutcome",
        issue: [
          {
            severity: "error",
            code: "not-found",
            diagnostics: error.message,
          },
        ],
      });
    }
  },
);

/**
 * ============================================
 * UTILITY ENDPOINTS
 * ============================================
 */

/**
 * GET /fhir/:resourceType/:id/_history
 * Récupère l'historique d'une ressource
 */
router.get("/:resourceType/:id/_history", async (req, res) => {
  try {
    const history = await fhirService.getResourceHistory(req.params.id);

    res.json({
      resourceType: "Bundle",
      type: "history",
      entry: history.map((entry) => ({
        fullUrl: `${process.env.FHIR_BASE_URL}/${req.params.resourceType}/${req.params.id}`,
        resource: entry.resource,
        response: {
          lastModified: entry.timestamp,
        },
      })),
    });
  } catch (error) {
    res.status(500).json({
      resourceType: "OperationOutcome",
      issue: [
        {
          severity: "error",
          code: "exception",
          diagnostics: error.message,
        },
      ],
    });
  }
});

/**
 * GET /fhir/metadata
 * Retourne les capabilities du serveur FHIR
 */
router.get("/metadata", (req, res) => {
  res.json({
    resourceType: "CapabilityStatement",
    status: "active",
    date: new Date().toISOString(),
    publisher: "GeniDoc Hayat",
    kind: "instance",
    software: {
      name: "GeniDoc Hayat FHIR API",
      version: "1.0.0",
      releaseDate: "2026-05-05",
    },
    implementation: {
      description: "GeniDoc Hayat HL7 FHIR R4 Server",
      url: process.env.FHIR_BASE_URL,
    },
    fhirVersion: "4.0.1",
    format: ["application/fhir+json", "application/fhir+xml"],
    rest: [
      {
        mode: "server",
        security: {
          cors: true,
          service: [
            {
              coding: [
                {
                  system:
                    "http://terminology.hl7.org/CodeSystem/restful-security-service",
                  code: "OAuth",
                  display: "OAuth",
                },
              ],
            },
          ],
        },
        resource: [
          {
            type: "Patient",
            interaction: [
              { code: "create" },
              { code: "read" },
              { code: "update" },
              { code: "delete" },
              { code: "search-type" },
            ],
          },
          {
            type: "Practitioner",
            interaction: [
              { code: "create" },
              { code: "read" },
              { code: "update" },
              { code: "delete" },
            ],
          },
          {
            type: "Organization",
            interaction: [
              { code: "create" },
              { code: "read" },
              { code: "update" },
              { code: "delete" },
            ],
          },
          {
            type: "Appointment",
            interaction: [
              { code: "create" },
              { code: "read" },
              { code: "update" },
              { code: "delete" },
            ],
          },
          {
            type: "MedicationRequest",
            interaction: [
              { code: "create" },
              { code: "read" },
              { code: "update" },
              { code: "delete" },
            ],
          },
          {
            type: "Invoice",
            interaction: [
              { code: "create" },
              { code: "read" },
              { code: "update" },
              { code: "delete" },
            ],
          },
        ],
      },
    ],
  });
});

module.exports = router;
