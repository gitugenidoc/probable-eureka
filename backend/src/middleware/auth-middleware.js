/**
 * Auth Middleware - JWT validation + RBAC
 * Vérifie les tokens et les permissions utilisateur
 */

const jwt = require("jsonwebtoken");
const db = require("../db");

/**
 * Middleware pour vérifier le token JWT
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ error: "Access token required" });
  }

  jwt.verify(
    token,
    process.env.JWT_SECRET || "your-secret-key",
    (err, user) => {
      if (err) {
        return res.status(403).json({ error: "Invalid or expired token" });
      }
      req.user = user;
      next();
    },
  );
}

/**
 * Middleware pour vérifier les permissions (RBAC)
 */
function checkPermission(requiredPermission) {
  return async (req, res, next) => {
    try {
      // Si pas de user, faire authentifier d'abord
      if (!req.user) {
        return res.status(401).json({ error: "Authentication required" });
      }

      // Les admins ont accès à tout
      if (req.user.roles && req.user.roles.includes("*")) {
        return next();
      }

      // Vérifier si l'utilisateur a la permission
      if (req.user.roles && req.user.roles.includes(requiredPermission)) {
        return next();
      }

      // Vérifier en base de données si pas en cache
      const result = await db.query(
        `SELECT role FROM user_roles WHERE user_id = $1 AND role = $2`,
        [req.user.userId, requiredPermission],
      );

      if (result.rows.length === 0) {
        return res.status(403).json({
          error: "Permission denied",
          required: requiredPermission,
        });
      }

      next();
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  };
}

/**
 * Middleware pour vérifier que c'est un patient
 */
function requirePatient(req, res, next) {
  if (req.user?.userType !== "patient") {
    return res.status(403).json({ error: "Patient access required" });
  }
  next();
}

/**
 * Middleware pour vérifier que c'est un médecin
 */
function requireDoctor(req, res, next) {
  if (req.user?.userType !== "doctor") {
    return res.status(403).json({ error: "Doctor access required" });
  }
  next();
}

/**
 * Middleware pour vérifier que c'est un pharmacien
 */
function requirePharmacist(req, res, next) {
  if (req.user?.userType !== "pharmacist") {
    return res.status(403).json({ error: "Pharmacist access required" });
  }
  next();
}

/**
 * Middleware pour vérifier que c'est un admin
 */
function requireAdmin(req, res, next) {
  if (req.user?.userType !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
}

/**
 * Middleware pour logger les accès API
 */
function logApiAccess(req, res, next) {
  const start = Date.now();

  res.on("finish", async () => {
    try {
      const duration = Date.now() - start;
      const userId = req.user?.userId || null;

      await db.query(
        `INSERT INTO api_access_logs (user_id, method, path, status_code, duration_ms, ip_address, user_agent, accessed_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
        [
          userId,
          req.method,
          req.path,
          res.statusCode,
          duration,
          req.ip,
          req.get("user-agent"),
        ],
      );
    } catch (error) {
      console.error("Error logging API access:", error);
    }
  });

  next();
}

/**
 * Middleware pour tracer les accès DMP (conformité RGPD/HIPAA)
 */
function traceDMPAccess(req, res, next) {
  // Intercepter les réponses pour logger les accès DMP
  const originalJson = res.json;

  res.json = function (data) {
    // Si c'est une requête DMP, logger l'accès
    if (req.path.includes("/api/dmp/") && req.user) {
      const patientIdMatch = req.path.match(/\/api\/dmp\/([^/]+)/);
      if (patientIdMatch) {
        const patientId = patientIdMatch[1];
        db.query(
          `INSERT INTO dmp_access_logs (patient_id, practitioner_id, action, accessed_at, ip_address)
           VALUES ($1, $2, $3, NOW(), $4)`,
          [patientId, req.user.userId, req.method, req.ip],
        ).catch((err) => console.error("Error logging DMP access:", err));
      }
    }

    return originalJson.call(this, data);
  };

  next();
}

/**
 * Middleware de gestion des erreurs
 */
function errorHandler(err, req, res, next) {
  console.error("Error:", err);

  if (err.name === "UnauthorizedError") {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (err.name === "ValidationError") {
    return res.status(400).json({ error: err.message });
  }

  res.status(500).json({
    error: "Internal server error",
    message: process.env.NODE_ENV === "development" ? err.message : undefined,
  });
}

module.exports = {
  authenticateToken,
  checkPermission,
  requirePatient,
  requireDoctor,
  requirePharmacist,
  requireAdmin,
  logApiAccess,
  traceDMPAccess,
  errorHandler,
};
