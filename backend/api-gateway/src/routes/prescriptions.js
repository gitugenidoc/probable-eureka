const express = require("express");
const router = express.Router();

// GET /prescriptions - List prescriptions
router.get("/", async (req, res) => {
  try {
    res.json({ message: "List prescriptions endpoint (Phase 5)" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /prescriptions - Create prescription
router.post("/", async (req, res) => {
  try {
    res.json({ message: "Create prescription endpoint" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
