const express = require("express");
const cors = require("cors");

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

module.exports = app;