const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env"), quiet: true });

// DATABASE_URL set: PostgreSQL, used online. Otherwise: SQL Server, as on your PC.
module.exports = process.env.DATABASE_URL || process.env.POSTGRES_URL ? require("./db.postgres") : require("./db.sqlserver");
