const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const db = require("./config/db");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });

const online = process.env.NODE_ENV === "production";

// Online, a guessable secret would let anyone sign in as anyone.
if (online) {
  for (const name of ["JWT_SECRET", "JWT_REFRESH_SECRET"]) {
    const value = process.env[name] || "";
    if (value.length < 32 || value.startsWith("change_")) {
      console.error(`❌ Set ${name} to a long random value (32 characters or more) before going online.`);
      process.exit(1);
    }
  }
}

const app = express();

// The hosting service passes the visitor's address in a header.
if (online) app.set("trust proxy", Number(process.env.TRUST_PROXY || 1));

// The built website. When it exists, this server serves it next to the API.
const SITE = path.resolve(__dirname, "../frontend/dist");
const page = fs.existsSync(path.join(SITE, "index.html"))
  ? fs.readFileSync(path.join(SITE, "index.html"), "utf8")
  : null;

// Allow the small theme script inside index.html by its fingerprint, and no other inline script.
const inlineScripts = [...(page || "").matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
  ([, code]) => `'sha256-${crypto.createHash("sha256").update(code).digest("base64")}'`
);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      scriptSrc: ["'self'", ...inlineScripts],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      upgradeInsecureRequests: online ? [] : null,
    },
  },
}));

const allowedOrigins = [
  process.env.CLIENT_URL,
  ...(online ? [] : [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:5174",
  ]),
].filter(Boolean);

// Other websites get no permission header, so browsers block them. The app's own pages don't need one.
app.use("/api", cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/auth",          require("./routes/auth"));
app.use("/api/tickets",       require("./routes/tickets"));
app.use("/api/notifications", require("./routes/notifications"));
app.use("/api/ai",            require("./routes/ai"));
app.use("/api/users",         require("./routes/users"));
app.use("/api/kb",            require("./routes/kb"));

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

// Says whether the database works, without details that would help a stranger.
app.get("/api/health/database", async (req, res) => {
  try {
    const [[{ admins }]] = await db.query(
      "SELECT COUNT(*) AS admins FROM users u JOIN roles r ON u.role_id = r.id WHERE r.name = 'Admin' AND u.email <> 'admin@helpdesk.com'"
    );
    res.json({ status: "ok", admin: admins > 0 });
  } catch (err) {
    console.error("Database check failed:", err.message);
    res.status(503).json({ status: "unavailable", code: err.code || "unknown" });
  }
});

app.use("/api", (req, res) => res.status(404).json({ success: false, message: "Route not found" }));

if (page) {
  // Built files have a fingerprint in their name, so browsers can keep them.
  app.use("/assets", express.static(path.join(SITE, "assets"), { immutable: true, maxAge: "1y", fallthrough: false }));
  app.use(express.static(SITE, { index: false }));
  // Every other address is a screen of the app, such as /tickets/123.
  app.get("*", (req, res) => res.set("Cache-Control", "no-cache").type("html").send(page));
}

app.use((req, res) => res.status(404).json({ success: false, message: "Route not found" }));
app.use((err, req, res, next) => {
  const status = err.status >= 400 && err.status < 500 ? err.status : 500; // a bad request isn't a server fault
  if (status === 500) console.error(err.stack);
  res.status(status).json({ success: false, message: status === 500 ? "Internal server error" : "Bad request" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ HelpDesk API running on port ${PORT}`);
  db.query("SELECT TOP 1 id FROM roles")
    .then(() => console.log(`✅ Connected to ${db.describe()}`))
    .catch((err) => console.error(`❌ Cannot use ${db.describe()}: ${err.message}\n   Online, check DATABASE_URL. On your PC, check DB_SERVER and DB_AUTH in backend/.env, and that helpdesk_schema.sql has been run in SSMS.`));
});
