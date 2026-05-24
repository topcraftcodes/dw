# dw — Concert Ticket Booking System

Full-stack seat-reservation app. **Users** reserve one seat per concert and can cancel; **admins** manage the catalogue and see an audit trail. The JWT **never reaches the browser** — auth uses the **BFF** (Backend-for-Frontend) pattern with an HttpOnly cookie.

---

## 1. Run the whole stack (Docker)

### Prerequisites

```
┌──────────────────────┬─────────────────────────────────────────────────────────────┐
│ Requirement          │ Why / version                                               │
├──────────────────────┼─────────────────────────────────────────────────────────────┤
│ Docker ≥ 24          │ runs the stack — the ONLY thing needed to start the app     │
│ Docker Compose v2    │ the `docker compose` (v2) command                          │
│ Node ≥ 20  (images   │ ONLY for local dev or running the test suites; not needed   │
│   use Node 24)       │   just to run the stack via Docker                          │
│ ~2 GB free disk      │ built images + Postgres data volume                         │
│ Free ports 3000 /    │ dw-web / dw-api / postgres must be available                │
│   3001 / 5432        │                                                             │
└──────────────────────┴─────────────────────────────────────────────────────────────┘
```

### Start

```bash
docker compose up -d --build       # -d = detached (runs in the background)

# …or omit -d to run in the foreground and watch the logs live:
docker compose up --build
```

```
┌──────────┬───────────────────────┬──────────────────────────────────────────┐
│ Service  │ URL                   │ Notes                                      │
├──────────┼───────────────────────┼──────────────────────────────────────────┤
│ dw-web   │ http://localhost:3000 │ ← open this in your browser                │
│ dw-api   │ http://localhost:3001 │ REST API (reached only via the dw-web BFF) │
│ postgres │ localhost:5432        │ db=dw  user=dw  password=dw_password       │
└──────────┴───────────────────────┴──────────────────────────────────────────┘
```

On boot, `dw-api` auto-runs `prisma migrate deploy` + `prisma db seed` (both idempotent — safe on every start). Seeded accounts:

```
┌───────┬────────────────┬────────────┐
│ Role  │ Email          │ Password   │
├───────┼────────────────┼────────────┤
│ ADMIN │ admin@dw.local │ Admin#2025 │
│ USER  │ demo@dw.local  │ Demo#2025  │
└───────┴────────────────┴────────────┘
```

Open **http://localhost:3000** → "Select Access Level" → pick User or Admin → log in.

**Stop / reset:**
```bash
docker compose down       # stop containers, KEEP the database
docker compose down -v    # stop + DELETE the database volume (fresh, re-seeded DB on next up)
```

---

## 2. Repository structure

```
┌──────────────────────┬──────────────────────────────────────────────────────────┐
│ Path                 │ What it is                                                 │
├──────────────────────┼──────────────────────────────────────────────────────────┤
│ dw-api/              │ NestJS 11 + Prisma 7 REST API (JWT/Bearer) → Postgres      │
│ dw-web/              │ Next.js 16 frontend + BFF layer (HttpOnly-cookie auth)     │
│ dw-automate/         │ Playwright end-to-end tests                                │
│ dw-design/           │ Figma PNG design references                                │
│ docker-compose.yaml  │ postgres + dw-api + dw-web (one command to run it all)     │
└──────────────────────┴──────────────────────────────────────────────────────────┘
```

Each service has its **own README** with deep detail (each ~5-min read):
[`dw-api/README.md`](dw-api/README.md) · [`dw-web/README.md`](dw-web/README.md) · [`dw-automate/README.md`](dw-automate/README.md)

---

## 3. Run the tests

```
┌────────────────────┬───────────────────────────────────────────────────────────┬──────────┐
│ Suite              │ Command                                                     │ Count    │
├────────────────────┼───────────────────────────────────────────────────────────┼──────────┤
│ API unit (Jest)    │ cd dw-api && npm ci && npm test                             │ 66 pass  │
│ E2E (Playwright)   │ cd dw-automate && npm ci && npx playwright install chromium │ 47 pass  │
│                    │ && npm test          (stack must be up: docker compose up)  │          │
└────────────────────┴───────────────────────────────────────────────────────────┴──────────┘
```

