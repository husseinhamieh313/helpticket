const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env"), quiet: true });

// DB_AUTH=windows  signs in as your Windows account, like SSMS does by default.
// DB_AUTH=sql      signs in with DB_USER / DB_PASSWORD (a SQL Server login).
const useWindowsAuth = (process.env.DB_AUTH || "windows").toLowerCase() !== "sql";
const server = process.env.DB_SERVER || "localhost"; // same text as "Server name" in SSMS
const database = process.env.DB_NAME || "helpdesk_db";
const trustCertificate = process.env.DB_TRUST_CERTIFICATE !== "false";

const sql = useWindowsAuth ? loadWindowsDriver() : require("mssql");

function loadWindowsDriver() {
  try {
    return require("mssql/msnodesqlv8");
  } catch (err) {
    throw new Error(
      `Windows sign-in needs the msnodesqlv8 package (64-bit Node.js 22 or later). Run "npm install" again, or set DB_AUTH=sql in backend/.env. (${err.message})`
    );
  }
}

const pool = { max: 10, min: 0, idleTimeoutMillis: 30000 };

// {} quoting keeps characters such as ; inside a value from ending it
const odbcValue = (v) => `{${String(v).replace(/}/g, "}}")}}`;

async function connectWithWindows() {
  const drivers = process.env.DB_ODBC_DRIVER
    ? [process.env.DB_ODBC_DRIVER]
    : ["ODBC Driver 18 for SQL Server", "ODBC Driver 17 for SQL Server"];

  let lastError;
  for (const driver of drivers) {
    const connectionString = [
      `Driver=${odbcValue(driver)}`,
      `Server=${odbcValue(server)}`,
      `Database=${odbcValue(database)}`,
      "Trusted_Connection=yes",
      "Encrypt=yes",
      `TrustServerCertificate=${trustCertificate ? "yes" : "no"}`,
    ].join(";");
    try {
      return await new sql.ConnectionPool({ connectionString, pool }).connect();
    } catch (err) {
      lastError = err;
      // Try the next driver only when this one isn't installed
      if (!/data source name not found|can't open lib/i.test(err.message)) break;
    }
  }
  throw lastError;
}

function connectWithSqlLogin() {
  // "host", "host\INSTANCE" or "host,port"
  const [, host, instanceName, port] = server.match(/^([^\\,]+)(?:\\([^,]+))?(?:,\s*(\d+))?$/) || [];
  if (!host) throw new Error(`DB_SERVER is not valid: ${server}`);

  return new sql.ConnectionPool({
    server: [".", "(local)"].includes(host) ? "localhost" : host, // SSMS short names
    ...(port ? { port: Number(port) } : {}),
    database,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    pool,
    connectionTimeout: 30000,
    options: {
      ...(instanceName && !port ? { instanceName } : {}),
      encrypt: true,
      trustServerCertificate: trustCertificate,
    },
  }).connect();
}

// A free Azure SQL database sleeps when nobody uses it. The first connection wakes it
// and fails with error 40613 until it is ready, usually within about a minute.
const isWaking = (err) => [err, err?.originalError].some((e) => e?.number === 40613 || /\b40613\b|is not currently available/i.test(e?.message || ""));
const WAIT_SECONDS = [3, 5, 10, 15, 20, 20, 20];

async function connectWhenAwake() {
  for (let attempt = 0; ; attempt++) {
    try {
      return await connectWithSqlLogin();
    } catch (err) {
      if (!isWaking(err) || attempt >= WAIT_SECONDS.length) throw err;
      await new Promise((done) => setTimeout(done, WAIT_SECONDS[attempt] * 1000));
    }
  }
}

let connecting = null;
function getPool() {
  if (!connecting) {
    connecting = Promise.resolve()
      .then(useWindowsAuth ? connectWithWindows : connectWhenAwake)
      .catch((err) => {
        connecting = null; // let the next request try again
        throw err;
      });
  }
  return connecting;
}

// Binds each ? to a parameter. Text inside '...' is left alone.
function bind(request, text, params) {
  let i = 0;
  const statement = text.replace(/'(?:[^']|'')*'|\?/g, (match) => {
    if (match !== "?") return match;
    if (i >= params.length) throw new Error("Not enough values for the ? placeholders in this query");
    const value = params[i] === undefined ? null : params[i];
    const name = `arg${i++}`; // not p1, p2...: the ODBC driver uses those itself
    if (value instanceof Date) request.input(name, sql.DateTime2(3), value);
    else request.input(name, value);
    return `@${name}`;
  });
  if (i !== params.length) throw new Error("Too many values for the ? placeholders in this query");
  return statement;
}

// When a query selects the same column name twice (t.*, c.id AS category_id),
// mssql returns both values in an array. Keep the last one.
function flatten(row) {
  for (const key of Object.keys(row)) {
    if (Array.isArray(row[key])) row[key] = row[key][row[key].length - 1];
  }
  return row;
}

async function run(request, text, params = []) {
  const result = await request.query(bind(request, text, params));
  return [(result.recordset || []).map(flatten)];
}

// const [rows] = await db.query("SELECT ... WHERE id = ?", [id])
async function query(text, params) {
  return run((await getPool()).request(), text, params);
}

// Runs work(query) in one transaction: all of it is saved, or none of it.
async function transaction(work) {
  const tx = new sql.Transaction(await getPool());
  await tx.begin();
  try {
    const result = await work((text, params) => run(new sql.Request(tx), text, params));
    await tx.commit();
    return result;
  } catch (err) {
    await tx.rollback().catch(() => {}); // SQL Server may have rolled back already
    throw err;
  }
}

async function close() {
  if (!connecting) return;
  const current = connecting;
  connecting = null;
  await (await current).close();
}

module.exports = { query, transaction, close, describe: () => `${database} on ${server}` };
