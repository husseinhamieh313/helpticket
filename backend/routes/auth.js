const path = require("path");
const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { randomUUID: uuidv4 } = require("crypto");
const { body, validationResult } = require("express-validator");
const db = require("../config/db");
const secrets = require("../config/secrets");
const demo = require("../config/demo");
const owner = require("../config/owner");
const { verifyToken } = require("../middleware/auth");
const { loginLimit, registerLimit, demoLimit } = require("../middleware/limits");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

// ─── Helper: generate tokens ───────────────────────────────
const generateTokens = (user) => {
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role_name,
    role_id: user.role_id,
    full_name: user.full_name,
  };

  const accessToken = jwt.sign(payload, secrets.access, {
    expiresIn: process.env.JWT_EXPIRES_IN || "1d",
  });

  const refreshToken = jwt.sign(
    { id: user.id, jti: uuidv4() }, // jti keeps two sign-ins in the same second apart
    secrets.refresh,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d" }
  );

  return { accessToken, refreshToken };
};

// ─── Helper: sign a checked user in ─────────────────────────
const startSession = async (req, res, user) => {
  const { accessToken, refreshToken } = generateTokens(user);

  // Store refresh token
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db.query(
    `INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)`,
    [user.id, refreshToken, expiresAt]
  );

  // Update last login
  await db.query(
    `UPDATE users SET last_login = SYSUTCDATETIME() WHERE id = ?`,
    [user.id]
  );

  // Log activity
  await db.query(
    `INSERT INTO activity_logs (id, user_id, action, ip_address)
     VALUES (NEWID(), ?, 'USER_LOGIN', ?)`,
    [user.id, req.ip || "unknown"]
  );

  return res.status(200).json({
    success: true,
    message: "Login successful",
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role_name,
      role_id: user.role_id,
      department: user.department,
      avatar_url: user.avatar_url,
      demo: demo.isDemo(user.email),
    },
  });
};

// ─── REGISTER ────────────────────────────────────────────────
router.post(
  "/register",
  registerLimit,
  [
    body("full_name").trim().notEmpty().withMessage("Full name is required"),
    body("email").isEmail().normalizeEmail().withMessage("Valid email required"),
    body("password")
      .isLength({ min: 8 }).withMessage("Password must be at least 8 characters")
      .matches(/[A-Z]/).withMessage("Password must contain an uppercase letter")
      .matches(/[0-9]/).withMessage("Password must contain a number"),
    body("department").optional().trim(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { full_name, email, password, department } = req.body;

    try {
      const [existing] = await db.query(
        "SELECT id FROM users WHERE email = ?", [email]
      );
      if (existing.length > 0) {
        return res.status(409).json({ success: false, message: "Email already registered" });
      }

      const password_hash = await bcrypt.hash(password, 10);
      const id = uuidv4();

      await db.query(
        `INSERT INTO users (id, full_name, email, password_hash, role_id, department)
         VALUES (?, ?, ?, ?, 3, ?)`,
        [id, full_name, email, password_hash, department || null]
      );

      await db.query(
        `INSERT INTO activity_logs (id, user_id, action, new_value)
         VALUES (NEWID(), ?, 'USER_REGISTERED', ?)`,
        [id, JSON.stringify({ email, full_name })]
      );

      return res.status(201).json({
        success: true,
        message: "Account created successfully. Please log in.",
      });
    } catch (err) {
      console.error("Register error:", err);
      return res.status(500).json({ success: false, message: "Server error" });
    }
  }
);

// ─── LOGIN ────────────────────────────────────────────────────
router.post(
  "/login",
  loginLimit,
  [
    body("email").isEmail().normalizeEmail().withMessage("Valid email required"),
    body("password").notEmpty().withMessage("Password is required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, password } = req.body;

    try {
      // Fetch user + role name
      const [rows] = await db.query(
        `SELECT u.id, u.full_name, u.email, u.password_hash,
                u.role_id, u.department, u.avatar_url, u.is_active,
                r.name AS role_name
         FROM users u
         JOIN roles r ON u.role_id = r.id
         WHERE u.email = ?`,
        [email]
      );

      // User not found
      if (rows.length === 0) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password",
        });
      }

      const user = rows[0];

      // Account disabled
      if (!user.is_active) {
        return res.status(403).json({
          success: false,
          message: "Account is disabled. Contact your administrator.",
        });
      }

      // Wrong password
      const passwordMatch = await bcrypt.compare(password, user.password_hash);
      if (!passwordMatch) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password",
        });
      }

      return await startSession(req, res, user);
    } catch (err) {
      console.error("Login error:", err);
      return res.status(500).json({
        success: false,
        message: "Server error. Check your database connection.",
      });
    }
  }
);

// ─── DEMO SIGN-IN (public site only) ──────────────────────────
router.get("/demo", (req, res) => res.json({ success: true, enabled: demo.enabled }));

