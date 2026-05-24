/**
 * api-schemas.ts
 *
 * Zod schemas + inferred types for every dw-api response shape used by the
 * concert / reservation / admin feature. Parsing all wire data through these
 * schemas means no `unknown` or `any` leaks into application code.
 *
 * Shapes mirror the dw-api Prisma models and service return types exactly.
 */

import { z } from "zod";

// ---------------------------------------------------------------------------
// Concert
// ---------------------------------------------------------------------------

export const concertSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  totalSeats: z.number(),
  availableSeats: z.number(),
  createdAt: z.string(),
});

export type Concert = z.infer<typeof concertSchema>;

export const concertArraySchema = z.array(concertSchema);

// ---------------------------------------------------------------------------
// My Reservation (user view — includes concert snapshot)
// ---------------------------------------------------------------------------

export const myReservationSchema = z.object({
  id: z.string(),
  status: z.enum(["ACTIVE", "CANCELLED"]),
  createdAt: z.string(),
  concert: z.object({
    id: z.string(),
    name: z.string(),
    totalSeats: z.number(),
  }),
});

export type MyReservation = z.infer<typeof myReservationSchema>;

export const myReservationArraySchema = z.array(myReservationSchema);

// ---------------------------------------------------------------------------
// Reservation (returned by POST /reservations and PATCH /reservations/:id/cancel)
// ---------------------------------------------------------------------------

export const reservationSchema = z.object({
  id: z.string(),
  userId: z.string(),
  concertId: z.string(),
  status: z.enum(["ACTIVE", "CANCELLED"]),
  createdAt: z.string(),
});

export type Reservation = z.infer<typeof reservationSchema>;

// ---------------------------------------------------------------------------
// Admin — Reservation Event (history table)
// ---------------------------------------------------------------------------

export const reservationEventViewSchema = z.object({
  id: z.string(),
  action: z.enum(["RESERVE", "CANCEL"]),
  createdAt: z.string(),
  userEmail: z.string(),
  concertName: z.string(),
});

export type ReservationEventView = z.infer<typeof reservationEventViewSchema>;

export const reservationEventViewArraySchema = z.array(reservationEventViewSchema);

// ---------------------------------------------------------------------------
// Admin — Stats (dashboard cards)
// The API returns { totalSeats, reserveCount, cancelCount }
// ---------------------------------------------------------------------------

export const adminStatsSchema = z.object({
  totalSeats: z.number(),
  reserveCount: z.number(),
  cancelCount: z.number(),
});

export type AdminStats = z.infer<typeof adminStatsSchema>;

// ---------------------------------------------------------------------------
// Create Concert request body
// ---------------------------------------------------------------------------

export const createConcertSchema = z.object({
  name: z.string().min(1, "Concert name is required"),
  description: z.string().min(1, "Description is required"),
  totalSeats: z
    .number({ error: "Must be a number" })
    .int("Must be a whole number")
    .min(1, "Must have at least 1 seat"),
});

export type CreateConcertInput = z.infer<typeof createConcertSchema>;
