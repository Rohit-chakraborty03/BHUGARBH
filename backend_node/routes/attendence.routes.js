const express = require("express");
const router = express.Router();
const { workerCheckIn,workerCheckOut,processUndergroundScan } = require("../controllers/attendence.controller");


router.post("/check-in", workerCheckIn);
router.post("/check-out",workerCheckOut);
router.post("/underground-scan", processUndergroundScan); // New

module.exports = router;