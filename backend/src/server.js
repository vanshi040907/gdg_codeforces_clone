
require("dotenv").config();

const http = require("http");
const app = require("./app");
const pool = require("./config/db");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");

const PORT = process.env.PORT || 5000;

// Create one HTTP server using our Express app.
const server = http.createServer(app);

// Attach Socket.IO to the HTTP server.
const io = new Server(server, {
    cors: {
        origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
        credentials: true
    }
});
app.set("io", io);
// Authenticate every incoming Socket.IO connection.
io.use((socket, next) => {
    try {
        const token = socket.handshake.auth?.token;

        if (!token) {
            return next(new Error("Authentication required"));
        }

        const payload = jwt.verify(
            token,
            process.env.ACCESS_TOKEN_SECRET
        );

        const userId = Number(payload.sub);

        if (
            !Number.isSafeInteger(userId) ||
            userId <= 0 ||
            !["user", "admin"].includes(payload.role)
        ) {
            return next(new Error("Invalid token payload"));
        }

        socket.data.user = {
            id: userId,
            role: payload.role
        };

        next();

    } catch (error) {
        next(new Error("Invalid or expired token"));
    }
});
// Handle authenticated Socket.IO connections.
io.on("connection", (socket) => {
    const userId = socket.data.user.id;

    socket.join(`user:${userId}`);

    console.log(`User ${userId} connected:`, socket.id);

    socket.on("disconnect", () => {
        console.log(`User ${userId} disconnected:`, socket.id);
    });
});

// Start the server.
server.listen(PORT, () => {
    console.log(`CodeArena server running on http://localhost:${PORT}`);
});

// Graceful shutdown.
function shutdown(signal) {
    console.log(`${signal} received, shutting down...`);

    io.close(async () => {
        await pool.end();
        process.exit(0);
    });

    setTimeout(() => process.exit(1), 10000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
