# dw — Concert Ticket Booking System

A full-stack concert seat reservation application built as a take-home assessment. Users browse concerts and reserve one seat per show. Admins manage the concert catalogue. The frontend never holds the JWT — authentication uses the BFF (Backend For Frontend) pattern with an HttpOnly cookie.

---

## Architecture

```
Browser (port 3000)
  |
  | same-origin fetch / form submit
  v
Next.js 16 — dw-web  (BFF layer)
  |- proxy.ts         — route guard: verifies dw_session cookie, role redirects
  |- /api/auth/*      — login / register / logout / me  (sets HttpOnly cookie)
  |- /api/concerts/*  — proxied concert reads + reserve action
  |- /api/reservations/* — proxied cancel + my-reservations
  |- /api/admin/*     — proxied admin concert CRUD + audit trail
  |
  | server-to-server Bearer JWT (JWT_SECRET shared between services)
  v
NestJS — dw-api  (port 3001)
  |- /auth/*          — register, register/admin, login
  |- /concerts/*      — CRUD (ADMIN), read (any authed user)
  |- /reservations/*  — reserve, cancel, my history
  |- /admin/*         — audit event log, stats dashboard
  |
  | Prisma 7 (pg adapter, UUIDv7 PKs)
  v
PostgreSQL 16  (port 5432)
  - Role / Permission / RolePermission  (RBAC reference data, seeded)
  - User, Concert, Reservation          (core domain)
  - ReservationEvent                    (append-only audit log, denormalized)
```

**Security model:** The browser calls only same-origin Next.js route handlers. The JWT lives exclusively in an `HttpOnly; SameSite=Lax` cookie named `dw_session`, set by the BFF. `document.cookie` cannot read it. All authenticated API calls are proxied server-side with the Bearer token injected by the BFF.

---

## Prerequisites

- **Node.js** 20+ (24 recommended — matches the Docker image)
- **Docker** 24+
- **Docker Compose** v2 (`docker compose` command)
- **npm** 10+

---

## Run with Docker (recommended — full stack in one command)

```bash
git clone <repo-url>
cd dw
docker compose up -d --build
```

Wait ~30 seconds for the API container to run migrations and seed. Then open:

- **User portal:** http://localhost:3000
- **Admin portal:** http://localhost:3000/admin/login

The compose file sets all required environment variables inline. No `.env` file is needed for the Docker path.

**Default seeded accounts:**

| Portal    | Email           | Password    |
|-----------|-----------------|-------------|
| Admin     | admin@dw.local  | Admin#2025  |
| User      | demo@dw.local   | Demo#2025   |

To watch container logs: `docker compose logs -f`

To stop: `docker compose down`

---

## Local Development

### 1. Start Postgres

```bash
docker compose up -d postgres
```

### 2. Configure dw-api

```bash
cd dw-api
cp .env.example .env
# .env is pre-filled for the compose postgres instance — no edits needed locally
npm install
npx prisma migrate dev
npx prisma db seed
npm run start:dev          # API on http://localhost:3001
```

### 3. Configure dw-web

```bash
cd ../dw-web
# .env.local already exists with local defaults; verify API_BASE_URL and JWT_SECRET match
npm install
npm run dev                # Web on http://localhost:3000
```

Open http://localhost:3000 in the browser.

---

## Environment Variable Reference

### dw-api

| Variable | Example | Purpose |
|----------|---------|---------|
| `DB_HOST` | `localhost` | Postgres host (used when `DATABASE_URL` is not set) |
| `DB_PORT` | `5432` | Postgres port |
| `DB_USER` | `dw` | Postgres user |
| `DB_PASSWORD` | `dw_password` | Postgres password |
| `DB_NAME` | `dw` | Postgres database name |
| `DATABASE_URL` | `postgresql://dw:pw@host/db` | Full connection string override — wins over all `DB_*` vars |
| `JWT_SECRET` | `change-me-in-prod` | HMAC-SHA256 signing secret — **must match dw-web `JWT_SECRET`** |
| `JWT_EXPIRES_IN` | `7d` | JWT lifetime (passed to `@nestjs/jwt`) |
| `PORT` | `3001` | Port the NestJS API listens on |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed CORS origin (the dw-web origin) |

### dw-web

| Variable | Example | Purpose |
|----------|---------|---------|
| `API_BASE_URL` | `http://localhost:3001` | Server-side URL of dw-api — **never exposed to the browser** |
| `JWT_SECRET` | `change-me-in-prod` | Must match dw-api `JWT_SECRET` — used by BFF route handlers and `proxy.ts` to verify `dw_session` cookie signatures |
| `COOKIE_SECURE` | `false` | Set `false` when running over plain HTTP (localhost). Omit or set `true` behind HTTPS. When unset, defaults to `true` in `NODE_ENV=production` |

