const jwt = require("jsonwebtoken");
const db = require("../config/db");
const secrets = require("../config/secrets");
const demo = require("../config/demo");
require("dotenv").config();

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1]; // Bearer <token>

  if (!token) {
    return res.status(401).json({ success: false, message: "Access token required" });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, secrets.access);
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ success: false, message: "Token expired" });
    }
    return res.status(403).json({ success: false, message: "Invalid token" });
  }

  // The token lasts a day, so ask the database whether the account is still active and
  // which role it has now. Frozen and deleted accounts stop working at once.
  try {
    const [rows] = await db.query(
      `SELECT u.is_active, u.email, u.role_id, r.name AS role FROM users u JOIN roles r ON u.role_id = r.id WHERE u.id = ?`,
      [decoded.id]
    );
    if (!rows[0]?.is_active) {
      return res.status(401).json({ success: false, message: "Account is disabled" });
    }
    req.user = { ...decoded, role: rows[0].role, role_id: rows[0].role_id, demo: demo.isDemo(rows[0].email) };
  } catch (err) {
    console.error("Account check error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
  if (req.user.demo && demo.isBlocked(req.method, req.baseUrl + req.path)) {
    return res.status(403).json({ success: false, message: "The demo accounts can't delete things, change people, or write or edit articles." });
  }
  next();
};

const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required roles: ${roles.join(", ")}`,
      });
    }
    next();
  };
};

module.exports = { verifyToken, authorizeRoles };
