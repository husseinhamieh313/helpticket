const path = require("path");
const crypto = require("crypto");
require("dotenv").config({ path: path.resolve(__dirname, "../.env"), quiet: true });

// The keys that sign sessions. Set JWT_SECRET and JWT_REFRESH_SECRET, or let the app derive both
// from the online database's long random password, so there is nothing extra to fill in.
// Whoever knows that password already controls every account, so this gives nothing away.
const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const databasePassword = url ? new URL(url).password : "";
const derive = (name) =>
  databasePassword.length >= 12 ? crypto.createHmac("sha256", databasePassword).update(`helpticket ${name}`).digest("hex") : "";

const secrets = {
  access: process.env.JWT_SECRET || derive("access"),
  refresh: process.env.JWT_REFRESH_SECRET || derive("refresh"),
};

// Online, a guessable key would let anyone sign in as anyone.
if (process.env.NODE_ENV === "production") {
  for (const [name, value] of [["JWT_SECRET", secrets.access], ["JWT_REFRESH_SECRET", secrets.refresh]]) {
    if (value.length < 32 || value.startsWith("change_")) {
      throw new Error(`Set ${name} to a long random value (32 characters or more) before going online.`);
    }
  }
}

module.exports = secrets;
