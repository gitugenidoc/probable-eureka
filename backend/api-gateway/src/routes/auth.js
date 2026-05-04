/**
 * Authentication Routes
 * Handles login, logout, token refresh, and session management
 */

const express = require("express");
const Joi = require("joi");
const logger = require("pino")();

const ldapService = require("../lib/ldap-service");
const sessionService = require("../lib/session-service");
const tokenService = require("../lib/token-service");
const { authenticateToken } = require("../middleware/auth");

const router = express.Router();

// Validation schemas
const loginSchema = Joi.object({
  username: Joi.string().required().min(3).max(50),
  password: Joi.string().required().min(6),
  hospital: Joi.string()
    .required()
    .valid(...ldapService.getSupportedHospitals()),
  rememberMe: Joi.boolean().optional(),
});

const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().required(),
});

/**
 * POST /auth/login
 * Authenticate user via LDAP and create session
 */
router.post("/login", async (req, res) => {
  try {
    // Validate input
    const { error, value } = loginSchema.validate(req.body);
    if (error) {
      return res
        .status(400)
        .json({ error: `Validation error: ${error.details[0].message}` });
    }

    const { username, password, hospital, rememberMe } = value;

    logger.info({ username, hospital }, "Login attempt");

    // Authenticate with LDAP
    let ldapUser;
    try {
      ldapUser = await ldapService.authenticateUser(
        hospital,
        username,
        password,
      );
    } catch (err) {
      logger.warn(
        { username, hospital, error: err.message },
        "LDAP authentication failed",
      );
      return res.status(401).json({ error: "Invalid credentials" });
    }

    // Create session
    const session = await sessionService.createSession(ldapUser, hospital);

    // Generate tokens
    const accessToken = tokenService.generateToken(
      {
        username: ldapUser.username,
        email: ldapUser.email,
        roles: ldapUser.roles,
        hospital: hospital,
      },
      "15m",
    );

    const refreshToken = tokenService.generateToken(
      {
        username: ldapUser.username,
        sessionId: session.sessionId,
      },
      rememberMe ? "30d" : "7d",
    );

    // Store refresh token in Redis
    const refreshTokenKey = `refresh:${ldapUser.username}:${session.sessionId}`;
    if (req.app.locals.redisClient) {
      const ttl = rememberMe ? 30 * 24 * 60 * 60 : 7 * 24 * 60 * 60;
      await req.app.locals.redisClient.setex(
        refreshTokenKey,
        ttl,
        refreshToken,
      );
    }

    logger.info(
      {
        username: ldapUser.username,
        hospital,
        sessionId: session.sessionId.substring(0, 8),
      },
      "Login successful",
    );

    res.status(200).json({
      success: true,
      message: "Login successful",
      user: {
        username: ldapUser.username,
        email: ldapUser.email,
        displayName: ldapUser.displayName,
        roles: ldapUser.roles,
        hospital: hospital,
      },
      tokens: {
        accessToken,
        refreshToken,
        expiresIn: 900, // 15 minutes in seconds
      },
      sessionId: session.sessionId,
    });
  } catch (err) {
    logger.error({ error: err.message, stack: err.stack }, "Login error");
    res.status(500).json({ error: "Authentication failed" });
  }
});

/**
 * POST /auth/logout
 * Logout user and destroy session
 */
