let jwt;
try {
  jwt = require("jsonwebtoken");
} catch (e) {
  // handled dynamically in middleware
}

const JWT_SECRET = process.env.JWT_SECRET || "freshworks_cti_super_secret_jwt_key_2026";

function authenticateToken(req, res, next) {
  if (!jwt) {
    return res.status(500).json({
      success: false,
      message: "jsonwebtoken package is not installed. Please run 'npm install' on server.",
    });
  }

  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Access token required. Please log in.",
    });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({
        success: false,
        message: "Invalid or expired token. Please log in again.",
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

module.exports = {
  authenticateToken,
  requireAdmin,
  JWT_SECRET,
};
