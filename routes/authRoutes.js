const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const { authenticateToken } = require("../middleware/authMiddleware");

// Authentication & Agent Profile Endpoints
router.post("/signup", authController.signup);
router.post("/login", authController.login);
router.get("/me", authenticateToken, authController.getMe);
router.put("/extension", authenticateToken, authController.updateMyExtension);

module.exports = router;
