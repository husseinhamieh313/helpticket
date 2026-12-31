// Replaces the tickets, people and articles in helpdesk_db with fresh sample data.
//
//   npm run load-sample-data              fills an empty database
//   npm run load-sample-data -- --replace backs up the database first, then replaces what is there
//
// Demo accounts that already exist keep their password. New accounts all get SAMPLE_PASSWORD from
// the environment, or a random one that is printed once. Without --replace nothing is removed,
// so accounts that are already there stay. Roles, categories, priorities and statuses are not touched. Dates are worked out from the moment you run it, so running it
// again brings the deadlines up to date. If anything fails, the database is left as it was.
const { randomBytes, randomUUID } = require("crypto");
const bcrypt = require("bcryptjs");
const db = require("../config/db");

const HOUR = 3600000;
const SLA = { Low: 72, Medium: 24, High: 8, Critical: 2 };

const DEMO = {
  admin:    ["admin@helpdesk.com", "System Admin", "Admin", "IT"],
  agent:    ["agent@helpdesk.com", "Support Agent", "IT Support Agent", "IT"],
  employee: ["employee@helpdesk.com", "John Employee", "Employee", "Finance"],
  manager:  ["manager@helpdesk.com", "Sarah Manager", "Manager", "Operations"],
};
const PEOPLE = {
  rami:  ["rami.haddad@example.com", "Rami Haddad", "IT Support Agent", "IT"],
  nour:  ["nour.khalil@example.com", "Nour Khalil", "IT Support Agent", "IT"],
  maya:  ["maya.farah@example.com", "Maya Farah", "Employee", "Marketing"],
  karim: ["karim.saleh@example.com", "Karim Saleh", "Employee", "Sales"],
  lina:  ["lina.aziz@example.com", "Lina Aziz", "Employee", "Human Resources"],
  tarek: ["tarek.nassar@example.com", "Tarek Nassar", "Employee", "Warehouse"],
  dana:  ["dana.issa@example.com", "Dana Issa", "Employee", "Customer Care"],
  omar:  ["omar.younes@example.com", "Omar Younes", "Employee", "Legal"],
};

