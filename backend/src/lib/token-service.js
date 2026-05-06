const jwt = require("jsonwebtoken");
const { query } = require("../db");
const { getRedisClient } = require("../cache");

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-in-production";
const JWT_EXPIRY = process.env.JWT_EXPIRY || "15m";
const JWT_REFRESH_EXPIRY = process.env.JWT_REFRESH_EXPIRY || "7d";

// Generate JWT Token
function generateToken(payloadOrUserId, hospitalIdOrExpiry, maybeExpiry) {
  if (typeof payloadOrUserId === "object" && payloadOrUserId !== null) {
    return jwt.sign(payloadOrUserId, JWT_SECRET, {
      expiresIn: hospitalIdOrExpiry || JWT_EXPIRY,
    });
  }

  return jwt.sign(
    { userId: payloadOrUserId, hospitalId: hospitalIdOrExpiry },
    JWT_SECRET,
    {
      expiresIn: maybeExpiry || JWT_EXPIRY,
    },
  );
}

// Generate Refresh Token
function generateRefreshToken(userId, hospitalId) {
  return jwt.sign({ userId, hospitalId, type: "refresh" }, JWT_SECRET, {
    expiresIn: JWT_REFRESH_EXPIRY,
  });
}

// Verify Token
function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
}

// Get user with role and permissions
async function getUserWithPermissions(userId) {
  try {
    const result = await query(
      `
      SELECT 
        u.id, u.email, u.first_name, u.last_name, u.hospital_id, u.role_id,
        r.code as role_code, r.permissions
      FROM users u
      LEFT JOIN roles r ON u.role_id = r.id
      WHERE u.id = $1 AND u.is_active = TRUE
    `,
      [userId],
    );

    if (result.rows.length === 0) return null;
    return result.rows[0];
  } catch (error) {
    console.error("Error fetching user:", error);
    return null;
  }
}

module.exports = {
  generateToken,
  generateRefreshToken,
  verifyToken,
  getUserWithPermissions,
  JWT_SECRET,
  JWT_EXPIRY,
  JWT_REFRESH_EXPIRY,
};
