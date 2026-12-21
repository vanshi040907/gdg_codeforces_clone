require("dotenv").config(); // safe even if app.js already loaded it
const { Pool, types } = require("pg");

// BIGINT (our id columns) comes back as a string by default. Convert it to a number.
types.setTypeParser(20, (value) => parseInt(value, 10));

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

pool.on("connect", () => {
    console.log("Connected to PostgreSQL");
});

pool.on("error", (err) => {
    console.error("Unexpected PostgreSQL error:", err);
});

module.exports = pool;