const { freshdeskClients, activeCalls } = require("../services/websocketService");

// 🔹 Server Status
function getServerStatus(req, res) {
  res.json({
    status: "running",
    timestamp: new Date().toISOString(),
    clients: freshdeskClients.size,
    activeCalls: activeCalls.size,
    uptime: process.uptime(),
    endpoints: [
      { method: "POST", path: "/api/trigger-popup", desc: "Trigger popup" },
      { method: "POST", path: "/api/simulate-call", desc: "Simulate full call" },
      { method: "GET", path: "/api/status", desc: "Server status" },
      { method: "GET", path: "/api/test", desc: "Test endpoint" },
    ],
  });
}

// 🔹 Test Documentation & Sample Payloads
function getTestInfo(req, res) {
  res.json({
    message: "🎉 CTI Server is running!",
    timestamp: new Date().toISOString(),
    server: "Xorcom PBX CTI Integration",
    version: "1.0.0",
    endpoints: {
      triggerPopup: {
        method: "POST",
        url: "/api/trigger-popup",
        body: {
          requester_phone: "+250788314777",
          responder_email: "agent@example.com",
          call_reference_id: "777777777",
        },
      },
      simulateCall: {
        method: "POST",
        url: "/api/simulate-call",
        body: {
          requester_phone: "+250788314777",
          responder_email: "agent@example.com",
          call_reference_id: "777777777",
          duration: 30,
        },
      },
      status: { method: "GET", url: "/api/status" },
    },
  });
}

// 🔹 Health Check
function getHealth(req, res) {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    connections: freshdeskClients.size,
  });
}

// 🔹 Root / API Directory
function getApiInfo(req, res) {
  res.json({
    message: "🚀 CTI Server is running!",
    status: "online",
    portal: "/login",
    health: "/health",
    test: "/api/test",
    endpoints: [
      { method: "GET", path: "/login", desc: "Agent Login Portal" },
      { method: "GET", path: "/signup", desc: "Agent Signup Portal" },
      { method: "GET", path: "/dashboard", desc: "Agent Dashboard" },
      { method: "POST", path: "/api/auth/signup", desc: "Agent Registration" },
      { method: "POST", path: "/api/auth/login", desc: "Agent Login" },
      { method: "GET", path: "/api/auth/me", desc: "Current Agent Profile" },
      { method: "PUT", path: "/api/auth/extension", desc: "Update Current Agent Extension" },
      { method: "GET", path: "/api/admin/agents", desc: "Admin: List All Agents" },
      { method: "POST", path: "/api/admin/agents", desc: "Admin: Create Agent" },
      { method: "PUT", path: "/api/admin/agents/:id/extension", desc: "Admin: Update Agent Extension" },
      { method: "PUT", path: "/api/admin/agents/:id/password", desc: "Admin: Reset Agent Password" },
      { method: "DELETE", path: "/api/admin/agents/:id", desc: "Admin: Delete Agent" },
      { method: "POST", path: "/api/trigger-popup", desc: "Trigger CTI popup" },
      { method: "POST", path: "/api/update-call-duration", desc: "Update call duration" },
      { method: "POST", path: "/api/extensions", desc: "Register extension" },
    ],
  });
}

module.exports = {
  getServerStatus,
  getTestInfo,
  getHealth,
  getApiInfo,
};
