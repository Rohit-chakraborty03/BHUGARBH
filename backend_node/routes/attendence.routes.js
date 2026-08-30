const express = require("express");
const router = express.Router();
const { workerCheckIn,workerCheckOut } = require("../controllers/attendence.controller");


router.post("/check-in", workerCheckIn);
router.post("/check-out",workerCheckOut)

module.exports = router;