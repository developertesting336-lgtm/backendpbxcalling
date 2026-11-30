// ============== CTI SERVER - Node.js Backend ==============
const dns = require("dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]); // Fix for querySrv ECONNREFUSED on MongoDB Atlas SRV records
require("dotenv").config();

const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const mongoose = require("mongoose");
const cors = require("cors");
const morgan = require("morgan");
const path = require("path");

// Routes & Services
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const callRoutes = require("./routes/callRoutes");
const extensionRoutes = require("./routes/extensionRoutes");
const systemController = require("./controllers/systemController");
const {
  freshdeskClients,
  handleCallAction,
} = require("./services/websocketService");

const app = express();
app.use(morgan("combined"));
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

// Cookie parser middleware (with graceful fallback if not yet installed)
try {
  const cookieParser = require("cookie-parser");
  app.use(cookieParser());
} catch (e) {
  // authMiddleware includes a fallback raw cookie parser
}

// Serve Frontend Static Files
app.use(express.static(path.join(__dirname, "public")));

// Direct Frontend Page Routes
app.get("/login", (req, res) => res.sendFile(path.join(__dirname, "public", "login.html")));
app.get("/signup", (req, res) => res.sendFile(path.join(__dirname, "public", "signup.html")));
app.get("/dashboard", (req, res) => res.sendFile(path.join(__dirname, "public", "dashboard.html")));

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api", callRoutes);
app.use("/api", extensionRoutes);

// System & Health Endpoints
app.get("/api/status", systemController.getServerStatus);
app.get("/api/test", systemController.getTestInfo);
app.get("/api/info", systemController.getApiInfo);
app.get("/health", systemController.getHealth);

// Database Connection
mongoose
  .connect(process.env.DATABASE_URL, {})
  .then(() => console.log("✅ DB connected"))
  .catch((err) => console.log("❌ DB Error => ", err));

// HTTP & WebSocket Server
const server = http.createServer(app);
const wss = new WebSocket.Server({
  server: server,
  perMessageDeflate: false,
});

// Heartbeat keep-alive (prevents Render/proxies from dropping idle WebSocket connections)
const heartbeatInterval = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

wss.on("close", () => {
  clearInterval(heartbeatInterval);
});

// WebSocket Connection Lifecycle
wss.on("connection", (ws, req) => {
  console.log("✅ New Freshdesk client connected");
  console.log("📡 Client IP:", req.socket.remoteAddress);

  ws.isAlive = true;
  ws.on("pong", () => {
    ws.isAlive = true;
  });

  freshdeskClients.add(ws);

  // Send welcome message
  ws.send(
    JSON.stringify({
      event: "connected",
      message: "Connected to CTI Server",
      timestamp: new Date().toISOString(),
      server: "Xorcom PBX CTI Server",
    })
  );

  ws.on("message", (message) => {
    try {
      const data = JSON.parse(message);
      console.log("📨 Received from Freshdesk:", data);

      if (data.type === "register") {
        ws.send(
          JSON.stringify({
            event: "registered",
            message: "Connected to CTI Server",
            clientId: Date.now().toString(),
          })
        );
      }

      if (data.type === "call_action") {
        handleCallAction(data, ws);
      }
    } catch (error) {
      console.error("Error processing message:", error);
    }
  });

  ws.on("close", () => {
    console.log("❌ Freshdesk client disconnected");
    freshdeskClients.delete(ws);
    console.log("📊 Active connections:", freshdeskClients.size);
  });

  ws.on("error", (error) => {
    console.error("WebSocket error:", error);
  });
});

// Server Start
const PORT = process.env.PORT || 8080;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`
  ╔══════════════════════════════════════════╗
  ║        🚀 CTI Server Started!           ║
  ╠══════════════════════════════════════════╣
  ║ Port: ${PORT}                                ║
  ║ Local: http://localhost:${PORT}              ║
  ║ Portal: http://localhost:${PORT}/login       ║
  ╠══════════════════════════════════════════╣
  ║         📋 Available Endpoints           ║
  ╠══════════════════════════════════════════╣
  ║ 🖥️ GET  /login, /signup, /dashboard       ║
  ║ 🔐 POST /api/auth/login, /signup         ║
  ║ 👤 GET  /api/auth/me                     ║
  ║ 👑 GET  /api/admin/agents                ║
  ║ 🔔 POST /api/trigger-popup               ║
  ║ 💚 GET  /health                          ║

  `);

  setTimeout(() => {
    console.log("\n✅ Server ready for connections!");
    console.log("📡 Waiting for Freshdesk app to connect...");
  }, 1000);
});
