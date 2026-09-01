const express = require("express");
const router = express.Router();
const os = require("os");
const multer = require("multer");
const { getTickets, submitFix, approveTicket, rejectTicket } = require("../controllers/tickets.controller");

const upload = multer({ dest: os.tmpdir() });

router.get("/", getTickets);
router.post("/fix", upload.single("proof_image"), submitFix);
router.post("/approve", approveTicket);
router.post("/reject", rejectTicket);

module.exports = router;