router.post("/demo", demoLimit, async (req, res) => {
  const email = Object.hasOwn(demo.ACCOUNTS, req.body.role) ? demo.ACCOUNTS[req.body.role] : null;
  if (!demo.enabled || !email) return res.status(404).json({ success: false, message: "Route not found" });
  try {
    const [[user]] = await db.query(
      `SELECT u.*, r.name AS role_name FROM users u JOIN roles r ON u.role_id = r.id WHERE u.email = ? AND u.is_active = 1`,
      [email]
    );
    if (!user) return res.status(404).json({ success: false, message: "That demo account isn't available." });
    return await startSession(req, res, user);
  } catch (err) {
    console.error("Demo login error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

// ─── THE OWNER'S OWN ACCOUNTS (private one-time link) ─────────
const ownerLink = async (req, res, next) => {
  if (!owner.isOwner(req.body.code)) return res.status(403).json({ success: false, message: "This link isn't valid or has expired." });
  try {
    const [admins] = await db.query(
      "SELECT u.id FROM users u JOIN roles r ON u.role_id = r.id WHERE r.name = 'Admin' AND u.email <> 'admin@helpdesk.com'"
    );
    if (admins.length) return res.status(410).json({ success: false, message: "This link was already used. Sign in with the accounts you made." });
  } catch (err) {
    console.error("Owner link error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
  next();
};

router.post("/owner/check", registerLimit, ownerLink, (req, res) => res.json({ success: true }));

router.post(
  "/owner",
  registerLimit,
  ownerLink,
  [
    body("accounts").isArray({ min: owner.ROLES.length, max: owner.ROLES.length }),
    body("accounts.*.role").isIn(owner.ROLES),
    body("accounts.*.email").isEmail().normalizeEmail(),
    body("accounts.*.password").isString().isLength({ min: 8 }).matches(/[A-Z]/).matches(/[0-9]/),
  ],
  async (req, res) => {
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({ success: false, message: "Each account needs an email, and a password of at least 8 characters with an uppercase letter and a number." });
    }
    const { accounts } = req.body;
    const emails = accounts.map((a) => a.email);
    if (new Set(emails).size !== emails.length || new Set(accounts.map((a) => a.role)).size !== accounts.length) {
      return res.status(400).json({ success: false, message: "Use a different email for each account. Gmail treats dots and +words as the same address." });
    }
    try {
      for (const { email } of accounts) {
        const [taken] = await db.query("SELECT id FROM users WHERE email = ?", [email]);
        if (taken.length) return res.status(409).json({ success: false, message: `${email} already has an account. Use another email.` });
      }
      const ready = await Promise.all(accounts.map(async (a) => ({ ...a, hash: await bcrypt.hash(a.password, 10) })));
      await db.transaction(async (query) => {
        for (const { role, email, hash } of ready) {
          await query(
            `INSERT INTO users (id, full_name, email, password_hash, role_id, department)
             SELECT ?, ?, ?, ?, id, 'IT' FROM roles WHERE name = ?`,
            [uuidv4(), `Site ${role}`, email, hash, role]
          );
        }
      });
      return res.status(201).json({ success: true });
    } catch (err) {
      console.error("Owner accounts error:", err);
      return res.status(500).json({ success: false, message: "Server error" });
    }
  }
);

// ─── REFRESH TOKEN ────────────────────────────────────────────
router.post("/refresh", async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    return res.status(401).json({ success: false, message: "Refresh token required" });
  }

  try {
    const decoded = jwt.verify(refreshToken, secrets.refresh);

    const [tokens] = await db.query(
      `SELECT * FROM refresh_tokens WHERE token = ? AND expires_at > SYSUTCDATETIME()`,
      [refreshToken]
    );

    if (tokens.length === 0) {
      return res.status(403).json({ success: false, message: "Invalid or expired refresh token" });
    }

    const [rows] = await db.query(
      `SELECT u.*, r.name AS role_name
       FROM users u JOIN roles r ON u.role_id = r.id
       WHERE u.id = ? AND u.is_active = 1`,
      [decoded.id]
    );

    if (rows.length === 0) {
      return res.status(403).json({ success: false, message: "User not found" });
    }

    const { accessToken, refreshToken: newRefreshToken } = generateTokens(rows[0]);

    // Rotate refresh token
    await db.query(`DELETE FROM refresh_tokens WHERE token = ?`, [refreshToken]);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await db.query(
      `INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)`,
      [decoded.id, newRefreshToken, expiresAt]
    );

    return res.json({ success: true, accessToken, refreshToken: newRefreshToken });
  } catch (err) {
    return res.status(403).json({ success: false, message: "Invalid refresh token" });
  }
});

// ─── LOGOUT ───────────────────────────────────────────────────
router.post("/logout", verifyToken, async (req, res) => {
  const { refreshToken } = req.body;
  if (refreshToken) {
    await db.query(`DELETE FROM refresh_tokens WHERE token = ?`, [refreshToken]);
  }
  return res.json({ success: true, message: "Logged out successfully" });
});

// ─── GET CURRENT USER ─────────────────────────────────────────
router.get("/me", verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT u.id, u.full_name, u.email, u.department, u.avatar_url,
              u.last_login, u.created_at, r.name AS role, r.id AS role_id
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.id = ? AND u.is_active = 1`,
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    return res.json({ success: true, user: { ...rows[0], demo: demo.isDemo(rows[0].email) } });
  } catch (err) {
    console.error("Me error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

module.exports = router;