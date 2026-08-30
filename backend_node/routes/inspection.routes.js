const express = require("express");
const router = express.Router();
const { submitInspection } = require("../controllers/inspection.controller");
const multer = require("multer");
const { processOcrImage } = require("../controllers/ocr.controller");

router.post("/submit", submitInspection);


const upload = multer({ dest: "uploads/" });

router.post("/upload", upload.single("document"), processOcrImage);


module.exports = router;
