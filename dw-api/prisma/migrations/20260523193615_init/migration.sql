-- =============================================================================
-- Migration: init
--
-- Single comprehensive migration covering the complete schema:
--   - RBAC: Role table, Permission table, RolePermission join
--   - User with roleId FK (UUID, replaces the old Role enum)
--   - Concert with atomic seat counter and CHECK constraints
--   - Reservation with 1-per-user-per-concert @@unique guard
--   - ReservationStatus enum
--   - Covering indexes tuned to story query patterns (see inline comments)
--
-- UUID primary keys:
--   All PKs are UUID NOT NULL. Prisma 7's @default(uuid(7)) generates UUIDv7
--   at the application layer before sending the INSERT, so no DEFAULT expression
--   is needed in the column DDL here — Prisma always provides the value.
--   UUIDv7 is time-ordered (48-bit millisecond timestamp in MSBs), which
--   preserves B-tree index locality on inserts and avoids the page-split
--   fragmentation that random UUIDv4 causes at scale.
-- =============================================================================

-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('ACTIVE', 'CANCELLED');

-- =============================================================================
-- RBAC tables
-- =============================================================================

-- CreateTable
CREATE TABLE "Role" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Permission" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RolePermission" (
    "roleId" UUID NOT NULL,
    "permissionId" UUID NOT NULL
);

-- =============================================================================
-- User table
-- =============================================================================

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "roleId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- =============================================================================
-- Concert table — atomic seat counter with CHECK constraints
--
-- DESIGN NOTE — Atomic Seat Counter:
--   availableSeats is a mutable integer counter kept consistent by the service
--   layer via Prisma $transaction. The two CHECK constraints below are the DB's
--   own safety net that fires even if application logic has a race or a bug.
--
--   CHECK (availableSeats >= 0)
--     Refuses any UPDATE that would drive availableSeats negative. This means
--     the DB prevents overselling even if two concurrent transactions both
--     read availableSeats=1, both pass the app-level check, and both attempt
--     a decrement — one wins, the other gets a constraint violation which
--     Prisma surfaces as an error the service maps to 409.
--
--   CHECK (availableSeats <= totalSeats)
--     Prevents over-cancellation (incrementing past capacity), e.g. if a bug
--     increments availableSeats for an already-cancelled reservation.
--
-- Prisma does not auto-generate CHECK constraints; they are added here manually.
-- =============================================================================

-- CreateTable
CREATE TABLE "Concert" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "totalSeats" INTEGER NOT NULL,
    "availableSeats" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Concert_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Concert_availableSeats_non_negative" CHECK ("availableSeats" >= 0),
    CONSTRAINT "Concert_availableSeats_within_capacity" CHECK ("availableSeats" <= "totalSeats")
);

-- =============================================================================
-- Reservation table
--
-- DESIGN NOTE — @@unique([userId, concertId]):
--   Enforces 1-reservation-per-user-per-concert at DB level. The service checks
--   first and returns a clean 409. If two concurrent requests race past that
--   check, the unique index causes a P2002 which the service also maps to 409.
-- =============================================================================

-- CreateTable
CREATE TABLE "Reservation" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "concertId" UUID NOT NULL,
    "status" "ReservationStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Reservation_pkey" PRIMARY KEY ("id")
);

-- =============================================================================
-- Unique indexes (business-key lookups + double-book guards)
-- =============================================================================

-- Lookup Role by JWT-payload name ("USER" / "ADMIN") at auth time
-- CreateIndex
CREATE UNIQUE INDEX "Role_name_key" ON "Role"("name");

-- Lookup Permission by code string during RBAC bootstrapping
-- CreateIndex
CREATE UNIQUE INDEX "Permission_code_key" ON "Permission"("code");

-- Prevent duplicate role-permission mappings
-- CreateIndex
CREATE UNIQUE INDEX "RolePermission_roleId_permissionId_key" ON "RolePermission"("roleId", "permissionId");

-- Lookup User by email at login (POST /auth/login)
-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- DB-level 1-reservation-per-user-per-concert guard (double-book backstop)
-- CreateIndex
CREATE UNIQUE INDEX "Reservation_userId_concertId_key" ON "Reservation"("userId", "concertId");

-- =============================================================================
-- Covering indexes — tuned to story query patterns
--
-- These are non-unique indexes with INCLUDE clauses. Prisma's @@index cannot
-- express INCLUDE, so they must be hand-authored here.
--
-- INCLUDE columns are stored in the leaf pages of the B-tree but not in the
-- internal pages. Queries that filter on the index key AND select only INCLUDE
-- columns can be satisfied entirely from the index (index-only scan), avoiding
-- a heap fetch per row. At low row counts the difference is small; at scale
-- (100K+ reservations) this is the difference between sequential heap access
-- and pure B-tree traversal.
-- =============================================================================

-- Story query: GET /reservations/me (Story 04)
--   SELECT r.id, r.status, r.concertId, r.createdAt FROM "Reservation" r
--   WHERE r."userId" = $userId
--   (+ JOIN to Concert for concert name)
--   Index key: userId — filters by the authenticated user
--   INCLUDE: status, concertId, createdAt — all columns returned in the
--   response shape; avoids heap fetch for the status/createdAt projection.
--   Note: the @@unique(userId, concertId) already covers the WHERE userId=?
--   lookup, but INCLUDE adds status and createdAt so the scan is index-only.
CREATE INDEX "Reservation_userId_idx"
    ON "Reservation"("userId")
    INCLUDE ("status", "concertId", "createdAt");

-- Story query: GET /admin/reservations + Concert CASCADE delete (Stories 03, 04)
--   SELECT * FROM "Reservation" WHERE "concertId" = $id  (admin audit filter)
--   Also triggered by: ON DELETE CASCADE from Concert — Postgres must find all
--   reservation rows for a given concertId to delete them.
--   Plain B-tree on concertId — no INCLUDE needed because admin audit fetches
--   full rows via JOIN (status, userId, createdAt all needed).
CREATE INDEX "Reservation_concertId_idx" ON "Reservation"("concertId");

-- Story query: Permission resolution at auth/guard time (Story 02, every guarded route)
--   SELECT "permissionId" FROM "RolePermission" WHERE "roleId" = $roleId
--   Index key: roleId — filters to a single role's permissions
--   INCLUDE: permissionId — the only column returned; makes this index-only,
--   meaning permission resolution never touches the RolePermission heap pages.
--   At request rate this query runs on every authenticated call, so index-only
--   saves a heap fetch for every guarded endpoint.
CREATE INDEX "RolePermission_roleId_idx"
    ON "RolePermission"("roleId")
    INCLUDE ("permissionId");

-- Story query: GET /concerts (Story 03) — list ordered by newest first
--   SELECT * FROM "Concert" ORDER BY "createdAt" DESC
--   A DESC index avoids a sort step for the default listing order.
--   At take-home scale this is cosmetic, but it is the correct index for the
--   query pattern and costs nothing to add now.
CREATE INDEX "Concert_createdAt_idx" ON "Concert"("createdAt" DESC);

-- =============================================================================
-- Foreign key constraints
-- =============================================================================

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_roleId_fkey"
    FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_permissionId_fkey"
    FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_roleId_fkey"
    FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_concertId_fkey"
    FOREIGN KEY ("concertId") REFERENCES "Concert"("id") ON DELETE CASCADE ON UPDATE CASCADE;