// left: hours until the deadline (negative = late). days: due date that many days from today.
// say: [who, text], or [who, text, true] for an internal note. log: [minutes, what was done].
const ACTIVE = [
  { left: -5,   from: "tarek", to: "rami",  cat: "Network", pri: "High", title: "Warehouse scanners keep dropping off Wi-Fi",
    text: "The handheld scanners at loading bays 3 and 4 lose Wi-Fi every few minutes. We are writing stock counts on paper until it is fixed.",
    say: [["rami", "The access point above bay 4 restarts under load. I am bringing a replacement over."], ["tarek", "Thank you. Bay 3 is completely offline now too."]],
    log: [[50, "Checked signal at both bays and pulled the access point logs"]] },
  { left: -1.5, from: "dana", to: "nour", cat: "Software", pri: "Critical", title: "Customer chat is down for the whole support team",
    text: "Nobody in Customer Care can open the chat console since this morning. It stops on a white page after sign-in.",
    say: [["nour", "The vendor confirmed an outage on their side. I am asking for a workaround."], ["nour", "Vendor case opened. Next update promised within the hour.", true]],
    log: [[35, "Reproduced the problem and opened a vendor case"]] },
  { left: -20,  from: "omar", to: "agent", status: "Pending", cat: "Access Request", pri: "Medium", title: "Access to the contracts archive",
    text: "I need read access to the 2024 and 2025 contract folders for an audit.",
    say: [["agent", "I need approval from the folder owner. I have emailed them."]] },
  { left: 0.8,  from: "karim", to: "agent", cat: "Hardware", pri: "Critical", title: "Laptop won't start before a client demo",
    text: "My laptop shows a black screen with a blinking light. I present to a client this afternoon and the slides are on it.",
    say: [["agent", "Please bring it to the IT desk. I am preparing a loan laptop with your files."]] },
  { left: 2.5,  from: "lina", to: "rami", cat: "Email", pri: "High", title: "Job applicants say our emails bounce back",
    text: "Three applicants told me their replies to the careers mailbox were rejected with a 'mailbox full' message.",
    say: [["rami", "The mailbox has reached its limit. I am moving old mail to the archive now."]], log: [[20, "Started archiving mail older than two years"]] },
  { left: 4,    from: "maya", cat: "Software", pri: "High", title: "Design software asks for a licence again",
    text: "The design suite says my licence expired, but it was renewed last month. The campaign files are due tomorrow." },
  { left: 5.5,  from: "employee", to: "nour", cat: "Network", pri: "High", title: "VPN disconnects every ten minutes from home",
    text: "The VPN drops about every ten minutes when I work from home. It is fine in the office.",
    say: [["nour", "Which internet provider do you use at home, and is it on Wi-Fi or a cable?"], ["employee", "Wi-Fi. I will try a cable tonight."]] },
  { left: 9,    from: "dana", to: "agent", cat: "Hardware", pri: "Medium", title: "Headset microphone is very quiet",
    text: "Customers keep asking me to speak up. I tried another USB port and it did not help." },
  { left: 13,   from: "employee", cat: "Software", pri: "Medium", title: "Spreadsheet freezes when I open the budget file",
    text: "The 2027 budget file takes five minutes to open and then stops responding. Other files are fine." },
  { left: 17,   from: "omar", to: "rami", cat: "Hardware", pri: "Medium", title: "Printer on floor 2 leaves black lines",
    text: "Every page from the floor 2 printer has a black line down the left side.",
    say: [["rami", "It looks like the drum. A new one is in the store room and I will fit it today."]], log: [[15, "Cleaned the rollers and printed test pages"]] },
  { left: 22,   from: "karim", cat: "Access Request", pri: "Medium", title: "Add me to the regional sales dashboard",
    text: "I took over the northern region this week and need to see its dashboard." },
  { left: 44,   from: "tarek", to: "nour", cat: "Hardware", pri: "Low", title: "Second monitor for the dispatch desk",
    text: "Dispatch now tracks two systems at once. A second screen would save a lot of switching." },
  { left: 66,   from: "maya", cat: "Other", pri: "Low", title: "Meeting room screen shows the wrong time",
    text: "The booking screen outside meeting room B is one hour ahead." },
  { days: 4,    from: "lina", to: "agent", cat: "Access Request", pri: "High", title: "Accounts for five new starters",
    text: "Five people join on Monday. They need email, building access and the HR portal. The list is with the manager.",
    say: [["agent", "Three of the five accounts are ready. I am waiting for department names for the other two."]], log: [[60, "Created three accounts and ordered access cards"]] },
  { days: 6,    from: "employee", to: "rami", status: "Pending", cat: "Software", pri: "Medium", title: "Install the new accounting plugin",
    text: "Finance needs the bank import plugin before the month closes.",
    say: [["rami", "The plugin is waiting for a security review. I expect an answer this week."]] },
  { days: 9,    from: "dana", cat: "Email", pri: "Medium", title: "Shared mailbox for returns",
    text: "Please create a shared mailbox for returns that the four of us can answer from." },
  { days: 13,   from: "omar", to: "nour", cat: "Software", pri: "Low", title: "Move the legal templates to the new drive",
    text: "The template folder should move to the new shared drive and keep its permissions." },
  { days: 20,   from: "tarek", to: "agent", cat: "Network", pri: "Medium", title: "Network points for the new packing area",
    text: "The packing area opens next month and needs six network points and one printer.",
    say: [["agent", "I will walk the area with the contractor and send you a plan."]] },
];

