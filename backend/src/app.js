const express = require("express");
const cors = require("cors");
const pool = require("./config/db");

const app = express();

app.use(cors({
    origin: "http://localhost:5173"
}));

app.use(express.json());

app.get("/", (req, res) => {
res.json({
message: "Welcome to CodeArena API!"
});
});

app.get("/api/health/db", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT current_database(), NOW()"
        );

        res.json({
            message: "Database connection successful!",
            database: result.rows[0].current_database,
            time: result.rows[0].now
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Database connection failed"
        });
    }
});

module.exports = app;
