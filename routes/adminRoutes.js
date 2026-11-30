const express = require("express");
const router = express.Router();
const adminController = require("../controllers/adminController");
const { authenticateToken, requireAdmin, requireSelfOrAdmin } = require("../middleware/authMiddleware");

// All routes require valid authentication
router.use(authenticateToken);

// Admin-only management endpoints
router.get("/agents", requireAdmin, adminController.getAllAgents);
router.post("/agents", requireAdmin, adminController.createAgent);
router.put("/agents/:id/password", requireAdmin, adminController.resetAgentPassword);
router.delete("/agents/:id", requireAdmin, adminController.deleteAgent);

// Only that agent themselves OR an admin can update this extension
router.put("/agents/:id/extension", requireSelfOrAdmin, adminController.updateAgentExtension);

module.exports = router;
