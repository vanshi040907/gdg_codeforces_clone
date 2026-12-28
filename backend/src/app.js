require("dotenv").config(); // loads the .env file

// Stop early with a clear message if .env is incomplete.
const required = ["DATABASE_URL", "ACCESS_TOKEN_SECRET", "REFRESH_TOKEN_SECRET"];
const missing = required.filter((name) => !process.env[name]);
if (missing.length > 0) {
    console.error("Missing in .env: " + missing.join(", "));
    process.exit(1);
}

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const pool = require("./config/db");

const app = express();

// credentials: true lets the browser send the refresh-token cookie
app.use(cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    credentials: true
}));
app.use(express.json());   // reads JSON request bodies into req.body
app.use(cookieParser());   // reads cookies into req.cookies


app.get("/", (req, res) => {
    res.json({
        message: "Welcome to CodeArena API!"
    });
});

// Simple health check (used by the test script, later by Nginx)
app.get("/api/health", async (req, res) => {
    try {
        await pool.query("SELECT 1");
        res.json({ status: "ok", database: "up" });
    } catch (error) {
        res.status(503).json({ status: "error", database: "down" });
    }
});

// Your original database check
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


app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/users", require("./routes/user.routes"));
app.use("/api/submissions", require("./routes/submission.routes"));
app.use("/api/problems", require("./routes/problem.routes"));
app.use("/api/contests", require("./routes/contest.routes"));
// teammates: mount problems / submissions / contests routes here

// unknown URL
app.use((req, res) => res.status(404).json({ error: "Route not found" }));

// any error thrown inside a route ends up here
app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ error: "Invalid JSON" });
    }
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
});

module.exports = app;