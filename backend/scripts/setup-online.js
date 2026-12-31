// Prepares an empty online database (PostgreSQL or SQL Server): the tables, the lists the app needs
// (roles, categories, priorities, statuses) and one Admin account. No demo accounts.
//
//   npm run setup-online
//
// The hosting service also runs it with --if-needed before every start: the first start
// prepares the database, and later starts find the tables and move on.
//
// It uses DATABASE_URL (or the DB_* settings for SQL Server) and needs two more, ADMIN_EMAIL and ADMIN_PASSWORD.
// LOAD_SAMPLE_DATA=true also adds the sample tickets, people and articles, once.
// It never changes a database that already holds the help desk tables.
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

async function main() {
  if (ifNeeded && (await hasTables())) return;

  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Set ADMIN_EMAIL to the email the first Admin signs in with.");
  if (password.length < 12 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error("Set ADMIN_PASSWORD to at least 12 characters with an uppercase letter and a number.");
  }

  console.log(`Connecting to ${db.describe()} (a sleeping database can take a minute)...`);
  if (await hasTables()) throw new Error("This database already holds the help desk tables. Nothing was changed.");

  const hash = await bcrypt.hash(password, 12);
  await db.transaction(async (query) => {
    for (const batch of onlineBatches()) await query(batch);
    await query(
      `INSERT INTO users (full_name, email, password_hash, role_id, department)
       SELECT ?, ?, ?, id, 'IT' FROM roles WHERE name = 'Admin'`,
      [process.env.ADMIN_NAME || "Administrator", email, hash]
    );
  });

  const [[{ tables }]] = await db.query("SELECT COUNT(*) AS tables FROM information_schema.tables WHERE table_schema IN ('dbo', 'public')");
  const [people] = await db.query("SELECT email FROM users");
  if (people.length !== 1) throw new Error(`Expected one account, found ${people.length}.`);
  console.log(`✅ Ready: ${tables} tables and one Admin, ${people[0].email}.`);

  if (process.env.LOAD_SAMPLE_DATA === "true") {
    const { status } = spawnSync(process.execPath, [path.join(__dirname, "load-sample-data.js")], { stdio: "inherit" });
    if (status !== 0) throw new Error("The tables and the Admin are ready, but the sample data was not added.");
  }
}

main()
  .catch((err) => { console.error(`❌ ${err.message}`); process.exitCode = 1; })
  .finally(() => db.close().catch(() => {}));
