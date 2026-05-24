# dw-web — Frontend + BFF (Next.js 16)

The user-facing app **and** the security boundary. It is a **Backend-for-Frontend (BFF)**: the browser talks only to `dw-web` (same-origin); `dw-web` holds the JWT in an HttpOnly cookie and calls `dw-api` server-side. **The token never reaches browser JavaScript.**

Stack: **Next.js 16 (App Router)**, **Tailwind v4** + **shadcn/radix**, **TanStack Query**, **react-hook-form + zod**, **sonner** toasts, **jose** (JWT verify). TypeScript strict — no `unknown`/`any` for data (wire/JWT parsed with zod).

> ⚠️ This Next.js is customized — read `node_modules/next/dist/docs/` before using a Next API (see `AGENTS.md`). Notably, middleware is **`src/proxy.ts`** (Next 16 renamed `middleware`→`proxy`; with a `src/` dir it must live at `src/proxy.ts`).

---

## Run

**Via Docker (from repo root):** `docker compose up -d --build` → http://localhost:3000.

**Local dev:**
```bash
cp .env.example .env.local        # API_BASE_URL, JWT_SECRET (must match dw-api), COOKIE_SECURE
npm ci
npm run dev                       # http://localhost:3000  (needs dw-api on :3001)
```
Checks: `npm run lint`, `npx tsc --noEmit`, `npm run build`. (Unit tests live in `dw-automate` as e2e.)

---

## How auth works (BFF)

```
Browser ──fetch('/api/auth/login')──► dw-web route handler ──► dw-api /auth/login ──► { accessToken }
                                            │ verify with jose, set HttpOnly+SameSite=Lax cookie "dw_session"
                                            ◄── returns ONLY { user: { email, role } }   (no token)
```

- **BFF route handlers** — `src/app/api/**`: `auth/{login,logout,me,register,register/admin}` and data proxies `concerts`, `concerts/reserve`, `reservations/me`, `reservations/[id]/cancel`, `admin/{concerts,concerts/[id],stats,reservations}`. Each reads the cookie (`cookies()`), attaches the Bearer token via `serverApiFetch`, and forwards to dw-api.
- **`src/proxy.ts`** (middleware) — runs before every page; verifies the `dw_session` cookie (`jose`) and routes:
  - no session on a protected route → redirect to landing **`/`**
  - wrong role (USER on `/admin/*`, ADMIN on user pages) → **404** "could not be found" (existence hidden)
  - authenticated on `/`, `/login`, `/admin/login` → role home
- **`src/context/auth-context.tsx`** — client user comes from `GET /api/auth/me` (never from a decoded token in JS). `logout()` clears the cookie + returns to `/`.
- **Strict portal separation** — `/login` accepts only USER, `/admin/login` only ADMIN; mismatch → generic "Invalid credentials".

---

## Routes & pages

```
┌──────────────────────────┬────────────────────────────────────────────────────┐
│ Route                    │ Page                                               │
├──────────────────────────┼────────────────────────────────────────────────────┤
│ /                        │ landing — "Select Access Level" (User / Admin)     │
│ /login · /admin/login    │ login portals (split-screen AuthLayout)            │
│ /register · /admin/register │ sign-up                                         │
│ (app)/concerts           │ USER — concert cards: Reserve / Cancel / Sold Out  │
│ (app)/my-reservations    │ USER — reservation history + status badge          │
│ (app)/admin/concerts     │ ADMIN — stat cards + Overview/Create tabs + delete │
│ (app)/admin/history      │ ADMIN — reservation audit log table                │
└──────────────────────────┴────────────────────────────────────────────────────┘
```
Authenticated pages live in the `(app)` route group under a left-sidebar `AppShell` (the top navbar is suppressed there). The AppShell also guards the browser back-forward cache: a bfcache restore re-checks `/api/auth/me` and, if logged out, sends you to `/`.

---

## Data fetching (real-time)

TanStack Query. Concert / reservation / stats queries use **`staleTime: 0` + `refetchOnWindowFocus`**, and every mutation (reserve, cancel, create, delete) **invalidates** the relevant keys — so seat counts and lists update live. The landing page may be client-cached. Failed responses throw a typed `HttpError(status)`; the query client skips retries on 4xx.

---

## Theming (tokens, never hex in components)

Brand colors are CSS tokens in `src/app/globals.css`, mapped via `@theme inline`:

```
┌──────────────┬──────────┬─────────────────────────────────────────────────┐
│ Token         │ Value    │ Used for                                        │
├──────────────┼──────────┼─────────────────────────────────────────────────┤
│ --brand-secondary │ #0070a4 │ login side-panel + "Enter Workspace" button │
│ --brand-tertiary  │ #1692ec │ primary actions (Reserve/Login/Save), headings, tabs │
│ --reserve         │ #00a58b │ admin "Reserve" stat card                   │
│ --cancel          │ #f96464 │ Cancel button + admin "Cancel" stat         │
└──────────────┴──────────┴─────────────────────────────────────────────────┘
```
Components reference tokens (`bg-tertiary`, `text-reserve`, …) — never raw hex or Tailwind palette classes. Button variants live in `src/components/ui/button.tsx`.

---

## Structure

```
src/
  proxy.ts                middleware: cookie verify, role guard, redirects
  app/
    api/auth/**           BFF auth route handlers (set/clear/read cookie)
    api/{concerts,reservations,admin}/**  data proxies (attach Bearer)
    (app)/**              authenticated pages (sidebar AppShell)
    login,admin,register  auth pages (AuthLayout)
    globals.css           theme tokens
  components/  ui (shadcn) · auth · layout (AppShell/sidebar) · concerts · admin · reservations
  context/auth-context.tsx     user state from /api/auth/me
  lib/  server-api.ts (serverApiFetch) · session.server.ts (jose verify) ·
        auth-schemas.ts · api-schemas.ts (zod) · http-error.ts · query-client.ts
```

---

## Environment (`.env.local`)

```
┌───────────────┬──────────────────────┬───────────────────────────────────────────┐
│ API_BASE_URL  │ http://localhost:3001 │ server-side base for dw-api (in Docker:    │
│               │                      │   http://dw-api:3001 — service DNS)         │
│ JWT_SECRET    │ change-me-in-prod    │ verify cookie JWT — MUST match dw-api       │
│ COOKIE_SECURE │ false                │ false on http://localhost; true behind HTTPS│
└───────────────┴──────────────────────┴───────────────────────────────────────────┘
```
`API_BASE_URL`/`JWT_SECRET` are **server-only** (never `NEXT_PUBLIC_`), so they never ship to the browser.
