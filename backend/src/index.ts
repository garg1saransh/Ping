import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import path from "path";
require("dotenv").config();

const app = express();

app.use(express.json({ limit: "20mb" }));
app.use(cookieParser());
app.use(
  cors({
    credentials: true,
    origin: "http://localhost:5173",
  })
);
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

app.get("/", (_req, res) => {
  res.send("Ping API");
});

app.use("/api/auth", require("./routes/auth"));
app.use("/api/chat", require("./routes/chat"));
app.use("/api/status", require("./routes/status"));
app.use("/api/upload", require("./routes/upload"));

app.listen(3000, () => {
  console.log("Server is running on http://localhost:3000");
});
