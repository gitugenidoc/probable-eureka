const { verifyToken, getUserWithPermissions } = require("../lib/token-service");

// Authenticate Token Middleware
async function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: "Access token required" });
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(403).json({ error: "Invalid or expired token" });
  }

  // Fetch user with permissions
  const user = await getUserWithPermissions(decoded.userId);
  if (!user) {
    return res.status(403).json({ error: "User not found or inactive" });
  }

  // Attach user to request
  req.user = {
    id: user.id,
    email: user.email,
    firstName: user.first_name,
    lastName: user.last_name,
    hospitalId: user.hospital_id,
    roleCode: user.role_code,
    permissions: user.permissions || [],
  };

  // Log access
  const { publishEvent } = require("../events/kafka-client");
  try {
    await publishEvent("access.log", req.user.id, {
      userId: req.user.id,
      action: "API_ACCESS",
      endpoint: req.path,
      method: req.method,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Failed to log access:", err);
  }

  next();
}

// RBAC Middleware - Check specific permission
function rbacMiddleware(requiredPermission) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const permissions = req.user.permissions || [];
    if (!permissions.includes(requiredPermission)) {
      return res.status(403).json({
        error: `Permission denied: ${requiredPermission} required`,
      });
    }

    next();
  };
}

// Admin only middleware
function adminOnly(req, res, next) {
  if (req.user?.roleCode !== "admin") {
    return res.status(403).json({ error: "Admin role required" });
  }
  next();
}

module.exports = {
  authenticateToken,
  rbacMiddleware,
  adminOnly,
};
