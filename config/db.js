const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool({
  connectionString: process.env.Postgres_URL,
  ssl: process.env.Postgres_URL ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  keepAlive: true,
});

pool.on("error", (err) => {
  console.error("Unexpected PG pool error:", err.message);
});

module.exports = pool;
