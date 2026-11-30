const express = require("express");
const router = express.Router();
const extensionController = require("../controllers/extensionController");

// Extension Management Endpoints
router.get("/extension-emails", extensionController.getTodayExtensions);
router.post("/extensions", extensionController.createExtension);

module.exports = router;
