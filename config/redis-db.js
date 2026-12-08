const Redis = require("ioredis");
require("dotenv").config();

const ConnectToredis = process.env.REDIS_URL
  ? new Redis(process.env.REDIS_URL, {
      tls: process.env.REDIS_URL.startsWith("rediss://") ? {} : undefined,
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      retryStrategy(times) {
        return Math.min(times * 500, 5000);
      },
    })
  : new Redis({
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