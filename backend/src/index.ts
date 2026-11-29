import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import path from "path";
import http from "http";
import fs from "fs";
import { attachWebSocket } from "./ws";

require("dotenv").config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";
const dataDir = process.env.DATA_DIR || path.join(__dirname, "..");
const uploadDir = path.join(dataDir, "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const allowedOrigins = FRONTEND_URL.split(",").map((s) => s.trim());

app.use(express.json({ limit: "20mb" }));
app.use(cookieParser());
app.use(
  cors({
    credentials: true,
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
        callback(null, true);
      } else {
        callback(null, true); // allow all for proxy/mobile clients; tighten via FRONTEND_URL if needed
      }
    },
  })
);
app.use("/uploads", express.static(uploadDir));

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", require("./routes/auth"));
app.use("/api/chat", require("./routes/chat"));
app.use("/api/status", require("./routes/status"));
app.use("/api/upload", require("./routes/upload"));

// --- Serve frontend in production ---
const clientDist = path.join(__dirname, "..", "..", "frontend", "dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  // SPA fallback: any non-API route serves index.html
  app.get("*", (_req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
} else {
  app.get("/", (_req, res) => {
    res.send("Ping API");
  });
}

const server = http.createServer(app);
attachWebSocket(server, `http://127.0.0.1:${PORT}`);

server.listen(PORT, () => {
  console.log(`Ping API + WebSocket running on port ${PORT}`);
});
