# IT Help Desk & Ticketing Management System

Full Stack — React + Node.js + Microsoft SQL Server (managed in SSMS)

---

## Project Structure

```
helpdesk/
├── backend/               # Node.js + Express API
│   ├── config/db.js       # Picks SQL Server (your PC) or PostgreSQL (online)
│   ├── middleware/auth.js # JWT verify + RBAC
│   ├── routes/auth.js     # Register, Login, Logout, /me
│   ├── server.js          # Entry point
│   ├── scripts/copy-from-xampp.js # One-time copy of the old MySQL data
│   ├── scripts/load-sample-data.js # Fresh sample tickets, people and articles
│   ├── scripts/setup-online.js # Tables and first Admin for an online database
│   ├── .env.example       # Copy to .env
│   └── package.json
│
├── frontend/              # React + Vite
│   ├── src/
│   │   ├── context/AuthContext.jsx  # Auth state + actions
│   │   ├── utils/api.js             # Axios + interceptors
│   │   ├── components/              # Shell, ticket, board, charts, dialogs
│   │   ├── lib/                     # Dates and text, shared motion timings, ticket urgency
│   │   ├── pages/                   # One file per screen
│   │   ├── styles.css               # Colours, type and layout for both themes
│   │   └── App.jsx                  # Router + protected routes
│   ├── .env
│   └── package.json
│
└── helpdesk_schema.sql    # SQL Server schema (run in SSMS)
```

---

## Step 1 — Create the database in SSMS

You need [SQL Server](https://www.microsoft.com/sql-server/sql-server-downloads) (the free Express or Developer edition is fine) as well as SSMS. SSMS is only the tool that manages it.

1. Open SSMS. Note the **Server name** in the Connect window, for example `localhost\SQLEXPRESS`, then connect
2. **File > Open > File**, choose `helpdesk_schema.sql`
3. Press **F5**

This creates the `helpdesk_db` database with its 16 tables and starter data. Running it again changes nothing.

Demo accounts (all use the password `Hussein123`, which the login page fills in for you):
| Email | Role |
|---|---|
| admin@helpdesk.com | Admin |
| agent@helpdesk.com | IT Support Agent |
| employee@helpdesk.com | Employee |
| manager@helpdesk.com | Manager |

> These accounts and their shared password are for your own PC. The online setup below uses its own passwords.

---

## Step 2 — Setup Backend

Use 64-bit Node.js 22 or later.

```bash
cd backend
npm install
copy .env.example .env
```

In `.env`, set `DB_SERVER` to the server name from SSMS. If you already have a `.env`, keep it, remove the old `DB_HOST`, `DB_PORT`, `DB_USER` and `DB_PASSWORD` lines, and add `DB_SERVER`.

```bash
npm run dev
```

The terminal shows `Connected to helpdesk_db` when the database is reachable.

### Bring over your XAMPP data (optional, once)

Start **MySQL** in XAMPP, then in `backend` run:

```bash
npm run copy-from-xampp
```

It copies people, tickets, comments, history, work logs, ratings, notifications and articles. XAMPP is only read. People keep their passwords, and ticket numbers carry on from the last one. If SQL Server already holds tickets, articles or added accounts, it stops; add `-- --replace` to overwrite them.

### Fill it with sample data (optional)

```bash
npm run load-sample-data
```

It adds 32 tickets with a mix of deadlines, 8 more people and 8 articles. If there are already tickets or articles it stops; add `-- --replace` to back up the database and then replace them. Run it with `--replace` again whenever you want fresh deadlines. New people get the password in the `SAMPLE_PASSWORD` environment variable, or a random one that is shown once.

### If it cannot connect

- **Server not found:** `DB_SERVER` must match the server name in SSMS, and the SQL Server service must be running.
- **Driver not found:** install [ODBC Driver 18 for SQL Server](https://learn.microsoft.com/sql/connect/odbc/download-odbc-driver-for-sql-server).
- **Using a SQL Server login instead of Windows:** set `DB_AUTH=sql`, `DB_USER` and `DB_PASSWORD`. The server must allow SQL Server logins (mixed mode) and have TCP/IP turned on in SQL Server Configuration Manager.

Backend runs on: http://localhost:5000

### API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| POST | /api/auth/register | Create new account |
| POST | /api/auth/login | Login + get JWT |
| POST | /api/auth/logout | Invalidate refresh token |
| POST | /api/auth/refresh | Refresh access token |
| GET  | /api/auth/me | Get current user (protected) |
| GET  | /api/health | Health check |

---

## Step 3 — Setup Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on: http://localhost:5173

---

## Put it online (free)

The site and API run on [Vercel](https://vercel.com), the database on [Neon](https://neon.com). Your PC can be off, and there is nothing to keep awake.

Open [this Vercel link](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fhusseinhamieh313%2Fhelpticket%2Ftree%2Fgo-online&project-name=helpticket&repository-name=helpticket-online&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22neon%22%2C%22productSlug%22%3A%22neon%22%2C%22protocol%22%3A%22storage%22%7D%5D), sign in with GitHub, add the Neon database on its free plan, and deploy. The first build creates the tables and the sample data.

- Vercel copies this branch into a new repository, `helpticket-online`. Push there to update the site.
- **Role buttons:** anyone with the link can sign in as the demo Admin, Agent, Employee or Manager. These accounts can work on tickets, but can't delete things, change people, or write or edit articles. Turn them off with `DEMO_LOGIN=false` in Vercel's environment variables.
- **Your own accounts:** a private one-time link opens `/setup`, where you choose the sign-in for each role (`backend/config/owner.js`). Or set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the environment variables and redeploy, for an Admin only.
- Session keys come from `JWT_SECRET` and `JWT_REFRESH_SECRET` if you set them, otherwise from the database password.
- Vercel's free plan is for non-commercial use.
- The online database is PostgreSQL, not SQL Server, so SSMS can't open it. Your PC keeps using SQL Server, and the two databases are separate.
- `backend/config/db.js` picks the database: PostgreSQL when `DATABASE_URL` is set, SQL Server otherwise. When you change a table, change both `helpdesk_schema.sql` and `helpdesk_schema.postgres.sql`.

---

## Environment Variables

### backend/.env
```
PORT=5000
DB_SERVER=localhost\SQLEXPRESS   # Server name from SSMS
DB_NAME=helpdesk_db
DB_AUTH=windows                  # or sql, with DB_USER and DB_PASSWORD
JWT_SECRET=change_this_in_production
JWT_EXPIRES_IN=1d
JWT_REFRESH_SECRET=change_refresh_secret
JWT_REFRESH_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

### frontend/.env
```
VITE_API_URL=http://localhost:5000/api
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, React Router v6 |
| Motion | Motion for React, respects the reduced-motion setting |
| Dashboard stage | GSAP, 3D cards in `frontend/src/components/Stage.jsx`, colours in `Wash.jsx` |
| Icons and type | Lucide, Gabarito, Onest |
| HTTP Client | Axios (with interceptors) |
| Backend | Node.js, Express 4 |
| Auth | JWT (access + refresh token rotation) |
| Password | bcryptjs (salt rounds: 10) |
| Database | Microsoft SQL Server via mssql |
| Validation | express-validator |

---

## Next Steps (Week 3+)

- [ ] Add ticket CRUD routes (`/api/tickets`)
- [ ] Build `TicketListPage.jsx` and `CreateTicketPage.jsx`
- [ ] Add ticket assignment workflow
- [ ] Email notifications with Nodemailer
- [ ] AI integration with OpenAI API
