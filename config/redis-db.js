const Redis = require("ioredis");
require("dotenv").config();

const ConnectToredis = process.env.REDIS_URL
  ? new Redis(process.env.REDIS_URL, {
      tls: process.env.REDIS_URL.startsWith("rediss://") ? {} : undefined,
      maxRetriesPerRequest: null,
    })
  : new Redis({
      host: process.env.REDIS_HOST || "127.0.0.1",
      port: Number(process.env.REDIS_PORT) || 6379,
    });

ConnectToredis.on("connect", () => {
  console.log("Redis Connected");
});

ConnectToredis.on("error", (err) => {
  console.error("Redis Error:", err);
});

module.exports = ConnectToredis;
