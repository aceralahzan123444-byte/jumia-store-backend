const { Pool } = require("pg");
require("dotenv").config();

// Connecting To PostgreSQL
const pool = new Pool({
  connectionString: process.env.Postgres_URL,
});

// Checking PostgreSQL Connection
pool
  .connect()
  .then(() => console.log("PostgreSQL Connected Successfully..."))
  .catch((err) => console.error("PostgreSQL Connection Error:", err));

module.exports = pool;
