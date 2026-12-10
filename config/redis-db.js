const Redis = require("ioredis");
require("dotenv").config();

const redisOptions = {
  connectTimeout: 5000,
  keepAlive: 10000,
  maxRetriesPerRequest: 1,
  enableReadyCheck: true,
  enableOfflineQueue: false,
  retryStrategy(times) {
    return Math.min(times * 500, 5000);
  },
};

const ConnectToredis = process.env.REDIS_URL
  ? new Redis(process.env.REDIS_URL, {
      ...redisOptions,
      tls: process.env.REDIS_URL.startsWith("rediss://") ? {} : undefined,
    })
  : new Redis({
      ...redisOptions,
      host: process.env.REDIS_HOST || "127.0.0.1",
      port: Number(process.env.REDIS_PORT) || 6379,
    });

let isFirstConnect = true;
ConnectToredis.on("connect", () => {
  if (isFirstConnect) {
    console.log("Redis Connected");
    isFirstConnect = false;
  }
});

ConnectToredis.on("error", (err) => {
  console.error("Redis client error:", err.message);
});

module.exports = ConnectToredis;