// ago: hours since it was created. took: hours until it was solved.
const SOLVED = [
  { ago: 30,  took: 5,   from: "maya", to: "nour", cat: "Email", pri: "High", title: "Newsletter lands in spam", fix: "Added the missing sender record. Test emails now reach the inbox.", mins: 70, stars: 5, words: "Quick and clearly explained." },
  { ago: 46,  took: 1.2, from: "dana", to: "agent", cat: "Access Request", pri: "Critical", title: "Locked out of my account", fix: "Unlocked the account and reset the sign-in app.", mins: 15, stars: 5, words: "Back online in minutes, thank you!" },
  { ago: 70,  took: 20,  from: "karim", to: "rami", cat: "Hardware", pri: "Medium", title: "Laptop battery lasts under an hour", fix: "Replaced the battery. It now holds a full charge.", mins: 45, stars: 4 },
  { ago: 95,  took: 6,   from: "employee", to: "agent", cat: "Software", pri: "High", title: "Invoice export gives an empty file", fix: "The export folder had moved. I corrected the path and ran the export again.", mins: 55, stars: 5 },
  { ago: 120, took: 31,  from: "omar", to: "nour", cat: "Software", pri: "Medium", title: "PDF signatures show as invalid", fix: "Installed the updated certificate on your computer.", mins: 40, stars: 3, words: "Fixed, but it took longer than a day." },
  { ago: 150, took: 48,  from: "lina", to: "agent", cat: "Hardware", pri: "Low", title: "Replace a worn keyboard", fix: "New keyboard delivered to your desk.", mins: 10, stars: 5 },
  { ago: 190, took: 7,   from: "tarek", to: "rami", cat: "Network", pri: "High", title: "Label printer is not on the network", fix: "Gave the printer a fixed address and added it to dispatch.", mins: 65, stars: 4 },
  { ago: 240, took: 19,  from: "maya", to: "agent", cat: "Access Request", pri: "Medium", title: "Access to the photo library", fix: "Added you to the Marketing group, which includes the library.", mins: 10 },
  { ago: 290, took: 22,  from: "employee", to: "nour", cat: "Network", pri: "Medium", title: "Slow internet in the finance office", fix: "A faulty cable was limiting the whole room. Replaced it.", mins: 90, stars: 5, words: "Huge difference." },
  { ago: 340, took: 60,  from: "dana", to: "rami", cat: "Other", pri: "Low", title: "Desk phone shows the wrong name", fix: "Updated the name in the phone directory.", mins: 10, closed: true },
  { ago: 410, took: 1.6, from: "karim", to: "nour", cat: "Email", pri: "Critical", title: "Clicked a link in a suspicious email", fix: "Reset the password, signed out all devices and scanned the laptop. Nothing was found.", mins: 80, stars: 5, words: "Calm and helpful.", closed: true },
  { ago: 480, took: 28,  from: "omar", to: "agent", cat: "Software", pri: "Medium", title: "Calendar invites arrive an hour late", fix: "The time zone was wrong in the calendar settings.", mins: 20, stars: 4, closed: true },
  { ago: 560, took: 40,  from: "lina", to: "rami", cat: "Software", pri: "Low", title: "Add the Arabic keyboard layout", fix: "Added the layout and showed the shortcut for switching.", mins: 10, stars: 5, words: "شكرا جزيلا", closed: true },
  { ago: 650, took: 6.5, from: "tarek", to: "nour", cat: "Hardware", pri: "High", title: "Dispatch computer restarts by itself", fix: "Replaced a failing power supply.", mins: 75, stars: 4, closed: true },
];

const ARTICLES = [
  ["agent", "Access Request", 1, 1, 148, "Reset your password", "1. On the sign-in page, contact IT if your account is locked.\n2. Choose a password with at least 8 characters, one capital letter and one number.\n3. Sign out and back in on your phone and laptop.\n\nNever share your password, not even with IT."],
  ["nour", "Network", 1, 1, 96, "Fix a VPN that keeps disconnecting", "1. Move closer to your router or use a network cable.\n2. Close the VPN, wait ten seconds and connect again.\n3. Restart your router if it still drops.\n\nIf it continues, create a ticket with the time of the last disconnect."],
  ["rami", "Hardware", 1, 1, 73, "Clear a paper jam", "1. Turn the printer off.\n2. Open the front cover and pull the paper out slowly with both hands.\n3. Check the back cover for torn pieces.\n4. Close everything and turn the printer on."],
  ["nour", "Email", 1, 1, 121, "Spot a suspicious email", "Be careful when an email:\n- asks for your password or a payment\n- pushes you to act right now\n- comes from an address you do not recognise\n\nDo not click. Create a Critical ticket if you already did."],
  ["agent", "Other", 1, 1, 54, "Write a ticket that gets solved faster", "Include what you were doing, what you expected, and what happened instead. Add the exact error message, and choose Critical only when work has stopped."],
  ["admin", "Software", 1, 1, 39, "Ask for new software", "Create a Software ticket with the product name, why you need it and who will use it. New products need a security review, which usually takes a week."],
  ["rami", "Hardware", 1, 0, 0, "Set up a second monitor", "1. Connect the cable to the laptop or dock.\n2. Press Windows + P and choose Extend.\n3. Drag the screens into the right order in Display settings."],
  ["nour", "Network", 0, 0, 0, "Guest Wi-Fi for visitors", "Draft: how to give a visitor a one-day Wi-Fi code from reception."],
];

