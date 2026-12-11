const Redis = require("ioredis");
require("dotenv").config();

const redisOptions = {
  connectTimeout: 5000,
  keepAlive: 10000,
  maxRetriesPerRequest: 1,
  enableReadyCheck: true,
  enableOfflineQueue: false,
  tls: {},
  retryStrategy(times) {
    return Math.min(times * 500, 5000);
  },
};

const ConnectToredis = new Redis(process.env.REDIS_URL, {
  ...redisOptions,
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
