const express = require("express");
const router = express.Router();
const { getDashboardData, getMapAndAlertsData, getContractorRiskData, submitOMSRData, getMineRiskData, registerAgency } = require("../controllers/dashboard.controller");

router.get("/live-data", getDashboardData);
router.get("/map-data", getMapAndAlertsData);
router.get("/contractor-risk", getContractorRiskData);
router.post("/submit-omsr", submitOMSRData);
router.get("/mine-risk", getMineRiskData);
router.post("/register-agency", registerAgency);

module.exports = router;