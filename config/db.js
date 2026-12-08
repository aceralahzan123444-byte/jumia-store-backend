const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool({
  connectionString: process.env.Postgres_URL,
  ssl: process.env.Postgres_URL ? { rejectUnauthorized: false } : false,
});

pool
  .connect()
  .then(() => console.log("PostgreSQL Connected Successfully..."))
  .catch((err) => console.error("PostgreSQL Connection Error:", err));

module.exports = pool;
