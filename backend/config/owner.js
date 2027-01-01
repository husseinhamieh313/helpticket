// The private one-time link where the site's owner makes their own account for each role.
// Only the code's SHA-256 is kept here, so reading this file doesn't help anyone open the link.
// It stops working at the date below, or as soon as an Admin besides the demo one exists.
const crypto = require("crypto");

const CODE_HASH = process.env.OWNER_CODE_HASH || "24782fc59b5292ea139e28aea8f01cbecaf53562e3a81cb60672a6dce6352ecf";
const EXPIRES = Date.parse("2027-01-08T00:00:00Z");

const isOwner = (code) => {
  const given = crypto.createHash("sha256").update(String(code || "")).digest();
  return Date.now() < EXPIRES && crypto.timingSafeEqual(given, Buffer.from(CODE_HASH, "hex"));
};

const ROLES = ["Admin", "IT Support Agent", "Employee", "Manager"];

module.exports = { isOwner, ROLES };
