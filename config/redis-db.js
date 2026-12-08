const redis = require("ioredis");
const ConnectToredis = new redis({
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: process.env.REDIS_PORT || 6379,
});
ConnectToredis.on("connect", () => {
  console.log("Redis Connected");
});
ConnectToredis.on("error", (err) => {
  console.log("Redis Error", err);
});
module.exports = ConnectToredis;
