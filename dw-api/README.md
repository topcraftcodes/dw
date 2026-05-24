# dw-api — Concert API (NestJS + Prisma + Postgres)

REST API for concerts, reservations, and the admin audit trail. Issues JWTs (Bearer) — it is called **server-to-server by the dw-web BFF**, never directly by the browser.

Stack: **NestJS 11**, **Prisma 7** (driver-adapter `pg`), **PostgreSQL**, JWT (`@nestjs/jwt` + Passport), `bcrypt`, `class-validator`. ESM (`.js` import suffixes).

---

## Run

**Via Docker (from repo root)** — recommended:
```bash
docker compose up -d --build      # api on :3001; entrypoint migrates + seeds automatically
```
The container `ENTRYPOINT` (`docker-entrypoint.sh`) runs `prisma migrate deploy` → `prisma db seed` (both idempotent) → `node dist/src/main.js`.

**Local dev:**
```bash
cp .env.example .env              # DB_* point at your Postgres; default localhost:5432
npm ci
npx prisma migrate dev            # apply migrations + generate client + seed
npm run start:dev                 # watch mode on :3001
```

**Tests:** `npm test` → **66 Jest unit tests** (PrismaService mocked — no DB needed). `npm run test:cov` for coverage.

---

## Data model (`prisma/schema.prisma`)

```
┌──────────────────┬──────────────────────────────────────────────────────────────┐
│ Model            │ Notes                                                        │
├──────────────────┼──────────────────────────────────────────────────────────────┤
│ Role / Permission│ RBAC as TABLES (not enums). Role.name = "USER" | "ADMIN".    │
│ User             │ email (unique), bcrypt password, roleId → Role               │
│ Concert          │ totalSeats (immutable) + availableSeats (STORED atomic       │
│                  │   counter). DB CHECK: availableSeats BETWEEN 0 AND totalSeats │
│ Reservation      │ status ACTIVE|CANCELLED; @@unique([userId,concertId])         │
│                  │   (1-per-user-per-concert); @@index([userId,createdAt])       │
│                  │   concert onDelete: Cascade                                   │
│ ReservationEvent │ append-only audit log: action RESERVE|CANCEL, denormalized    │
│                  │   userEmail + concertName (survives concert deletion);        │
│                  │   @@index([createdAt])                                        │
└──────────────────┴──────────────────────────────────────────────────────────────┘
```
All PKs are **UUIDv7** (`@db.Uuid`) — time-ordered for index locality on insert.
`availableSeats` is **stored**, never derived from a count (no N+1 aggregation).

---

## The reservation transaction (the core logic)

`POST /reservations` and `PATCH /reservations/:id/cancel` each run **one interactive `prisma.$transaction`** wrapping **all three writes** — atomic, all-or-nothing:

**Reserve:**
1. `findUnique(userId,concertId)` → if an **ACTIVE** row exists → `409` (before touching the counter, no seat leak).
2. **Atomic conditional decrement:** `updateMany WHERE id=? AND availableSeats > 0 → decrement 1`. `count===0` ⇒ sold-out (`409`) or not-found (`404`). *(updateMany — not update — because Prisma `update` can't take the non-unique `availableSeats>0` guard.)*
3. Make it ACTIVE: existing (cancelled) row → `update`; none → `create` (catch `P2002` → `409` race-safety net, which rolls back the decrement).
4. Write a `RESERVE` audit event (denormalized email + concert name).

**Cancel:** find (404) → owner check (403) → already-cancelled (409) → atomic `increment` of `availableSeats` → set `CANCELLED` → write `CANCEL` audit event.

If anything throws (incl. the audit write), the whole transaction rolls back — seat counter, reservation, and log never diverge. No oversell under concurrency (the conditional `UPDATE` + DB CHECK + `@@unique` are the guards).

---

## Auth & guards

- `JwtAuthGuard` + `RolesGuard` are **global** (`APP_GUARD`). Routes are protected by default.
  - `@Public()` opens a route (auth endpoints).
  - `@Roles('ADMIN')` restricts (class- or method-level; the guard reads both).
- JWT payload: `{ sub, email, role }` (role is the `Role.name` string).
- Login returns `401 "Invalid credentials"` for both unknown email and wrong password (no user enumeration). Duplicate email on register → `409` (Prisma `P2002`).
- Admin self-signup is intentionally open (`POST /auth/register/admin`).

---

## Validation & errors

Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`). DTOs use `class-validator`. Services map Prisma `P2002`→`ConflictException` (409) and `P2025`→`NotFoundException` (404) via an `isPrismaError` guard — never a raw 500 on bad input.

---

## Endpoints

See the [root README §5](../README.md#5-api-endpoints) for the full table. Admin extras: `GET /admin/reservations` (audit log, newest-first) and `GET /admin/stats` (`{ totalSeats, reserveCount = active reservations, cancelCount = cumulative cancels }`).

---

## Structure

```
src/
  auth/        register/login, JwtStrategy, Jwt+Roles guards, @Public/@Roles
  concerts/    CRUD; availableSeats set = totalSeats on create
  reservations/ atomic reserve/cancel/$transaction + GET /me
  admin/       audit history + stats (ADMIN only)
  prisma/      PrismaService (pg driver-adapter, pooled)
  config/      database.ts — discrete DB_* → connection
prisma/        schema.prisma, migrations/, seed.ts (idempotent ON CONFLICT)
docker-entrypoint.sh   migrate deploy + seed + start
```

---

## Environment

```
┌──────────────────────────────────┬───────────────────────────────────────────┐
│ DB_HOST DB_PORT DB_USER           │ Postgres connection (discrete fields; a     │
│ DB_PASSWORD DB_NAME               │   DATABASE_URL override is also supported)  │
│ JWT_SECRET                        │ HMAC secret — MUST match dw-web              │
│ JWT_EXPIRES_IN (e.g. 7d)          │ access-token lifetime                       │
│ PORT (3001) · CORS_ORIGIN         │ listen port · allowed browser origin        │
└──────────────────────────────────┴───────────────────────────────────────────┘
```
