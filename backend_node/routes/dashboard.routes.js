const express = require("express");
const router = express.Router();
const { getDashboardData, getMapAndAlertsData } = require("../controllers/dashboard.controller");

router.get("/live-data", getDashboardData);
router.get("/map-data", getMapAndAlertsData);

module.exports = router;