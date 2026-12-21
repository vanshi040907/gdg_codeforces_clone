require("dotenv").config();

const app = require("./app");
const pool = require("./config/db");

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
    console.log(`CodeArena server running on http://localhost:${PORT}`);
});

// Graceful shutdown: stop accepting requests, finish current ones, close DB connections.
function shutdown(signal) {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
        await pool.end();
        process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));