/** Turns the lists above into rows. `ids` maps names to ids that are already in the database. */
function build(now, ids) {
  const rows = { tickets: [], ticket_history: [], ticket_assignments: [], ticket_comments: [], work_logs: [], ticket_ratings: [], notifications: [], activity_logs: [] };
  const at = (ms) => new Date(Math.min(ms, now - 1000));
  const nameOf = (key) => ids.users[key].name;
  const idOf = (key) => ids.users[key].id;

  const all = [
    ...ACTIVE.map((t) => {
      const sla = SLA[t.pri] * HOUR;
      if (t.days) {
        const due = new Date(now);
        due.setUTCHours(0, 0, 0, 0);
        due.setUTCDate(due.getUTCDate() + t.days);
        return { ...t, due, made: now - (30 + t.days * 2) * HOUR, end: now };
      }
      return { ...t, made: now + t.left * HOUR - sla, end: now };
    }),
    ...SOLVED.map((t) => ({ ...t, made: now - t.ago * HOUR, end: now - (t.ago - t.took) * HOUR, solved: true })),
  ].sort((a, b) => a.made - b.made);

  all.forEach((t, i) => {
    const id = randomUUID();
    const ref = `TKT-${String(i + 1).padStart(5, "0")}`;
    const status = t.solved ? (t.closed ? "Closed" : "Resolved") : t.status || (t.to ? "In Progress" : "Open");
    // Events are spread evenly between creation and the end
    const events = [];
    if (t.to) events.push("assign");
    if (t.status === "Pending") events.push("pending");
    (t.say || []).forEach((s) => events.push({ say: s }));
    (t.log || (t.mins ? [[t.mins, t.fix]] : [])).forEach((l) => events.push({ log: l }));
    if (t.solved) events.push({ say: [t.to, t.fix] });
    const step = (t.end - t.made) / (events.length + 1);
    let last = t.made;

    const history = (who, when, action, field, from, to, note) => rows.ticket_history.push({
      id: randomUUID(), ticket_id: id, actor_id: idOf(who), action, field_name: field, old_value: from, new_value: to, note, created_at: at(when),
    });
    const notify = (who, when, type, message) => {
      const targets = new Set(["admin", "manager", t.from, ...(t.to ? [t.to] : [])]);
      targets.delete(who);
      targets.forEach((user) => rows.notifications.push({
        id: randomUUID(), user_id: idOf(user), ticket_id: id, type, message: `[${ref}] ${message}`,
        is_read: now - when > 12 * HOUR, created_at: at(when),
      }));
    };

    const created = JSON.stringify({ title: t.title, category_id: ids.categories[t.cat], priority_id: ids.priorities[t.pri] });
    const ticket = {
      id, reference_no: ref, title: t.title, description: t.text || `${t.title}. Please help when you can.`,
      created_by: idOf(t.from), assigned_to: t.to ? idOf(t.to) : null, category_id: ids.categories[t.cat],
      priority_id: ids.priorities[t.pri], status_id: ids.statuses[status], due_date: t.due || null,
      resolved_at: t.solved ? at(t.end) : null, created_at: at(t.made),
    };
    rows.tickets.push(ticket);
    history(t.from, t.made, "CREATED", null, null, created, "Ticket created");
    rows.activity_logs.push({ id: randomUUID(), user_id: idOf(t.from), ticket_id: id, action: "TICKET_CREATED", new_value: created, created_at: at(t.made) });

    events.forEach((event, n) => {
      const when = t.made + step * (n + 1);
      last = when;
      if (event === "assign") {
        rows.ticket_assignments.push({ id: randomUUID(), ticket_id: id, assigned_to: idOf(t.to), assigned_by: idOf("manager"), assigned_at: at(when), note: null });
        history("manager", when, "ASSIGNED", "assigned_to", "Unassigned", nameOf(t.to), null);
        history("manager", when + 1000, "STATUS_CHANGED", "status", "Open", "In Progress", "Auto-changed on assignment");
        notify("manager", when, "ticket_assigned", `Assigned to ${nameOf(t.to)} by ${nameOf("manager")}`);
      } else if (event === "pending") {
        history(t.to, when, "STATUS_CHANGED", "status", "In Progress", "Pending", null);
        notify(t.to, when, "status_changed", `Status changed from In Progress to Pending by ${nameOf(t.to)}`);
      } else if (event.say) {
        const [who, body, internal = false] = event.say;
        rows.ticket_comments.push({ id: randomUUID(), ticket_id: id, author_id: idOf(who), body, is_internal: internal, created_at: at(when), updated_at: at(when) });
        history(who, when, internal ? "INTERNAL_NOTE_ADDED" : "COMMENT_ADDED", null, null, body, internal ? "Internal note" : null);
        if (!internal) notify(who, when, "comment_added", `${nameOf(who)}: "${body.slice(0, 100)}"`);
      } else {
        const [minutes, description] = event.log;
        rows.work_logs.push({ id: randomUUID(), ticket_id: id, user_id: idOf(t.to), minutes, description, logged_at: at(when) });
        history(t.to, when, "WORK_LOGGED", null, null, `${minutes} min — ${description}`, null);
      }
    });

    if (t.solved) {
      last = t.end;
      history(t.to, t.end, "STATUS_CHANGED", "status", "In Progress", "Resolved", null);
      notify(t.to, t.end, "status_changed", `Status changed from In Progress to Resolved by ${nameOf(t.to)}`);
      if (t.closed) {
        last = t.end + 24 * HOUR;
        history("admin", last, "STATUS_CHANGED", "status", "Resolved", "Closed", null);
      }
      if (t.stars) {
        const when = at(t.end + 2 * HOUR);
        rows.ticket_ratings.push({ id: randomUUID(), ticket_id: id, user_id: idOf(t.from), rating: t.stars, comment: t.words || null, created_at: when, updated_at: when });
        history(t.from, when.getTime(), "RATING_SUBMITTED", "rating", null, String(t.stars), t.words || null);
      }
    }
    ticket.updated_at = at(last);
  });

  rows.kb_articles = ARTICLES.map(([who, cat, is_published, is_approved, view_count, title, body], i) => {
    const when = at(now - (40 - i * 4) * 24 * HOUR);
    return { id: randomUUID(), title, body, author_id: idOf(who), category_id: ids.categories[cat], is_published, is_approved, view_count, created_at: when, updated_at: when };
  });
  return rows;
}

