"use client";

/**
 * /admin/history — ADMIN reservation audit log page.
 *
 * Displays all RESERVE and CANCEL events across all users and concerts,
 * ordered newest-first from the server.
 */

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Inbox } from "lucide-react";
import {
  ReservationHistoryTable,
  ReservationHistoryTableSkeleton,
} from "@/components/admin/reservation-history-table";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { HttpError } from "@/lib/http-error";
import { reservationEventViewArraySchema, type ReservationEventView } from "@/lib/api-schemas";

async function fetchAdminReservations(): Promise<ReservationEventView[]> {
  const res = await fetch("/api/admin/reservations", { credentials: "same-origin" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: "Failed to load history" })) as { message?: string };
    throw new HttpError(res.status, body.message ?? "Failed to load history");
  }
  const raw: unknown = await res.json();
  return reservationEventViewArraySchema.parse(raw);
}

export default function AdminHistoryPage() {
  const {
    data: events,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin", "reservations"],
    queryFn: fetchAdminReservations,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-bold text-foreground">History</h1>
        <ReservationHistoryTableSkeleton />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-bold text-foreground">History</h1>
        <ErrorState
          message="Failed to load reservation history."
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-foreground">History</h1>

      {!events || events.length === 0 ? (
        <EmptyState message="No user has reserved or cancelled yet." icon={Inbox} />
      ) : (
        <ReservationHistoryTable events={events} />
      )}
    </div>
  );
}
