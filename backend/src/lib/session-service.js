/**
 * Session Service
 * Manages user sessions in Redis
 * Handles session creation, validation, and cleanup
 */

const crypto = require("crypto");
const logger = require("pino")();

let redisClient = null;

/**
 * Initialize session service with Redis client
 */
const initialize = (redis) => {
  redisClient = redis;
};

/**
 * Create a new session
 * @param {Object} user - User object from LDAP
 * @param {string} hospitalId - Hospital ID
 * @returns {Promise<Object>} Session object with tokens
 */
const createSession = async (user, hospitalId) => {
  const sessionId = crypto.randomBytes(32).toString("hex");
  const sessionKey = `session:${sessionId}`;
  const userKey = `user:${user.username}:sessions`;

  const sessionData = {
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    phone: user.phone,
    department: user.department,
    roles: JSON.stringify(user.roles),
    hospitalId,
    hospital: user.hospital,
    createdAt: new Date().toISOString(),
    lastActivity: new Date().toISOString(),
  };

  if (!redisClient) {
    logger.info("MOCK SESSION CREATED.");
    return {
      sessionId,
      user: sessionData, 
    };
  }

  // Store session (expire in 8 hours)
  await redisClient.setex(sessionKey, 8 * 60 * 60, JSON.stringify(sessionData));

  // Add to user's session list (for multi-session tracking)
  await redisClient.lpush(userKey, sessionId);
  await redisClient.ltrim(userKey, 0, 4); // Keep only last 5 sessions
  await redisClient.expire(userKey, 30 * 24 * 60 * 60); // 30 days TTL

  // Store reverse mapping for quick lookup
  const reverseKey = `sessionmap:${user.username}`;
  await redisClient.setex(reverseKey, 8 * 60 * 60, sessionId);

  logger.info(
    { username: user.username, sessionId: sessionId.substring(0, 8) },
    "Session created",
  );

  return {
    sessionId,
    user: sessionData,
  };
};

/**
 * Get session data
 */
const getSession = async (sessionId) => {
  if (!redisClient) {
    return {
      username: "mock",
      email: "mock@mock.ma",
      roles: JSON.stringify(["admin"]),
      hospitalId: "HCK"
    };
  }

  const sessionKey = `session:${sessionId}`;
  const data = await redisClient.get(sessionKey);

  if (!data) {
    return null;
  }

  const session = JSON.parse(data);
  session.roles = JSON.parse(session.roles);

  // Update last activity
  await redisClient.setex(
    sessionKey,
    8 * 60 * 60,
    JSON.stringify({
      ...session,
      lastActivity: new Date().toISOString(),
    }),
  );

  return session;
};

/**
 * Validate session
 */
const validateSession = async (sessionId) => {
  const session = await getSession(sessionId);
  return session !== null;
};

/**
 * Destroy session
 */
const destroySession = async (sessionId, username) => {
  if (!redisClient) {
    throw new Error("Session service not initialized");
  }

  const sessionKey = `session:${sessionId}`;
  const userKey = `user:${username}:sessions`;
  const reverseKey = `sessionmap:${username}`;

  await redisClient.del(sessionKey);
  await redisClient.lrem(userKey, 1, sessionId);
  await redisClient.del(reverseKey);

  logger.info(
    { username, sessionId: sessionId.substring(0, 8) },
    "Session destroyed",
  );
};

/**
 * Destroy all user sessions (logout from all devices)
 */
const destroyAllUserSessions = async (username) => {
  if (!redisClient) {
    throw new Error("Session service not initialized");
  }

  const userKey = `user:${username}:sessions`;
  const sessionIds = await redisClient.lrange(userKey, 0, -1);

  for (const sessionId of sessionIds) {
    const sessionKey = `session:${sessionId}`;
    await redisClient.del(sessionKey);
  }

  await redisClient.del(userKey);
  await redisClient.del(`sessionmap:${username}`);

  logger.info({ username }, "All sessions destroyed");
};

/**
 * Get user's active sessions
 */
const getUserSessions = async (username) => {
  if (!redisClient) {
    throw new Error("Session service not initialized");
  }

  const userKey = `user:${username}:sessions`;
  const sessionIds = await redisClient.lrange(userKey, 0, -1);

  const sessions = [];
  for (const sessionId of sessionIds) {
    const session = await getSession(sessionId);
    if (session) {
      sessions.push({
        sessionId,
        createdAt: session.createdAt,
        lastActivity: session.lastActivity,
        hospital: session.hospital,
      });
    }
  }

  return sessions;
};

/**
 * Extend session expiration (keep-alive)
 */
const extendSession = async (sessionId) => {
  if (!redisClient) {
    throw new Error("Session service not initialized");
  }

  const sessionKey = `session:${sessionId}`;
  const data = await redisClient.get(sessionKey);

  if (!data) {
    return false;
  }

  await redisClient.expire(sessionKey, 8 * 60 * 60);
  return true;
};

/**
 * Clean up expired sessions for a user
 */
const cleanupUserSessions = async (username) => {
  if (!redisClient) {
    throw new Error("Session service not initialized");
  }

  const userKey = `user:${username}:sessions`;
  const sessionIds = await redisClient.lrange(userKey, 0, -1);

  let cleanedCount = 0;
  for (const sessionId of sessionIds) {
    const session = await getSession(sessionId);
    if (!session) {
      await redisClient.lrem(userKey, 1, sessionId);
      cleanedCount++;
    }
  }

  logger.info({ username, cleanedCount }, "Cleaned up expired sessions");
  return cleanedCount;
};

module.exports = {
  initialize,
  createSession,
  getSession,
  validateSession,
  destroySession,
  destroyAllUserSessions,
  getUserSessions,
  extendSession,
  cleanupUserSessions,
};