// Children before parents
const CLEARED = ["ticket_ratings", "work_logs", "ticket_history", "ticket_assignments", "ticket_attachments", "ticket_comments", "notifications", "activity_logs", "kb_articles", "tickets"];
const FILLED = ["tickets", "ticket_comments", "ticket_assignments", "ticket_history", "work_logs", "ticket_ratings", "notifications", "activity_logs", "kb_articles"];

async function backUp() {
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  const [[{ name }]] = await db.query("SELECT DB_NAME() AS name");
  const file = `${name}-before-sample-data-${stamp}.bak`; // goes to SQL Server's own backup folder
  await db.query("BACKUP DATABASE ? TO DISK = ? WITH COPY_ONLY, CHECKSUM, INIT", [name, file]);
  await db.query("RESTORE VERIFYONLY FROM DISK = ? WITH CHECKSUM", [file]);
  const [saved] = await db.query(
    `SELECT TOP 1 f.physical_device_name AS path FROM msdb.dbo.backupset s
     JOIN msdb.dbo.backupmediafamily f ON f.media_set_id = s.media_set_id
     WHERE s.database_name = ? AND f.physical_device_name LIKE ? ORDER BY s.backup_finish_date DESC`,
    [name, `%${file}`]
  );
  if (!saved.length) throw new Error("The backup could not be found afterwards, so nothing was replaced.");
  return saved[0].path;
}

