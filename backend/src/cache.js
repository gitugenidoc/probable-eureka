const redis = require("redis");

let client;

async function initializeRedis() {
  try {
    client = redis.createClient({
      host: process.env.REDIS_HOST || "localhost",
      port: process.env.REDIS_PORT || 6379,
      socket: {
        reconnectStrategy: (retries) => Math.min(retries * 50, 500),
      },
    });

    client.on("error", (err) => {
      // Avoid spamming the console with connection errors
      if (err.code !== 'ECONNREFUSED') {
        console.log("Redis Client Error", err.message);
      }
    });
    client.on("connect", () => console.log("Redis Client Connected"));

    await client.connect();
    return client;
  } catch (error) {
    console.log("Redis not available locally, bypassing cache/session memory.");
    client = null; // nullify on error to fallback nicely
    return null;
  }
}

function getRedisClient() {
  return client;
}

async function closeRedis() {
  if (client) {
    await client.quit();
    console.log("Redis connection closed");
  }
}

module.exports = {
  initializeRedis,
  closeRedis,
  getRedisClient,
};
