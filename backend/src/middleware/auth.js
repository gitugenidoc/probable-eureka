const { verifyToken, getUserWithPermissions } = require("../lib/token-service");
const { getUserPermissions } = require("./permission-checker");

function buildUserContext(user) {
  const roles = user.roles || (user.roleCode ? [user.roleCode] : []);
  const permissions =
    user.permissions && user.permissions.length > 0
      ? user.permissions
      : getUserPermissions({ roles });

  return {
    id: user.id || user.userId || user.username,
    userId: user.userId || user.id || user.username,
    username: user.username,
    email: user.email,
    displayName: user.displayName || user.username || user.email,
    firstName: user.first_name || user.firstName,
    lastName: user.last_name || user.lastName,
    hospitalId: user.hospital_id || user.hospitalId || user.hospital,
    hospital: user.hospital || user.hospital_id || user.hospitalId,
    roleCode: user.role_code || user.roleCode || roles[0],
    role: user.role || user.role_code || user.roleCode || roles[0],
    roles,
    permissions,
  };
}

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

  if (!decoded.userId && (decoded.username || decoded.email)) {
    req.user = buildUserContext({
      id: decoded.username || decoded.email,
      userId: decoded.userId || decoded.username || decoded.email,
      username: decoded.username,
      email: decoded.email,
      displayName: decoded.displayName,
      hospital: decoded.hospital,
      hospitalId: decoded.hospitalId,
      roleCode: decoded.roleCode,
      role: decoded.role,
      roles: decoded.roles || [],
      permissions: decoded.permissions || [],
    });
  } else {
    const user = await getUserWithPermissions(decoded.userId);
    if (!user) {
      return res.status(403).json({ error: "User not found or inactive" });
    }

    req.user = buildUserContext(user);
  }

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

function checkPermission(requiredPermission) {
  return rbacMiddleware(requiredPermission);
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
  checkPermission,
  adminOnly,
};
