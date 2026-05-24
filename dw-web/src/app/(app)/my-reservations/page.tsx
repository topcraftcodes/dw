"use client";

/**
 * /my-reservations — USER reservation history page.
 *
 * Shows all of the authenticated user's reservations (ACTIVE + CANCELLED)
 * with concert name, date booked, and status badge.
 */

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Inbox } from "lucide-react";
import {
  ReservationTable,
  ReservationTableSkeleton,
} from "@/components/reservations/reservation-table";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { HttpError } from "@/lib/http-error";
import { myReservationArraySchema, type MyReservation } from "@/lib/api-schemas";

async function fetchMyReservations(): Promise<MyReservation[]> {
  const res = await fetch("/api/reservations/me", { credentials: "same-origin" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: "Failed to load reservations" })) as { message?: string };
    throw new HttpError(res.status, body.message ?? "Failed to load reservations");
  }
  const raw: unknown = await res.json();
  return myReservationArraySchema.parse(raw);
}

export default function MyReservationsPage() {
  const {
    data: reservations,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["reservations", "mine"],
    queryFn: fetchMyReservations,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-bold text-foreground">My Reservations</h1>
        <ReservationTableSkeleton />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-bold text-foreground">My Reservations</h1>
        <ErrorState
          message="Failed to load reservations."
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-foreground">My Reservations</h1>

      {!reservations || reservations.length === 0 ? (
        <EmptyState message="You have no reservations yet." icon={Inbox} />
      ) : (
        <ReservationTable reservations={reservations} />
      )}
    </div>
  );
}
