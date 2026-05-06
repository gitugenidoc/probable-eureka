/**
 * Auth Routes - Authentification JWT, signup, login, token refresh
 */

const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const db = require("../db");
const crypto = require("crypto");
const { authenticateToken } = require("../middleware/auth-middleware");

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key";
const TOKEN_EXPIRY = "24h";

/**
 * POST /auth/signup
 * Créer un nouveau compte utilisateur
 */
router.post("/signup", async (req, res) => {
  try {
    const { email, password, firstName, lastName, phone, userType } = req.body;

    // Validation
    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Vérifier si l'email existe
    const existingUser = await db.query(
      "SELECT id FROM users WHERE email = $1",
      [email],
    );
    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: "Email already registered" });
    }

    // Hasher le mot de passe
    const passwordHash = await bcrypt.hash(password, 10);
    const userId = `USER-${crypto.randomBytes(8).toString("hex").toUpperCase()}`;

    // Créer l'utilisateur
    const result = await db.query(
      `INSERT INTO users (id, email, password, first_name, last_name, phone, user_type, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'active')
       RETURNING id, email, first_name, last_name, user_type`,
      [
        userId,
        email,
        passwordHash,
        firstName,
        lastName,
        phone,
        userType || "patient",
      ],
    );

    const user = result.rows[0];

    // Assigner les rôles par défaut selon le type d'utilisateur
    const defaultRoles = {
      patient: [
        "patients:read",
        "dmp:read",
        "appointments:create",
        "cards:activate",
      ],
      doctor: [
        "patients:read",
        "dmp:read",
        "consultations:create",
        "prescriptions:create",
      ],
      pharmacist: ["prescriptions:read", "prescriptions:dispense"],
      admin: ["*"],
    };

    const roles = defaultRoles[user.user_type] || [];
    for (const role of roles) {
      await db.query("INSERT INTO user_roles (user_id, role) VALUES ($1, $2)", [
        userId,
        role,
      ]);
    }

    // Générer le token JWT
    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        userType: user.user_type,
        roles,
      },
      JWT_SECRET,
      { expiresIn: TOKEN_EXPIRY },
    );

    res.status(201).json({
      success: true,
      token,
      user: {
        userId: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        userType: user.user_type,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /auth/login
 * Authentifier un utilisateur
 */
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }

    // Récupérer l'utilisateur
    const userResult = await db.query(
      "SELECT * FROM users WHERE email = $1 AND status = $2",
      [email, "active"],
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const user = userResult.rows[0];

    // Vérifier le mot de passe
    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      // Enregistrer la tentative échouée
      await db.query(
        "INSERT INTO login_history (user_id, logged_in_at) VALUES ($1, NOW())",
        [user.id],
      );
      return res.status(401).json({ error: "Invalid credentials" });
    }

    // Récupérer les rôles
    const rolesResult = await db.query(
      "SELECT role FROM user_roles WHERE user_id = $1",
      [user.id],
    );
    const roles = rolesResult.rows.map((r) => r.role);

    // Enregistrer la connexion réussie
    await db.query(
      "INSERT INTO login_history (user_id, ip_address, user_agent, logged_in_at) VALUES ($1, $2, $3, NOW())",
      [user.id, req.ip, req.get("user-agent")],
    );

    // Générer le token
    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        userType: user.user_type,
        roles,
      },
      JWT_SECRET,
      { expiresIn: TOKEN_EXPIRY },
    );

    res.json({
      success: true,
      token,
      user: {
        userId: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        userType: user.user_type,
        phone: user.phone,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /auth/me
 * Récupérer les infos de l'utilisateur actuel
 */
router.get("/me", authenticateToken, async (req, res) => {
  try {
    const userResult = await db.query(
      "SELECT id, email, first_name, last_name, user_type, phone, avatar_url FROM users WHERE id = $1",
      [req.user.userId],
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = userResult.rows[0];

    res.json({
      user: {
        userId: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        userType: user.user_type,
        phone: user.phone,
        avatarUrl: user.avatar_url,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /auth/logout
 * Déconnexion
 */
router.post("/logout", authenticateToken, async (req, res) => {
  try {
    // Optionnellement, blacklister le token ou enregistrer la déconnexion
    res.json({ success: true, message: "Logged out successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /auth/refresh
 * Rafraîchir le token JWT
 */
router.post("/refresh", authenticateToken, (req, res) => {
  try {
    const newToken = jwt.sign(
      {
        userId: req.user.userId,
        email: req.user.email,
        userType: req.user.userType,
        roles: req.user.roles,
      },
      JWT_SECRET,
      { expiresIn: TOKEN_EXPIRY },
    );

    res.json({ success: true, token: newToken });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
