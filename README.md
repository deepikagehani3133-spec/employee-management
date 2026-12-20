# Employee Management System

A full-stack employee management app: Node.js + Express + MongoDB backend, React (Vite) frontend. CRUD over an `employees` collection, ready to be extended with auth, RBAC, and advanced features in later phases.

## Repository layout

```
employee_management/
├── backend/                    Node + Express + Mongoose API
│   ├── config/                 env validation
│   ├── controllers/            HTTP handlers
│   ├── middleware/             errorHandler, notFoundHandler
│   ├── models/                 Mongoose schemas
│   ├── repositories/           data access
│   ├── routes/                 Express routers
│   ├── services/               business logic
│   ├── utils/                  AppError + helpers
│   ├── validators/             request validation (Phase 2)
│   ├── .env.example            template; copy to .env
│   └── server.js               entry point
└── frontend/
    └── react_frontend/         Vite + React 18 + React Router 6
        ├── src/
        │   ├── components/     Card, Loader, Widgets
        │   ├── contexts/       ConfigContext (UI state)
        │   ├── layouts/        AdminLayout, GuestLayout
        │   ├── routes/         router factory
        │   ├── store/          action types
        │   ├── utils/          helpers
        │   └── views/          auth, dashboard, sample, ui-elements
        ├── .env                Vite env vars (VITE_APP_BASE_NAME, etc.)
        └── vite.config.mjs
```

## Prerequisites

- **Node.js 18+** (the legacy frontend is gone; nothing pins Node 8 anymore).
- **A running MongoDB** (local or Atlas).

## Quick start

```bash
# 1. Backend
cd backend
cp .env.example .env          # then edit MONGO_URI if needed
npm install
npm run dev                   # nodemon on :5000

# 2. Frontend (new terminal)
cd frontend/react_frontend
npm install
npm run start                 # vite dev server on :3000
```

Open <http://localhost:3000/DashboardKit> (the path comes from `VITE_APP_BASE_NAME` in `frontend/react_frontend/.env`).

## Environment variables

### Backend — `backend/.env`

| Variable | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | no | `development` | `development` / `test` / `production` |
| `PORT` | no | `5000` | HTTP port |
| `MONGO_URI` | **yes** | — | Full Mongo connection string |
| `CORS_ORIGIN` | no | `http://localhost:3000` | Comma-separated allow-list. `*` is dev-only. |
| `CORS_CREDENTIALS` | no | `false` | Whether to send `Access-Control-Allow-Credentials` |

The server will refuse to start if `MONGO_URI` is missing or malformed.

### Frontend — `frontend/react_frontend/.env`

| Variable | Default | Description |
|---|---|---|
| `VITE_APP_VERSION` | `v1.0.0` | Display version |
| `GENERATE_SOURCEMAP` | `false` | Vite sourcemap toggle |
| `PUBLIC_URL` | `https://dashboardkit.io/react/free` | Marketing URL |
| `VITE_APP_BASE_NAME` | `/DashboardKit` | Router basename — change to `/` to serve at root |

## API reference

All routes are mounted under `/api/employees`.

| Method | Path | Description |
|---|---|---|
| `GET`    | `/api/employees`        | List all employees |
| `GET`    | `/api/employees/:id`    | Get one employee |
| `POST`   | `/api/employees`        | Create an employee |
| `PUT`    | `/api/employees/:id`    | Update an employee |
| `DELETE` | `/api/employees/:id`    | Delete an employee (returns `204`) |

Operational:

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | `{ status, uptime, mongo, env, timestamp }` — 200 healthy, 503 degraded |
| `GET` | `/` | Plain-text confirmation that the server is running |

### Error format

All errors come back as JSON:

```json
{ "error": { "code": "NOT_FOUND", "message": "Employee 6a62... not found" } }
```

Known error codes: `NOT_FOUND`, `VALIDATION_ERROR`, `DUPLICATE_KEY`, `INVALID_ID`, `BAD_REQUEST`, `INTERNAL_ERROR`.

### Smoke test with curl

```bash
curl http://localhost:5000/health
curl http://localhost:5000/api/employees

curl -X POST http://localhost:5000/api/employees \
  -H "Content-Type: application/json" \
  -d '{"name":"Ada","email":"ada@example.com","position":"Engineer"}'
```

## Frontend commands

```bash
npm run start       # dev server (HMR, port 3000)
npm run build       # production build to dist/
npm run preview     # serve the built dist/
npm run lint        # ESLint
npm run lint:fix    # ESLint with --fix
npm run prettier    # Prettier --write
npm run knip        # find unused exports / files / deps
npm run deploy      # build + publish to gh-pages
```

Pre-commit hook (`husky` + `lint-staged`) runs Prettier and ESLint on staged files.

## Development conventions

- **Backend**: CommonJS, 2-space indent, layered architecture (route → controller → service → repository).
- **Frontend**: ES modules, JSX, 2-space indent, ESLint 9 + Prettier 3.
- **No tests yet** — they land in Phase 2 (backend Jest + supertest, frontend Vitest + Testing Library).
- **No CI** — Phase 5 will add GitHub Actions.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Missing environment variables: MONGO_URI` on backend boot | Copy `backend/.env.example` to `backend/.env` and fill in `MONGO_URI`. |
| Browser shows CORS error | Backend isn't allowing your origin. Set `CORS_ORIGIN` in `backend/.env` to the URL you're loading from. |
| Vite dev server opens but page is blank | The router basename is `/DashboardKit` (from `VITE_APP_BASE_NAME`). Use `http://localhost:3000/DashboardKit`. |
| `Failed to connect to MongoDB` on boot | Mongo isn't running or `MONGO_URI` is wrong. |
| Backend listening before DB connects | Was a bug in v1; fixed in Phase 1 — env validation now runs first, then Mongo connect, then `app.listen`. |

## Roadmap

Phase 1 (this release) ships the cleanup: legacy frontend removed, layered backend, env validation, CORS/Helmet, global error handler, `/health`. Phase 2 adds auth, hardened models, request validation, and a wired-up CRUD UI. See `docs/roadmap.md` (when present) for the full plan.
