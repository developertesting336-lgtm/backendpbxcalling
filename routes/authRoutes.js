const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const { authenticateToken } = require("../middleware/authMiddleware");

// Authentication & Agent Profile Endpoints
router.post("/signup", authController.signup);
router.post("/login", authController.login);
router.post("/logout", authController.logout);
router.get("/me", authenticateToken, authController.getMe);
router.put("/extension", authenticateToken, authController.updateMyExtension);
router.put("/change-password", authenticateToken, authController.changePassword);

module.exports = router;