- **API unit tests** mock Prisma — no DB or running stack needed.
- **E2E** run from the host against the **running compose stack** (`docker compose up -d` first). A Playwright `globalSetup` waits-for + warms the stack, so the run is deterministic even right after a cold start.

---

## 4. Architecture — BFF (token never in the browser)

```
  Browser ──same-origin fetch──►  Next.js  dw-web  (:3000)
                                   │  proxy.ts  : verify dw_session cookie → role guard
                                   │            (wrong role → 404, no session → landing "/")
                                   │  /api/*    : route handlers attach the Bearer token
                                   ▼              SERVER-SIDE  (browser never sees the JWT)
                                 NestJS  dw-api  (:3001) ──►  Postgres (:5432)
```

- **Login:** browser → `/api/auth/login` → dw-api issues a JWT → dw-web stores it in an **HttpOnly + SameSite=Lax** cookie. The browser only receives `{ user: { email, role } }`.
- **Reserve / cancel:** one **atomic Prisma `$transaction`** — seat counter (`+/-` atomic, never read-then-set) **+** the reservation row **+** an append-only audit event — all commit or all roll back.
- **Strict role separation:** USER/ADMIN log in at their own portal; wrong-portal credentials are rejected with a generic "Invalid credentials".

---

## 5. API endpoints

All live on `dw-api` (:3001); the browser reaches them only through the `dw-web` BFF proxy.

```
┌────────┬──────────────────────────┬───────┬────────────────────────────────────┐
│ Method │ Path                     │ Auth  │ Notes                              │
├────────┼──────────────────────────┼───────┼────────────────────────────────────┤
│ POST   │ /auth/register           │  —    │ create USER account                │
│ POST   │ /auth/register/admin     │  —    │ create ADMIN account               │
│ POST   │ /auth/login              │  —    │ → { accessToken }                  │
│ GET    │ /concerts                │ JWT   │ list all (stored availableSeats)   │
│ GET    │ /concerts/:id            │ JWT   │ single concert                     │
│ POST   │ /concerts                │ ADMIN │ create concert                     │
│ DELETE │ /concerts/:id            │ ADMIN │ delete (cascades reservations)     │
│ POST   │ /reservations            │ JWT   │ reserve 1 seat (atomic)            │
│ PATCH  │ /reservations/:id/cancel │ JWT   │ cancel own reservation (atomic)    │
│ GET    │ /reservations/me         │ JWT   │ my reservations                    │
│ GET    │ /admin/reservations      │ ADMIN │ audit log (reserve/cancel history) │
│ GET    │ /admin/stats             │ ADMIN │ total seats / active / cancels     │
└────────┴──────────────────────────┴───────┴────────────────────────────────────┘
```
IDs are UUIDs. `availableSeats` is a stored atomic counter (not derived from a count).

---

## 6. Environment

Set in `docker-compose.yaml` for the containers. For local dev, copy each service's `.env.example`.

```
┌──────────────────┬─────────┬──────────────────────┬───────────────────────────────────┐
│ Variable         │ Service │ Example              │ Purpose                           │
├──────────────────┼─────────┼──────────────────────┼───────────────────────────────────┤
│ DB_HOST/PORT/... │ dw-api  │ postgres / 5432 / dw │ Postgres connection (discrete)    │
│ JWT_SECRET       │ both    │ change-me-in-prod    │ MUST match across dw-api & dw-web │
│ JWT_EXPIRES_IN   │ dw-api  │ 7d                   │ token lifetime                    │
│ API_BASE_URL     │ dw-web  │ http://dw-api:3001   │ BFF → dw-api (compose service DNS)│
│ COOKIE_SECURE    │ dw-web  │ false                │ false on http://localhost; set    │
│                  │         │                      │ true only behind HTTPS            │
└──────────────────┴─────────┴──────────────────────┴───────────────────────────────────┘
```

> For production behind HTTPS: set `COOKIE_SECURE=true` and replace `JWT_SECRET` (must be identical in both services).
