/**
 * Permission Checker Middleware
 * Advanced permission validation with role and context-based access control
 */

const logger = require("pino")();

// Permission matrix: Define what each role can do
const PERMISSION_MATRIX = {
  admin: [
    // User management
    "users:list",
    "users:create",
    "users:read",
    "users:update",
    "users:delete",
    "users:assign_role",
    // Patient management
    "patients:list",
    "patients:read",
    "patients:update",
    // Appointments
    "appointments:list",
    "appointments:read",
    "appointments:create",
    "appointments:update",
    "appointments:delete",
    "appointments:approve",
    // Consultations
    "consultations:list",
    "consultations:read",
    "consultations:create",
    "consultations:update",
    "consultations:delete",
    // Prescriptions
    "prescriptions:list",
    "prescriptions:read",
    "prescriptions:create",
    "prescriptions:update",
    "prescriptions:delete",
    "prescriptions:approve",
    // Pharmacy
    "pharmacy:dispense",
    "pharmacy:manage",
    // Billing
    "invoices:list",
    "invoices:read",
    "invoices:create",
    "invoices:update",
    "invoices:cancel",
    // Analytics
    "analytics:read",
    "reports:generate",
    // System
    "system:config",
    "system:logs",
    "audit:read",
  ],
  doctor: [
    // Patient management
    "patients:list",
    "patients:read",
    "patients:update_medical",
    // Appointments
    "appointments:list",
    "appointments:read",
    "appointments:create",
    "appointments:update",
    // Consultations
    "consultations:list",
    "consultations:read",
    "consultations:create",
    "consultations:update",
    // Prescriptions
    "prescriptions:list",
    "prescriptions:read",
    "prescriptions:create",
    "prescriptions:update",
    "prescriptions:sign",
    // Medical records
    "dpi:read",
    "dpi:update",
    "diagnostics:create",
    // Specialist referrals
    "referrals:list",
    "referrals:create",
    // My profile
    "profile:read",
    "profile:update",
  ],
  pharmacist: [
    // Patient management
    "patients:list",
    "patients:read",
    // Prescriptions
    "prescriptions:list",
    "prescriptions:read",
    "prescriptions:validate",
    // Pharmacy
    "pharmacy:list",
    "pharmacy:dispense",
    "pharmacy:inventory",
    "pharmacy:report",
    // Medications
    "medications:list",
    "medications:read",
    "medications:check_interactions",
    // My profile
    "profile:read",
    "profile:update",
  ],
  patient: [
    // Own data
    "patients:read_own",
    "patients:update_own",
    // Own appointments
    "appointments:list_own",
    "appointments:create",
    "appointments:cancel_own",
    // Own medical records
    "dpi:read_own",
    // Own prescriptions
    "prescriptions:list_own",
    // Own profile
    "profile:read",
    "profile:update",
  ],
  staff: [
    // Patient management
    "patients:list",
    "patients:read",
    // Appointments
    "appointments:list",
    "appointments:create",
    "appointments:update",
    // Consultations support
    "consultations:list",
    "consultations:read",
    // My profile
    "profile:read",
    "profile:update",
  ],
};

/**
 * Check if user has permission
 * @param {Object} user - User object with roles
 * @param {string} permission - Permission to check (e.g., "patients:read")
 * @returns {boolean} True if user has permission
 */
const hasPermission = (user, permission) => {
  if (!user || !user.roles) {
    return false;
  }

  // Admin has all permissions
  if (user.roles.includes("admin")) {
    return true;
  }

  // Check each role
  for (const role of user.roles) {
    if (
      PERMISSION_MATRIX[role] &&
      PERMISSION_MATRIX[role].includes(permission)
    ) {
      return true;
    }
  }

  return false;
};

/**
 * Check if user can access a specific resource (ownership check)
 * @param {Object} user - User object
 * @param {Object} resource - Resource object with owner/patient info
 * @param {string} resourceType - Type of resource (patient, appointment, etc)
 * @returns {boolean} True if user can access
 */
const canAccessResource = (user, resource, resourceType) => {
  // Admin can access everything
  if (user.roles.includes("admin")) {
    return true;
  }

  // Check resource ownership
  switch (resourceType) {
    case "patient":
      // Patient can only access own record
      if (
        user.roles.includes("patient") &&
        resource.patientId === user.userId
      ) {
        return true;
      }
      // Doctors/staff can access any patient in their hospital
      if (
        (user.roles.includes("doctor") || user.roles.includes("staff")) &&
        resource.hospitalId === user.hospitalId
      ) {
        return true;
      }
      break;

    case "appointment":
      // Patient can only access own appointments
      if (
        user.roles.includes("patient") &&
        resource.patientId === user.userId
      ) {
        return true;
      }
      // Doctor can access appointments for own patients
      if (
        user.roles.includes("doctor") &&
        resource.hospitalId === user.hospitalId
      ) {
        return true;
      }
      // Staff can access appointments in their hospital
      if (
        user.roles.includes("staff") &&
        resource.hospitalId === user.hospitalId
      ) {
        return true;
      }
      break;

    case "prescription":
      // Patient can only access own prescriptions
      if (
        user.roles.includes("patient") &&
        resource.patientId === user.userId
      ) {
        return true;
      }
      // Doctor can access own prescriptions
      if (user.roles.includes("doctor") && resource.doctorId === user.userId) {
        return true;
      }
      // Pharmacist can access prescriptions in their hospital
      if (
        user.roles.includes("pharmacist") &&
        resource.hospitalId === user.hospitalId
      ) {
        return true;
      }
      break;

    default:
      return false;
  }

  return false;
};

/**
 * Middleware: Check permission
 */
const checkPermission = (requiredPermission) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Unauthorized: No user context" });
    }

    if (!hasPermission(req.user, requiredPermission)) {
      logger.warn(
        {
          username: req.user.username,
          requiredPermission,
          roles: req.user.roles,
        },
        "Permission denied",
      );
      return res
        .status(403)
        .json({ error: `Permission denied: ${requiredPermission}` });
    }

    next();
  };
};

/**
 * Middleware: Check multiple permissions (OR logic)
 */
const checkAnyPermission = (permissions) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const hasAny = permissions.some((perm) => hasPermission(req.user, perm));

    if (!hasAny) {
      logger.warn(
        {
          username: req.user.username,
          permissions,
          roles: req.user.roles,
        },
        "Permission denied (any permission)",
      );
      return res.status(403).json({ error: "Permission denied" });
    }

    next();
  };
};

/**
 * Middleware: Check multiple permissions (AND logic)
 */
const checkAllPermissions = (permissions) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const hasAll = permissions.every((perm) => hasPermission(req.user, perm));

    if (!hasAll) {
      logger.warn(
        {
          username: req.user.username,
          permissions,
          roles: req.user.roles,
        },
        "Permission denied (all permissions)",
      );
      return res.status(403).json({ error: "Permission denied" });
    }

    next();
  };
};

/**
 * Get all permissions for a role
 */
const getPermissionsForRole = (role) => {
  return PERMISSION_MATRIX[role] || [];
};

/**
 * Get all permissions for user's roles
 */
const getUserPermissions = (user) => {
  const permissions = new Set();

  if (user.roles) {
    user.roles.forEach((role) => {
      const rolePermissions = getPermissionsForRole(role);
      rolePermissions.forEach((perm) => permissions.add(perm));
    });
  }

  return Array.from(permissions).sort();
};

module.exports = {
  hasPermission,
  canAccessResource,
  checkPermission,
  checkAnyPermission,
  checkAllPermissions,
  getPermissionsForRole,
  getUserPermissions,
  PERMISSION_MATRIX,
};