const lookup = async (query, table) => Object.fromEntries((await query(`SELECT id, name FROM ${table}`))[0].map((r) => [r.name, r.id]));

async function main() {
  const demoEmails = Object.values(DEMO).map(([email]) => email);
  const marks = demoEmails.map(() => "?").join(", ");
  const [[found]] = await db.query(
    `SELECT (SELECT COUNT(*) FROM tickets) AS tickets, (SELECT COUNT(*) FROM kb_articles) AS articles,
            (SELECT COUNT(*) FROM users WHERE email NOT IN (${marks})) AS people`,
    demoEmails
  );
  const replace = process.argv.includes("--replace") && Boolean(found.tickets || found.articles || found.people);
  if (found.tickets || found.articles || replace) {
    const what = `${found.tickets} ticket(s), ${found.articles} article(s) and ${found.people} added account(s)`;
    if (!replace) {
      throw new Error(`${db.describe()} already has ${what}. Nothing was changed. To back them up and replace them, run: npm run load-sample-data -- --replace`);
    }
    console.log(`Backing up ${what}...`);
    console.log(`✅ Backup saved and verified: ${await backUp()}`);
  }

  // "Aa1" makes sure a random password also meets the app's own rules
  const password = process.env.SAMPLE_PASSWORD || `Aa1${randomBytes(9).toString("base64url")}`;
  const hash = await bcrypt.hash(password, 10);
  const added = [];
  const now = Date.now();

  await db.transaction(async (query) => {
    if (replace) {
      for (const table of CLEARED) await query(`DELETE FROM ${table}`);
      await query(`DELETE FROM users WHERE email NOT IN (${marks})`, demoEmails);
    }

    const ids = {
      categories: await lookup(query, "categories"), priorities: await lookup(query, "priorities"),
      statuses: await lookup(query, "statuses"), users: {},
    };
    const roles = await lookup(query, "roles");
    for (const [key, [email, name, role, department]] of Object.entries({ ...DEMO, ...PEOPLE })) {
      const find = () => query("SELECT id, full_name AS name FROM users WHERE email = ?", [email]);
      let [[user]] = await find();
      if (!user) {
        await query("INSERT INTO users (full_name, email, password_hash, role_id, department, created_at) VALUES (?, ?, ?, ?, ?, ?)",
          [name, email, hash, roles[role], department, new Date(now - 60 * 24 * HOUR)]);
        [[user]] = await find();
        added.push(email);
      }
      ids.users[key] = user;
    }

    const rows = build(now, ids);
    for (const table of FILLED) {
      for (const row of rows[table]) {
        const cols = Object.keys(row);
        await query(`INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`, Object.values(row));
      }
    }
    await query(`ALTER SEQUENCE ticket_ref_seq RESTART WITH ${rows.tickets.length + 1}`);
    console.table(Object.fromEntries([["users", Object.keys(ids.users).length], ...FILLED.map((t) => [t, rows[t].length])]));
  });
  console.log(`✅ New sample data is in ${db.describe()}.`);
  if (added.length) {
    console.log(`New accounts: ${added.join(", ")}`);
    console.log(process.env.SAMPLE_PASSWORD ? "Their password is the SAMPLE_PASSWORD you set." : `Their password, shown only this once: ${password}`);
  }
}

main()
  .catch((err) => {
    console.error(`❌ ${err.message || err.code || err}`);
    process.exitCode = 1;
  })
  .finally(() => db.close().catch(() => {}));
