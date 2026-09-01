const express = require("express");
const router = express.Router();
const os = require("os"); // Import the native OS module
const { submitInspection } = require("../controllers/inspection.controller");
const multer = require("multer");
const { processOcrImage } = require("../controllers/ocr.controller");

router.post("/submit", submitInspection);

// CRITICAL FIX: Save temporarily outside the workspace so VS Code doesn't reload
const upload = multer({ dest: os.tmpdir() });

router.post("/upload", upload.single("document"), processOcrImage);

module.exports = router;