const jwt = require("jsonwebtoken");
const db = require("../config/db");
require("dotenv").config();

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1]; // Bearer <token>

  if (!token) {
    return res.status(401).json({ success: false, message: "Access token required" });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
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
      `SELECT u.is_active, u.role_id, r.name AS role FROM users u JOIN roles r ON u.role_id = r.id WHERE u.id = ?`,
      [decoded.id]
    );
    if (!rows[0]?.is_active) {
      return res.status(401).json({ success: false, message: "Account is disabled" });
    }
    req.user = { ...decoded, role: rows[0].role, role_id: rows[0].role_id };
  } catch (err) {
    console.error("Account check error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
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