> `JWT_SECRET` must be **identical** in both services. The BFF verifies the JWT that dw-api issued; a mismatch causes every session verification to fail silently.

---

## API Endpoint Reference

All dw-api endpoints require a valid `Authorization: Bearer <token>` header except those marked **Public**.

### Auth

| Method | Path | Auth | Role | Description |
|--------|------|------|------|-------------|
| POST | `/auth/register` | Public | — | Register a USER account; returns `{ accessToken }` |
| POST | `/auth/register/admin` | Public | — | Register an ADMIN account; returns `{ accessToken }` |
| POST | `/auth/login` | Public | — | Validate credentials; returns `{ accessToken }` or 401 |

### Concerts

| Method | Path | Auth | Role | Description |
|--------|------|------|------|-------------|
| POST | `/concerts` | JWT | ADMIN | Create a concert (201); `availableSeats` initialised to `totalSeats` |
| GET | `/concerts` | JWT | ANY | List all concerts (including sold-out) with `availableSeats` counter |
| GET | `/concerts/:id` | JWT | ANY | Single concert; 404 if not found |
| DELETE | `/concerts/:id` | JWT | ADMIN | Delete concert (204); cascade-deletes Reservations; 404 if not found |

### Reservations

| Method | Path | Auth | Role | Description |
|--------|------|------|------|-------------|
| POST | `/reservations` | JWT | ANY | Reserve one seat; body: `{ concertId: uuid }`; 201 on success; 409 if sold out or already reserved |
| GET | `/reservations/me` | JWT | ANY | Authenticated user's full reservation history with concert snapshot |
| PATCH | `/reservations/:id/cancel` | JWT | ANY | Cancel own reservation; 403 if not owner; 409 if already cancelled |

### Admin

| Method | Path | Auth | Role | Description |
|--------|------|------|------|-------------|
| GET | `/admin/reservations` | JWT | ADMIN | Full audit event log (RESERVE + CANCEL) across all users/concerts, newest-first |
| GET | `/admin/stats` | JWT | ADMIN | Aggregate dashboard stats: `{ totalSeats, reserveCount, cancelCount }` |

**Notes:**
- All IDs are UUIDs (not integers). `concertId` in `POST /reservations` must be a valid UUID v4/v7.
- `availableSeats` is a stored atomic counter managed inside a `$transaction` — it is not derived from a `_count` query.
- The `@@unique([userId, concertId])` DB constraint is the final safety net against concurrent double-bookings; the service catches `P2002` and re-throws 409.

---

## Running Tests

### Unit tests (dw-api)

```bash
cd dw-api
npm test              # Jest — auth, concerts, reservations service specs
npm run test:cov      # Coverage report
```

All three service spec files (`auth.service.spec.ts`, `concerts.service.spec.ts`, `reservations.service.spec.ts`) use `jest.fn()` mocks — no database required.

### End-to-end tests (dw-automate)

Requires the full stack running locally (see Local Development above).

```bash
cd dw-automate
npm install
npx playwright install --with-deps
npx playwright test             # headless
npx playwright test --ui        # interactive UI mode
```

The e2e suite covers: landing page portal routing, login/register flows (User and Admin portals), HttpOnly cookie assertions (`dw_session` absent from `document.cookie` and `localStorage`), wrong-portal rejection, protected-route redirects, and logout.

---

## Project Structure

```
dw/
  docker-compose.yaml       — orchestrates postgres + dw-api + dw-web
  dw-api/                   — NestJS API (port 3001)
    prisma/
      schema.prisma         — data model (Role table RBAC, UUIDv7 PKs, atomic availableSeats)
      seed.ts               — idempotent RBAC + default dev accounts seed
    src/
      auth/                 — register, login, JWT strategy, guards
      concerts/             — CRUD + availableSeats counter
      reservations/         — reserve, cancel, my-history (atomic $transaction)
      admin/                — audit log, stats
      config/database.ts    — DB_* vars → connection string
  dw-web/                   — Next.js 16 frontend + BFF (port 3000)
    src/proxy.ts            — route guard (jose JWT verify, role redirects)
    src/app/api/            — BFF route handlers (auth, concerts, reservations, admin)
    src/context/            — AuthContext (hydrates from /api/auth/me, no localStorage)
    src/components/         — auth forms, nav, UI primitives
  dw-automate/              — Playwright e2e suite
```
