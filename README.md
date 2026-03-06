# Matcha 🌸

A dating web application — School 42 project.

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite |
| Backend | Node.js + Express |
| Database | PostgreSQL 16 |
| Real-time | Socket.io |
| Reverse proxy | Nginx |
| Containers | Docker + docker-compose |

## Getting started

```bash
# 1. Clone
git clone <repo> && cd matcha

# 2. Setup backend env
cp backend/.env.example backend/.env
# Edit backend/.env with your values

# 3. Start everything
docker compose up --build
```

App available at **http://localhost**

| Service | Direct port |
|---|---|
| Frontend (Vite HMR) | http://localhost:5173 |
| Backend API | http://localhost:3000 |
| PostgreSQL | localhost:5432 |

## Development

```bash
# Run backend tests
cd backend && npm test

# Run frontend tests
cd frontend && npm test

# Lint
cd backend && npm run lint
cd frontend && npm run lint
```

## Project structure

```
matcha/
├── backend/
│   ├── src/
│   │   ├── controllers/    # Route handlers
│   │   ├── db/
│   │   │   ├── migrations/ # SQL migration files (auto-run by postgres)
│   │   │   └── pool.js     # pg connection pool + query helper
│   │   ├── middleware/     # Express middleware
│   │   ├── routes/         # Express routers
│   │   ├── services/       # Business logic (email, etc.)
│   │   ├── sockets/        # Socket.io event handlers
│   │   ├── app.js          # Express app setup
│   │   └── index.js        # Server entry point
│   └── tests/
├── frontend/
│   └── src/
│       ├── components/
│       │   └── layout/     # Header, Footer, Layout, ProtectedRoute
│       ├── context/        # React contexts (Auth, Socket)
│       ├── pages/          # Page components
│       ├── services/       # API client (axios)
│       └── tests/
├── nginx/                  # Nginx reverse proxy config
├── docker-compose.yml
└── docker-compose.prod.yml
```

## Security checklist (from subject)

- [x] Passwords hashed with bcrypt (12 rounds)
- [x] JWT authentication
- [x] Parameterized SQL queries (no ORM, no SQL injection)
- [x] Helmet.js security headers
- [x] Rate limiting on API and auth endpoints
- [x] Input validation with express-validator
- [x] CORS restricted to frontend origin
- [ ] XSS protection (sanitize all user inputs before rendering)
- [ ] File upload validation (type, size, magic bytes)
- [ ] CSRF protection (if using cookies)

## Environment variables

See `backend/.env.example` for all required variables.
**Never commit `.env` files.**
