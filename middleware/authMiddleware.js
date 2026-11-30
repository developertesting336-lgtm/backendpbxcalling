let jwt;
try {
  jwt = require("jsonwebtoken");
} catch (e) {
  // handled dynamically in middleware
}

const JWT_SECRET = process.env.JWT_SECRET || "freshworks_cti_super_secret_jwt_key_2026";

// Helper to extract cookies from raw header if cookie-parser is not installed
function parseCookies(cookieHeader) {
  const list = {};
  if (!cookieHeader) return list;

  cookieHeader.split(";").forEach((cookie) => {
    let [name, ...rest] = cookie.split("=");
    name = name?.trim();
    if (!name) return;
    const value = rest.join("=").trim();
    if (!value) return;
    list[name] = decodeURIComponent(value);
  });

  return list;
}

function authenticateToken(req, res, next) {
  if (!jwt) {
    return res.status(500).json({
      success: false,
      message: "jsonwebtoken package is not installed. Please run 'npm install' on server.",
    });
  }

  // 1. Try to get token from parsed cookies (if cookie-parser middleware is active)
  let token = req.cookies?.token;

  // 2. Fallback: Parse raw Cookie header directly
  if (!token && req.headers.cookie) {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies.token;
  }

  // 3. Fallback: Check Authorization header
  if (!token) {
    const authHeader = req.headers["authorization"];
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.split(" ")[1];
    }
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authentication required. Please log in.",
    });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({
        success: false,
        message: "Invalid or expired session. Please log in again.",
      });
    }

    req.user = user;
    next();
  });
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Access denied. Admin privileges required.",
    });
  }
  next();
}

// Ensures only the agent themselves OR an admin can update/access the target resource
function requireSelfOrAdmin(req, res, next) {
  const targetId = req.params.id;

  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  const isSelf = String(req.user.id) === String(targetId);
  const isAdmin = req.user.role === "admin";

  if (isSelf || isAdmin) {
    return next();
  }

  return res.status(403).json({
    success: false,
    message: "Access denied. Only this agent or an administrator can modify this extension.",
  });
}

module.exports = {
  authenticateToken,
  requireAdmin,
  requireSelfOrAdmin,
  JWT_SECRET,
};
