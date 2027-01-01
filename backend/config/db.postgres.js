// The same functions as db.sqlserver.js, for the PostgreSQL database used online.
// The routes are written for SQL Server, so toPostgres() rewrites the few parts that differ.
const { Pool, types } = require("pg");

const url = new URL(process.env.DATABASE_URL || process.env.POSTGRES_URL);
// A short name without dots is a database on the same private network.
// Every other address goes over the internet, so it must be encrypted.
const local = !url.hostname.includes(".") || url.hostname === "127.0.0.1";
url.searchParams.delete("sslmode"); // set below, always with a checked certificate

// Return counts and averages as numbers, like SQL Server does
types.setTypeParser(types.builtins.INT8, Number);
types.setTypeParser(types.builtins.NUMERIC, Number);

const pool = new Pool({
  connectionString: url.toString(),
  ssl: local ? false : { rejectUnauthorized: true },
  max: 5,
  idleTimeoutMillis: 5000,
  connectionTimeoutMillis: 30000, // a sleeping database needs a moment to wake
});
// The database closes idle connections when it goes to sleep. The next query opens a new one.
pool.on("error", (err) => console.warn(`Idle database connection closed: ${err.message}`));

// Vercel pauses the app between visits. This closes idle connections before it does.
if (process.env.VERCEL) require("@vercel/functions").attachDatabasePool(pool);

function rewrite(sql) {
  let limit = "";
  const text = sql
    .replace(/\bSELECT\s+TOP\s+(\d+)\b/i, (_, n) => { limit = ` LIMIT ${n}`; return "SELECT"; })
    .replace(/\bDATEADD\(HOUR,\s*([\w.]+),\s*([\w.]+)\)/gi, "($2 + $1 * INTERVAL '1 hour')")
    .replace(/\bSYSUTCDATETIME\(\)/gi, "now()")
    .replace(/\bNEWID\(\)/gi, "gen_random_uuid()::text")
    .replace(/\s+WITH\s*\(UPDLOCK,\s*HOLDLOCK\)/gi, "")
    .replace(/\b((?:\w+\.)?is_\w+)\s*=\s*([01])\b/gi, (_, column, bit) => `${column} = ${bit === "1" ? "TRUE" : "FALSE"}`)
    .replace(/\bLIKE\b/g, "ILIKE"); // SQL Server searches ignore upper and lower case
  return text + limit;
}

// Turns each ? into $1, $2, ... Text inside '...' is left alone.
function toPostgres(sql, params) {
  let i = 0;
  const text = rewrite(sql).replace(/'(?:[^']|'')*'|\?/g, (match) => (match === "?" ? `$${++i}` : match));
  if (i !== params.length) throw new Error("The number of values does not match the ? placeholders in this query");
  return { text, values: params.map((v) => (v === undefined ? null : v)) };
}

const run = async (client, sql, params = []) => [(await client.query(toPostgres(sql, params))).rows];

// const [rows] = await db.query("SELECT ... WHERE id = ?", [id])
const query = (sql, params) => run(pool, sql, params);

// Runs work(query) in one transaction: all of it is saved, or none of it.
async function transaction(work) {
  const client = await pool.connect();
  let broken;
  try {
    await client.query("BEGIN");
    const result = await work((sql, params) => run(client, sql, params));
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch((e) => { broken = e; });
    throw err;
  } finally {
    client.release(broken);
  }
}

module.exports = {
  query,
  transaction,
  close: () => pool.end(),
  describe: () => `${url.pathname.slice(1)} on ${url.hostname}`,
  postgres: true,
};
