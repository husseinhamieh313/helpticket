// One-click demo sign-in for the public site. Anyone can use these accounts, so they can
// look around and work on tickets, but not delete things, change people or edit articles.
// Turn it off with DEMO_LOGIN=false, or on for another host with DEMO_LOGIN=true.
const enabled = process.env.DEMO_LOGIN ? process.env.DEMO_LOGIN === "true" : Boolean(process.env.VERCEL);

const ACCOUNTS = {
  admin: "admin@helpdesk.com",
  agent: "agent@helpdesk.com",
  employee: "employee@helpdesk.com",
  manager: "manager@helpdesk.com",
};

const isDemo = (email) => enabled && Object.values(ACCOUNTS).includes(email);

// fullPath is such as /api/users/123. Express ignores upper and lower case, so this must too.
const isBlocked = (method, fullPath) => {
  const path = fullPath.toLowerCase().replace(/^\/api/, "");
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return false;
  if (path.startsWith("/users")) return true;
  if (path.startsWith("/kb")) return method !== "POST";
  return method === "DELETE" && !path.startsWith("/notifications");
};

// Visitors who made their own account shouldn't have their email shown to other visitors.
const hideEmail = (email) => (/@(helpdesk|example)\.com$/i.test(email) ? email : "Hidden in the demo");

module.exports = { enabled, ACCOUNTS, isDemo, isBlocked, hideEmail };
