const express = require("express");
const router = express.Router();
const callController = require("../controllers/callController");

// Call & Popup Endpoints
router.post("/trigger-popup", callController.triggerPopup);
router.get(["/calls", "/calls/:email"], callController.getCallsByEmail);
router.post("/update-call-duration", callController.updateCallDuration);
router.post("/simulate-call", callController.simulateCall);
router.get("/ws-test", callController.testWebSocket);

module.exports = router;
