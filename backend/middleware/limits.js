const { rateLimit, ipKeyGenerator } = require("express-rate-limit");

const tooMany = (message) => (req, res) => res.status(429).json({ success: false, message });
const minutes = (n) => n * 60 * 1000;

// Ten wrong passwords for one account, then a 15 minute pause. Correct ones don't count.
const perAccount = rateLimit({
  windowMs: minutes(15),
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => String(req.body?.email || "").trim().toLowerCase() || ipKeyGenerator(req.ip),
  handler: tooMany("Too many wrong passwords for this account. Try again in 15 minutes."),
});

// A wider limit for one visitor trying many accounts.
const perVisitor = rateLimit({
  windowMs: minutes(15),
  limit: 100,
  skipSuccessfulRequests: true,
  handler: tooMany("Too many sign-in attempts. Try again in 15 minutes."),
});

const registerLimit = rateLimit({
  windowMs: minutes(60),
  limit: 20,
  handler: tooMany("Too many new accounts from here. Try again in an hour."),
});

const demoLimit = rateLimit({
  windowMs: minutes(15),
  limit: 60,
  handler: tooMany("Too many demo sign-ins from here. Try again in 15 minutes."),
});

// Chat answers can cost money once an API key is set.
const chatLimit = rateLimit({
  windowMs: minutes(10),
  limit: 30,
  keyGenerator: (req) => req.user.id,
  handler: tooMany("You've sent a lot of messages. Try again in a few minutes."),
});

module.exports = { loginLimit: [perVisitor, perAccount], registerLimit, demoLimit, chatLimit };