router.post("/logout", authenticateToken, async (req, res) => {
  try {
    const { sessionId } = req.body;
    const username = req.user.username;

    if (sessionId) {
      await sessionService.destroySession(sessionId, username);
    }

    // Also invalidate all refresh tokens
    if (req.app.locals.redisClient) {
      const pattern = `refresh:${username}:*`;
      const keys = await req.app.locals.redisClient.keys(pattern);
      for (const key of keys) {
        await req.app.locals.redisClient.del(key);
      }
    }

    logger.info(
      { username, sessionId: sessionId?.substring(0, 8) },
      "Logout successful",
    );

    res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (err) {
    logger.error({ error: err.message }, "Logout error");
    res.status(500).json({ error: "Logout failed" });
  }
});

/**
 * POST /auth/logout-all
 * Logout from all devices
 */
router.post("/logout-all", authenticateToken, async (req, res) => {
  try {
    const username = req.user.username;

    // Destroy all sessions
    await sessionService.destroyAllUserSessions(username);

    // Invalidate all refresh tokens
    if (req.app.locals.redisClient) {
      const pattern = `refresh:${username}:*`;
      const keys = await req.app.locals.redisClient.keys(pattern);
      for (const key of keys) {
        await req.app.locals.redisClient.del(key);
      }
    }

    logger.info({ username }, "Logged out from all devices");

    res.status(200).json({
      success: true,
      message: "Logged out from all devices",
    });
  } catch (err) {
    logger.error({ error: err.message }, "Logout all error");
    res.status(500).json({ error: "Logout failed" });
  }
});

/**
 * POST /auth/refresh
 * Refresh access token
 */
router.post("/refresh", async (req, res) => {
  try {
    const { error, value } = refreshTokenSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: "Invalid refresh token format" });
    }

    const { refreshToken } = value;

    // Verify refresh token
    const decoded = tokenService.verifyToken(refreshToken);
    const { username, sessionId } = decoded;

    // Validate session
    const session = await sessionService.getSession(sessionId);
    if (!session) {
      logger.warn({ username, sessionId }, "Invalid session");
      return res.status(401).json({ error: "Session expired" });
    }

    // Verify refresh token in Redis
    const refreshTokenKey = `refresh:${username}:${sessionId}`;
    if (req.app.locals.redisClient) {
      const storedToken = await req.app.locals.redisClient.get(refreshTokenKey);
      if (!storedToken || storedToken !== refreshToken) {
        logger.warn({ username, sessionId }, "Refresh token mismatch");
        return res.status(401).json({ error: "Invalid refresh token" });
      }
    }

    // Generate new access token
    const accessToken = tokenService.generateToken(
      {
        username: session.username,
        email: session.email,
        roles: JSON.parse(session.roles),
        hospital: session.hospital,
      },
      "15m",
    );

    logger.info({ username }, "Token refreshed");

    res.status(200).json({
      success: true,
      tokens: {
        accessToken,
        expiresIn: 900,
      },
    });
  } catch (err) {
    logger.warn({ error: err.message }, "Token refresh failed");
    res.status(401).json({ error: "Token refresh failed" });
  }
});

/**
 * GET /auth/me
 * Get current user info
 */
router.get("/me", authenticateToken, async (req, res) => {
  try {
    res.status(200).json({
      user: req.user,
    });
  } catch (err) {
    logger.error({ error: err.message }, "Get user error");
    res.status(500).json({ error: "Failed to get user" });
  }
});

/**
 * GET /auth/sessions
 * Get user's active sessions
 */
router.get("/sessions", authenticateToken, async (req, res) => {
  try {
    const username = req.user.username;
    const sessions = await sessionService.getUserSessions(username);

    res.status(200).json({
      sessions,
    });
  } catch (err) {
    logger.error({ error: err.message }, "Get sessions error");
    res.status(500).json({ error: "Failed to get sessions" });
  }
});

/**
 * POST /auth/validate
 * Validate if a session/token is still valid
 */
router.post("/validate", async (req, res) => {
  try {
    const { token, sessionId } = req.body;

    let isValid = false;

    // Check token
    if (token) {
      try {
        tokenService.verifyToken(token);
        isValid = true;
      } catch (err) {
        isValid = false;
      }
    }

    // Check session
    if (!isValid && sessionId) {
      isValid = await sessionService.validateSession(sessionId);
    }

    res.status(200).json({
      valid: isValid,
    });
  } catch (err) {
    logger.error({ error: err.message }, "Validation error");
    res.status(500).json({ error: "Validation failed" });
  }
});

/**
 * GET /auth/hospitals
 * Get list of supported hospitals
 */
router.get("/hospitals", (req, res) => {
  try {
    const hospitals = ldapService.getSupportedHospitals();
    res.status(200).json({
      hospitals,
    });
  } catch (err) {
    logger.error({ error: err.message }, "Get hospitals error");
    res.status(500).json({ error: "Failed to get hospitals" });
  }
});

module.exports = router;
