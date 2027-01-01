// Prepares an empty online database (PostgreSQL or SQL Server): the tables, the lists the app needs
// (roles, categories, priorities, statuses) and one Admin account. No demo accounts.
//
//   npm run setup-online
//
// The hosting service also runs it with --if-needed before every start: the first start
// prepares the database, and later starts find the tables and move on.
//
// It uses DATABASE_URL (or the DB_* settings for SQL Server) and, if set, ADMIN_EMAIL and ADMIN_PASSWORD
// to add your own Admin.
// LOAD_SAMPLE_DATA=true also adds the sample tickets, people and articles, once.
// If the tables are already there, it only adds the first Admin when there is none.
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const bcrypt = require("bcryptjs");
const db = require("../config/db");

const SCHEMA = path.resolve(__dirname, "../../", db.postgres ? "helpdesk_schema.postgres.sql" : "helpdesk_schema.sql");

// The SQL Server schema file is written for SSMS. Online, the database already exists and USE is not
// allowed, so leave out those steps and the demo accounts.
const SSMS_ONLY = [
  /CREATE DATABASE/i,
  /^\s*USE\s+/im,
  /SET NOEXEC/i,
  /INSERT INTO dbo\.users/i,
  /^\s*PRINT\s/im,
];

function onlineBatches() {
  if (db.postgres) return [fs.readFileSync(SCHEMA, "utf8")];
  const batches = fs.readFileSync(SCHEMA, "utf8").split(/^\s*GO\s*$/im).filter((b) => b.trim());
  return batches.flatMap((batch) => {
    if (/INSERT INTO dbo\.users/i.test(batch)) {
      // Keep the lists that share a batch with the demo accounts.
      const lists = batch.slice(0, batch.search(/INSERT INTO dbo\.users/i));
      return /INSERT INTO/i.test(lists) ? [lists] : [];
    }
    return SSMS_ONLY.some((pattern) => pattern.test(batch)) ? [] : [batch];
  });
}

const ifNeeded = process.argv.includes("--if-needed");

async function hasTables() {
  const [[{ found }]] = await db.query("SELECT COUNT(*) AS found FROM information_schema.tables WHERE table_name = 'roles'");
  return found > 0;
}

// The first Admin is added when no Admin exists besides the demo one, so a mistake in
// ADMIN_EMAIL or ADMIN_PASSWORD can be corrected later. Existing accounts are never changed.
async function addAdmin() {
  const [[{ admins }]] = await db.query(
    "SELECT COUNT(*) AS admins FROM users u JOIN roles r ON u.role_id = r.id WHERE r.name = 'Admin' AND u.email <> 'admin@helpdesk.com'"
  );
  if (admins > 0) return;

  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!email && !password) return console.log("No ADMIN_EMAIL and ADMIN_PASSWORD set, so there is only the demo Admin.");
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("No Admin yet. Set ADMIN_EMAIL to the email the first Admin signs in with, then restart.");
  // The same rule as the app's own sign-up form
  if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error("No Admin yet. Set ADMIN_PASSWORD to at least 8 characters with an uppercase letter and a number, then restart.");
  }
  const [taken] = await db.query("SELECT id FROM users WHERE email = ?", [email]);
  if (taken.length) throw new Error("No Admin yet. ADMIN_EMAIL already belongs to another account, so use a different one.");

  await db.query(
    `INSERT INTO users (full_name, email, password_hash, role_id, department)
     SELECT ?, ?, ?, id, 'IT' FROM roles WHERE name = 'Admin'`,
    [process.env.ADMIN_NAME || "Administrator", email, await bcrypt.hash(password, 12)]
  );
  console.log("✅ The first Admin is ready.");
}

async function main() {
  console.log(`Checking ${db.describe()} (a sleeping database can take a minute)...`);
  if (!(await hasTables())) {
    await db.transaction(async (query) => {
      for (const batch of onlineBatches()) await query(batch);
    });
    console.log("✅ The tables are ready.");

    if (process.env.LOAD_SAMPLE_DATA === "true") {
      const { status } = spawnSync(process.execPath, [path.join(__dirname, "load-sample-data.js")], { stdio: "inherit" });
      if (status !== 0) console.error("❌ The sample data was not added.");
    }
  } else if (!ifNeeded) {
    throw new Error("This database already holds the help desk tables. Nothing was changed.");
  }
  await addAdmin();
}

main()
  .catch((err) => { console.error(`❌ ${err.message}`); process.exitCode = 1; })
  .finally(() => db.close().catch(() => {}));
