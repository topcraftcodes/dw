# dw-automate — End-to-End Tests (Playwright)

Browser-driven e2e tests for the dw stack. They exercise the **real BFF + API + Postgres** through `http://localhost:3000`, so they validate auth, the HttpOnly-cookie model, reservations, admin flows, and route guards exactly as a user would hit them.

---

## Run

The compose stack must be up first (the tests drive the live app):

```bash
docker compose up -d --build          # from repo root — starts web + api + db
cd dw-automate
npm ci
npx playwright install chromium       # one-time: install the browser
npm test                              # = playwright test  → 47 tests
```

Other scripts: `npm run test:headed` (watch it run), `npm run test:ui` (Playwright UI), `npm run report` (open last HTML report).

> The Playwright `webServer` config has `reuseExistingServer: true`, so it reuses the running compose stack instead of starting its own.

---

## How it stays deterministic

- **`tests/global-setup.ts`** runs once before the suite: it waits until web + api respond, then warms the key routes and the full BFF→api→Postgres login path. This removes the cold-start latency that otherwise made the first test flaky right after a container restart.
- **`workers: 1` (serial)** — tests share the seeded accounts + DB, so they run one at a time to avoid races.
- Tests **create their own uniquely-named concerts** and **delete them at the end** — they tolerate pre-existing data and never truncate the DB.

---

## Layout

```
┌──────────────────────────┬───────────────────────────────────────────────┐
│ File / dir               │ Purpose                                       │
├──────────────────────────┼───────────────────────────────────────────────┤
│ playwright.config.ts     │ baseURL :3000, serial, globalSetup, webServer │
│ tests/global-setup.ts    │ wait-for + warm the stack before the suite    │
│ tests/auth.spec.ts       │ auth, cookie security, portal separation,     │
│                          │   guards, logout, Switch→Back→landing         │
│ tests/concerts.spec.ts   │ reserve / cancel / sold-out / admin CRUD /    │
│                          │   history / stats / role 404s                 │
│ tests/helpers/           │ login helpers, seeds, cookie + concert utils  │
│ tests/pages/             │ Page Objects (Login, Sidebar, ConcertList,    │
│                          │   AdminConcerts, MyReservations, History…)    │
└──────────────────────────┴───────────────────────────────────────────────┘
```

---

## What's covered (47 tests)

```
┌──────────────┬──────────────────────────────────────────────────────────────┐
│ Group        │ Highlights                                                   │
├──────────────┼──────────────────────────────────────────────────────────────┤
│ Auth         │ login/logout, register, validation, password toggle          │
│ Cookie sec.  │ JWT is HttpOnly — NOT in localStorage, NOT in document.cookie │
│ Portal sep.  │ USER creds on admin login (and vice-versa) → "Invalid creds"  │
│ Concerts     │ reserve flips to Cancel + seats −1; cancel restores; sold-out │
│ My reserv.   │ status badge ACTIVE → CANCELLED                               │
│ Admin        │ create / delete (confirm dialog) / reserved-total / stats     │
│ History      │ Reserve + Cancel rows appear in the audit table               │
│ Guards       │ no session → landing "/"; wrong role → 404 not found          │
│ Switch/Back  │ Switch role → browser Back lands on landing "/"               │
└──────────────┴──────────────────────────────────────────────────────────────┘
```

Seeded test accounts (from `tests/helpers/auth.ts`): `demo@dw.local` / `Demo#2025` (USER), `admin@dw.local` / `Admin#2025` (ADMIN).
