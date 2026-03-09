# Backend

This document explains the structure of the backend, the reasoning behind each technical choice, and how to get started.

---

## Table of contents

- [Stack](#stack)
- [Getting started](#getting-started)
- [Project structure](#project-structure)
- [Architecture](#architecture)
- [Security](#security)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Database](#database)
- [Real-time (Socket.io)](#real-time-socketio)
- [Testing](#testing)
- [Code quality](#code-quality)

---

## Stack

| Technology | Role | Why |
|---|---|---|
| Node.js 22 | Runtime | Latest LTS, native ES modules |
| Express | HTTP framework | Lightweight, no ORM (required by subject) |
| PostgreSQL 16 | Database | Relational, free, required by subject |
| Socket.io | Real-time | Chat + notifications with <10s delay (required by subject) |
| bcrypt | Password hashing | Industry standard, slow by design (brute-force resistant) |
| JWT | Authentication | Stateless, no session storage needed |
| nodemailer | Email sending | Email verification + password reset |
| helmet | HTTP security headers | Prevents common attacks (XSS, clickjacking, etc.) |
| express-rate-limit | Rate limiting | Brute-force protection on auth endpoints |
| express-validator | Input validation | Validates and sanitizes all incoming data |

---

## Getting started

```bash
# Install dependencies
npm install

# Copy the environment file and fill in your values
cp .env.example .env

# Start the database (from the root of the project)
docker compose up db

# Start the backend in development mode (hot reload)
npm run dev
```

The server starts on `http://localhost:3000`.

---

## Project structure

```
backend/
├── src/
│   ├── index.js          # Entry point — starts the HTTP server
│   ├── app.js            # Express setup — middlewares and routes
│   ├── controllers/
│   │   └── auth.js       # register, login, logout, verifyEmail, forgotPassword, resetPassword
│   ├── db/
│   │   ├── pool.js       # PostgreSQL connection pool + query() helper
│   │   └── migrations/
│   │       └── 001_init.sql  # Full database schema (auto-run on first Docker start)
│   ├── middleware/
│   │   ├── authenticate.js   # Verifies JWT on protected routes
│   │   ├── errorHandler.js   # Central error handler (must be last in app.js)
│   │   ├── notFound.js       # 404 handler (must be second to last in app.js)
│   │   └── validate.js       # Reads express-validator results, returns 422 on failure
│   ├── routes/
│   │   ├── auth.js       # POST /api/auth/* — public routes
│   │   ├── users.js      # GET/PUT /api/users/* — protected routes
│   │   └── profiles.js   # GET /api/profiles/* — protected routes
│   ├── services/
│   │   └── email.js      # sendVerificationEmail, sendPasswordResetEmail
│   └── sockets/
│       └── index.js      # Socket.io init, chat events, createNotification()
└── tests/
    └── health.test.js    # Basic smoke test (no DB required)
```

---

## Architecture

A request in Express passes through a chain of functions called **middlewares**. Each middleware does one small thing, then either responds or passes control to the next one via `next()`.

Here is the full chain for a protected endpoint like `POST /api/auth/login`:

```
Request
  → helmet()            adds security headers
  → cors()              checks the request origin
  → rateLimit()         checks the request rate per IP
  → express.json()      parses the body into req.body
  → authRoutes          matches /api/auth/login
  → body() rules        validates username and password fields
  → validate()          returns 422 if validation failed
  → authController.login  runs the actual logic
  → res.json(token)     sends the response
```

If anything throws an error at any point:
```
  → errorHandler()      catches it, formats and sends the error response
```

### Why `index.js` and `app.js` are separate

`app.js` sets up Express but does not start the server. `index.js` creates the HTTP server, attaches Socket.io to it, and then starts listening.

The reason: in tests, we import `app.js` directly. This lets supertest make real HTTP requests without binding to a port. If everything were in `index.js`, each test file would start a real server.

### Why routes and controllers are separate

Routes define **what URLs exist and how to validate them**. Controllers define **what happens when a URL is called**. Keeping them separate means:

- Routes stay short and easy to scan.
- Controllers contain pure logic with no routing concerns.
- You can read all available endpoints at a glance in `routes/`.

### Why services exist

Services contain business logic that has no dependency on Express (`req`/`res`). For example, `email.js` knows how to send an email — it does not care whether it was called from a route or a cron job. This makes services easy to reuse and easy to test in isolation.

---

## Security

These are the mandatory security requirements from the subject and how we address them.

### Passwords

Passwords are hashed with **bcrypt at 12 rounds** before being stored. We never store plain text. 12 rounds means each hash takes ~300ms to compute — fast enough for users, but prohibitively slow for brute-force attacks.

```js
const password_hash = await bcrypt.hash(password, 12);
await bcrypt.compare(plainPassword, password_hash); // returns true/false
```

### SQL injection

We **never interpolate user input into SQL strings**. Every query uses parameterized placeholders:

```js
// ✅ Safe — PostgreSQL escapes the value automatically
query('SELECT * FROM users WHERE username = $1', [username]);

// ❌ Never do this — SQL injection risk
query(`SELECT * FROM users WHERE username = '${username}'`);
```

### JWT authentication

After login, the server issues a **JSON Web Token** signed with `JWT_SECRET`. The client sends it in every subsequent request:

```
Authorization: Bearer <token>
```

The `authenticate` middleware verifies the signature on every protected route. A token cannot be forged without knowing the secret.

### User enumeration prevention

On login, whether the username does not exist or the password is wrong, we always return `"Invalid credentials"` — never `"User not found"` vs `"Wrong password"`. Same principle on forgot-password: we always return the same message regardless of whether the email is registered.

### HTTP security headers

`helmet` sets a collection of HTTP headers that protect against common browser-based attacks: clickjacking, MIME sniffing, XSS via `Content-Security-Policy`, etc.

### Rate limiting

Auth endpoints are limited to **20 requests per 15 minutes per IP**. All other API endpoints are limited to 100 requests per 15 minutes. This slows down brute-force and credential stuffing attacks.

### Input validation and sanitization

Every incoming field is validated with `express-validator` before reaching the controller. Invalid requests are rejected with a `422` before any DB query runs.

---

## Environment variables

Copy `.env.example` to `.env` and fill in your values. Never commit `.env` to Git.

| Variable | Description |
|---|---|
| `PORT` | Port the Express server listens on (default: 3000) |
| `NODE_ENV` | `development` or `production` |
| `POSTGRES_HOST` | Database host (`db` inside Docker, `localhost` outside) |
| `POSTGRES_PORT` | Database port (default: 5432) |
| `POSTGRES_USER` | Database user |
| `POSTGRES_PASSWORD` | Database password |
| `POSTGRES_DB` | Database name |
| `JWT_SECRET` | Secret used to sign JWTs — use a long random string in production |
| `JWT_EXPIRES_IN` | Token lifetime (e.g. `7d`, `24h`) |
| `SMTP_HOST` | SMTP server host |
| `SMTP_PORT` | SMTP server port |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password |
| `EMAIL_FROM` | Sender address for emails |
| `FRONTEND_URL` | Frontend origin — used in email links and CORS |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window in milliseconds (default: 900000 = 15min) |
| `RATE_LIMIT_MAX` | Max requests per window per IP (default: 100) |

For SMTP in development, use [Mailtrap](https://mailtrap.io) — it catches all outgoing emails in a test inbox without sending them for real.

---

## Scripts

Run these from the `backend/` directory.

| Command | Description |
|---|---|
| `npm run dev` | Start with nodemon (hot reload on file changes) |
| `npm start` | Start without hot reload (production) |
| `npm test` | Run all tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Run tests and generate a coverage report |
| `npm run lint` | Check code for errors and style issues |
| `npm run lint:fix` | Auto-fix fixable lint issues |
| `npm run format` | Format all files with Prettier |
| `npm run format:check` | Check formatting without modifying files |

---

## Database

### Connection pool

We use `pg.Pool` from the `pg` library (no ORM — required by the subject). A pool keeps multiple database connections open and reuses them across requests, which is much more efficient than opening a new connection per request.

The pool is initialized once in `src/db/pool.js` and exported as two functions:

- `query(text, params)` — for simple queries. Use this 95% of the time.
- `getClient()` — for transactions where multiple queries must succeed or fail together.

```js
import { query, getClient } from '../db/pool.js';

// Simple query
const result = await query('SELECT * FROM users WHERE id = $1', [userId]);
const user = result.rows[0];

// Transaction
const client = await getClient();
try {
  await client.query('BEGIN');
  await client.query('INSERT INTO ...', [...]);
  await client.query('UPDATE ...', [...]);
  await client.query('COMMIT');
} catch (err) {
  await client.query('ROLLBACK');
  throw err;
} finally {
  client.release(); // always release back to the pool
}
```

### Migrations

The schema is defined in `src/db/migrations/001_init.sql`. Docker mounts this folder into `docker-entrypoint-initdb.d/`, which means PostgreSQL runs it automatically the first time the container starts.

It will **not** re-run if the data volume already exists — so if you need to reset the database:

```bash
docker compose down -v  # removes the volume
docker compose up db    # recreates it and re-runs the migration
```

If you add a new table or column later, create a new file: `002_add_something.sql`. PostgreSQL runs them in alphabetical order.

---

## Real-time (Socket.io)

Socket.io is initialized in `src/sockets/index.js` and attached to the HTTP server in `src/index.js`. Unlike HTTP, a socket connection stays open permanently in both directions — the server can push data to the client at any time.

### Authentication

Every socket connection must provide a valid JWT in the handshake. The Socket.io middleware verifies it before any event handler runs. Unauthenticated connections are rejected immediately.

### Rooms

When a user connects, they join a private room named after their ID:

```js
socket.join(`user:${userId}`);
```

This lets us send events to a specific user from anywhere in the backend — for example from a controller when someone likes a profile:

```js
import { io } from '../sockets/index.js';
io.to(`user:${profileOwnerId}`).emit('notification:new', { type: 'like' });
```

### `createNotification(userId, fromUserId, type)`

This exported function creates a notification row in the database and immediately emits it to the recipient's socket room. Call it from any controller when a notifiable event occurs.

Supported notification types (defined as a PostgreSQL enum): `like`, `unlike`, `match`, `profile_view`, `message`.

---

## Testing

Tests live in `backend/tests/` and use **Jest** + **supertest**.

Supertest makes real HTTP requests against `app.js` without starting a server on a real port — which is why `app.js` and `index.js` are kept separate.

```bash
# Start the DB first
docker compose up db

# Then run tests
npm test
```

We test against a real database rather than mocking it. This gives more confidence that the actual SQL queries work correctly.

---

## Code quality

We use **ESLint** for linting and **Prettier** for formatting. Both run automatically in CI on every push.

```bash
npm run lint        # check for issues
npm run lint:fix    # auto-fix what can be fixed
npm run format      # reformat all files
```

Key rules enforced by ESLint:

- No `var` — use `const` or `let`
- Prefer `const` when a variable is never reassigned
- No unused variables
- Always use `===` instead of `==`
- Always use curly braces on `if`/`else`

Configure your editor to run ESLint and Prettier on save to avoid CI failures.