const express = require("express");
const router = express.Router();

// GET /users - List users
router.get("/", async (req, res) => {
  try {
    res.json({ message: "List users endpoint (Phase 1)" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /users/:id - Get user details
router.get("/:id", async (req, res) => {
  try {
    res.json({ message: "Get user endpoint" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
