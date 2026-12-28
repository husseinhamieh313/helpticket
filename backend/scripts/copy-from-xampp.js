// One-time copy of the old XAMPP (MySQL/MariaDB) data into SQL Server.
//
//   npm run copy-from-xampp              copies into a fresh helpdesk_db
//   npm run copy-from-xampp -- --replace also overwrites tickets and people already there
//
// XAMPP is only read, never changed. If anything fails, SQL Server is left as it was.
// XAMPP's usual settings are assumed. Set MYSQL_HOST, MYSQL_PORT, MYSQL_USER,
// MYSQL_PASSWORD or MYSQL_DATABASE in backend/.env if yours differ.
const mysql = require("mysql2/promise");
const db = require("../config/db");

// Parents before children. refresh_tokens is left out on purpose: everyone just logs in again.
const TABLES = [
  "roles", "categories", "priorities", "statuses", "users", "tickets",
  "ticket_comments", "ticket_attachments", "ticket_assignments", "ticket_history",
  "work_logs", "ticket_ratings", "notifications", "activity_logs", "kb_articles",
];
const NOT_COPIED = ["refresh_tokens", "ticket_ref_counter"];
const SEED_EMAILS = ["admin@helpdesk.com", "agent@helpdesk.com", "employee@helpdesk.com", "manager@helpdesk.com"];

// Old column name -> new column name
const RENAMED = { ticket_attachments: { file_path: "filename", file_name: "original_name" } };

const toSqlServer = (value) => {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value; // 0000-00-00
  if (value !== null && typeof value === "object") return JSON.stringify(value);  // JSON columns
  return value;
};

async function readXampp() {
  const source = await mysql.createConnection({
    host: process.env.MYSQL_HOST || "localhost",
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || "root",
    password: process.env.MYSQL_PASSWORD || "",
    database: process.env.MYSQL_DATABASE || "helpdesk_db",
    charset: "utf8mb4",
    timezone: "Z",
  });
  try {
    const [found] = await source.query("SHOW TABLES");
    const existing = found.map((row) => Object.values(row)[0]);
    const data = {};

    // A due date is a calendar day typed by a person, so read it exactly as it was typed.
    const dueDates = new Map();
    if (existing.includes("tickets")) {
      const [rows] = await source.query(
        "SELECT id, DATE_FORMAT(due_date, '%Y-%m-%dT%H:%i:%sZ') AS due FROM tickets WHERE due_date IS NOT NULL"
      );
      rows.forEach((row) => dueDates.set(row.id, new Date(row.due)));
    }

    // Every other time is a real moment, so read it in UTC, which is how SQL Server stores it.
    await source.query("SET time_zone = '+00:00'");
    for (const table of TABLES) {
      if (!existing.includes(table)) continue;
      const [rows] = await source.query(`SELECT * FROM \`${table}\``);
      data[table] = rows;
    }
    (data.tickets || []).forEach((t) => { if (t.due_date) t.due_date = dueDates.get(t.id); });

    return { data, unknown: existing.filter((t) => !TABLES.includes(t) && !NOT_COPIED.includes(t)) };
  } finally {
    await source.end();
  }
}

async function main() {
  const replace = process.argv.includes("--replace");
  const { data, unknown } = await readXampp();
  if (!data.users?.length || !data.roles?.length) throw new Error("The XAMPP database has no users or roles, so there is nothing to copy.");

  const marks = SEED_EMAILS.map(() => "?").join(", ");
  const [[existing]] = await db.query(
    `SELECT (SELECT COUNT(*) FROM tickets) AS tickets,
            (SELECT COUNT(*) FROM kb_articles) AS articles,
            (SELECT COUNT(*) FROM users WHERE email NOT IN (${marks})) AS people`,
    SEED_EMAILS
  );
  if (!replace && (existing.tickets || existing.articles || existing.people)) {
    throw new Error(
      `${db.describe()} already has ${existing.tickets} ticket(s), ${existing.articles} article(s) and ${existing.people} added account(s). ` +
      "Nothing was copied. To overwrite them with the XAMPP data, run: npm run copy-from-xampp -- --replace"
    );
  }

  const [columnRows] = await db.query(
    `SELECT t.name AS table_name, c.name AS column_name, c.is_identity
     FROM sys.columns c JOIN sys.tables t ON t.object_id = c.object_id`
  );
  const columnsOf = (table) => columnRows.filter((c) => c.table_name === table);
  const skippedColumns = new Set();

  const counts = await db.transaction(async (query) => {
    await query("DELETE FROM refresh_tokens");
    for (const table of [...TABLES].reverse()) await query(`DELETE FROM [${table}]`);

    for (const table of TABLES) {
      const target = columnsOf(table);
      const names = new Set(target.map((c) => c.column_name));
      const hasIdentity = target.some((c) => c.is_identity);

      for (const row of data[table] || []) {
        const values = {};
        for (const [column, raw] of Object.entries(row)) {
          const name = names.has(column) ? column : RENAMED[table]?.[column];
          if (!name) { skippedColumns.add(`${table}.${column}`); continue; }
          const value = toSqlServer(raw);
          if (value !== null && value !== undefined) values[name] = value; // empty ones use the default
        }
        const cols = Object.keys(values);
        const insert = `INSERT INTO [${table}] (${cols.map((c) => `[${c}]`).join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`;
        try {
          await query(
            hasIdentity ? `SET IDENTITY_INSERT [${table}] ON; ${insert}; SET IDENTITY_INSERT [${table}] OFF;` : insert,
            Object.values(values)
          );
        } catch (err) {
          throw new Error(`${table}, row ${row.id}: ${err.message}`);
        }
      }
    }

    // New tickets carry on from the highest number already used
    const highest = (data.tickets || []).reduce((max, t) => {
      const match = /^TKT-(\d+)$/.exec(t.reference_no);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0);
    await query(`ALTER SEQUENCE ticket_ref_seq RESTART WITH ${highest + 1}`);

    const result = [];
    for (const table of TABLES) {
      const [[{ n }]] = await query(`SELECT COUNT(*) AS n FROM [${table}]`);
      const expected = (data[table] || []).length;
      if (n !== expected) throw new Error(`${table}: read ${expected} rows but saved ${n}`);
      result.push({ table, rows: n, note: data[table] ? "" : "not in XAMPP" });
    }
    return result;
  });

  console.table(counts);
  if (skippedColumns.size) console.warn("Columns with no place in the new database, not copied:", [...skippedColumns].join(", "));
  if (unknown.length) console.warn("Tables the app does not use, not copied:", unknown.join(", "));
  console.log(`✅ Copied to ${db.describe()}. Everyone keeps their password and needs to log in again.`);
}

main()
  .catch((err) => {
    console.error(`❌ ${err.message || err.code || err}`);
    process.exitCode = 1;
  })
  .finally(() => db.close().catch(() => {}));
