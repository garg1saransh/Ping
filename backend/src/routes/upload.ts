import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import authentication from "../middlewares/authentication";

const router = express.Router();

const dataDir = process.env.DATA_DIR || path.join(__dirname, "../..");
const uploadDir = path.join(dataDir, "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });


const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
});

router.post("/", authentication, upload.single("file"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ Status: false, error: "No file uploaded" });
  }
  const ext = path.extname(req.file.filename).toLowerCase();
  let mediaType = "file";
  if ([".jpg", ".jpeg", ".png", ".gif", ".webp"].includes(ext)) mediaType = "image";
  else if ([".mp4", ".webm", ".mov"].includes(ext)) mediaType = "video";
  else if ([".mp3", ".wav", ".ogg", ".webm", ".m4a"].includes(ext))
    mediaType = "audio";

  const mediaUrl = `/uploads/${req.file.filename}`;
  return res.json({ Status: true, mediaUrl, mediaType, name: req.file.originalname });
});

module.exports = router;
