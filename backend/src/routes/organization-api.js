/**
 * Organization Routes - Gestion des hôpitaux et spécialités
 */

const express = require("express");
const router = express.Router();
const organizationService = require("../lib/organization-service");
const { checkPermission } = require("../middleware/auth");

// Créer une organisation
router.post("/", checkPermission("organization:create"), async (req, res) => {
  try {
    const org = await organizationService.createOrganization(req.body);
    res.status(201).json(org);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Récupérer une organisation
router.get("/:orgId", async (req, res) => {
  try {
    const org = await organizationService.getOrganization(req.params.orgId);
    res.json(org);
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

// Créer une spécialité
router.post(
  "/:orgId/specialties",
  checkPermission("organization:manage"),
  async (req, res) => {
    try {
      const specialty = await organizationService.createSpecialty(
        req.params.orgId,
        req.body,
      );
      res.status(201).json(specialty);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// Ajouter un praticien à une spécialité
router.post(
  "/:orgId/specialties/:specialtyId/practitioners",
  checkPermission("organization:manage"),
  async (req, res) => {
    try {
      const { orgId, specialtyId } = req.params;
      const { practitionerId, role } = req.body;
      const result = await organizationService.addPractitionerToSpecialty(
        orgId,
        specialtyId,
        practitionerId,
        role,
      );
      res.status(201).json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// Récupérer les praticiens d'une spécialité
router.get(
  "/:orgId/specialties/:specialtyId/practitioners",
  async (req, res) => {
    try {
      const practitioners = await organizationService.getSpecialtyPractitioners(
        req.params.orgId,
        req.params.specialtyId,
      );
      res.json(practitioners);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// Créer intégration SIH
router.post(
  "/:orgId/sih-integration",
  checkPermission("organization:manage"),
  async (req, res) => {
    try {
      const integration = await organizationService.createSIHIntegration(
        req.params.orgId,
        req.body,
      );
      res.status(201).json(integration);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// Récupérer intégrations SIH
router.get("/:orgId/sih-integrations", async (req, res) => {
  try {
    const integrations = await organizationService.getSIHIntegrations(
      req.params.orgId,
    );
    res.json(integrations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Synchroniser avec SIH partenaire
router.post(
  "/sih/:integrationId/sync",
  checkPermission("organization:manage"),
  async (req, res) => {
    try {
      const { dataType } = req.body;
      const result = await organizationService.syncWithSIH(
        req.params.integrationId,
        dataType,
      );
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// Récupérer structure complète
router.get("/:orgId/structure", async (req, res) => {
  try {
    const structure = await organizationService.getOrganizationStructure(
      req.params.orgId,
    );
    res.json(structure);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Rapport de conformité
router.get(
  "/:orgId/compliance-report",
  checkPermission("organization:manage"),
  async (req, res) => {
    try {
      const report = await organizationService.generateComplianceReport(
        req.params.orgId,
      );
      res.json(report);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

module.exports = router;
