const express = require("express");
const router = express.Router();
const {registerWorker,getWorkerById}=require("../controllers/worker.controller");

router.post("/register",registerWorker);
router.get("/:id",getWorkerById);

module.exports= router;