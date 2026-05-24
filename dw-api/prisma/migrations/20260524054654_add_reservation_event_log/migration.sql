-- CreateEnum
CREATE TYPE "ReservationAction" AS ENUM ('RESERVE', 'CANCEL');

-- DropIndex
DROP INDEX "Concert_createdAt_idx";

-- DropIndex
DROP INDEX "Reservation_concertId_idx";

-- DropIndex
DROP INDEX "Reservation_userId_idx";

-- DropIndex
DROP INDEX "RolePermission_roleId_idx";

-- CreateTable
CREATE TABLE "ReservationEvent" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "userEmail" TEXT NOT NULL,
    "concertId" UUID,
    "concertName" TEXT NOT NULL,
    "action" "ReservationAction" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReservationEvent_pkey" PRIMARY KEY ("id")
);
