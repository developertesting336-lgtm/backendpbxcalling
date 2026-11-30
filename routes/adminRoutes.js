const express = require("express");
const router = express.Router();
const adminController = require("../controllers/adminController");
const { authenticateToken, requireAdmin } = require("../middleware/authMiddleware");

// All admin routes require valid authentication & admin role
router.use(authenticateToken);
router.use(requireAdmin);

// Admin Agent Management Endpoints
router.get("/agents", adminController.getAllAgents);
router.post("/agents", adminController.createAgent);
router.put("/agents/:id/extension", adminController.updateAgentExtension);
router.put("/agents/:id/password", adminController.resetAgentPassword);
router.delete("/agents/:id", adminController.deleteAgent);

module.exports = router;
