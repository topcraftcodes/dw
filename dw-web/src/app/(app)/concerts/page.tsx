"use client";

/**
 * /concerts — USER home page.
 *
 * Displays all concerts with Reserve/Cancel/Sold Out buttons.
 * - Fetches concerts and the user's reservations in parallel.
 * - Cross-references them once to avoid N+1 API calls.
 * - Mutations invalidate both query keys so the UI stays consistent.
 */

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarOff } from "lucide-react";
import { ConcertList } from "@/components/concerts/concert-list";
import { ConcertCardSkeleton } from "@/components/concerts/concert-card";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { HttpError } from "@/lib/http-error";
import {
  concertArraySchema,
  myReservationArraySchema,
  type Concert,
  type MyReservation,
} from "@/lib/api-schemas";

// ---------------------------------------------------------------------------
// Fetch helpers
// ---------------------------------------------------------------------------

async function fetchConcerts(): Promise<Concert[]> {
  const res = await fetch("/api/concerts", { credentials: "same-origin" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: "Failed to load concerts" })) as { message?: string };
    throw new HttpError(res.status, body.message ?? "Failed to load concerts");
  }
  const raw: unknown = await res.json();
  return concertArraySchema.parse(raw);
}

async function fetchMyReservations(): Promise<MyReservation[]> {
  const res = await fetch("/api/reservations/me", { credentials: "same-origin" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: "Failed to load reservations" })) as { message?: string };
    throw new HttpError(res.status, body.message ?? "Failed to load reservations");
  }
  const raw: unknown = await res.json();
  return myReservationArraySchema.parse(raw);
}

async function postReserve(concertId: string): Promise<void> {
  const res = await fetch("/api/concerts/reserve", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ concertId }),
    credentials: "same-origin",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: "Failed to reserve" })) as { message?: string };
    throw new HttpError(res.status, body.message ?? "Failed to reserve");
  }
}

async function patchCancel(reservationId: string): Promise<void> {
  const res = await fetch(`/api/reservations/${reservationId}/cancel`, {
    method: "PATCH",
    credentials: "same-origin",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: "Failed to cancel" })) as { message?: string };
    throw new HttpError(res.status, body.message ?? "Failed to cancel");
  }
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

export default function ConcertsPage() {
  const queryClient = useQueryClient();

  // Track which concert is currently being acted on (for per-card loading state)
  const [pendingConcertId, setPendingConcertId] = React.useState<string | null>(null);

  const {
    data: concerts,
    isLoading: concertsLoading,
    isError: concertsError,
    refetch: refetchConcerts,
  } = useQuery({
    queryKey: ["concerts"],
    queryFn: fetchConcerts,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  const { data: myReservations = [] } = useQuery({
    queryKey: ["reservations", "mine"],
    queryFn: fetchMyReservations,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  const reserveMutation = useMutation({
    mutationFn: postReserve,
    onSuccess: async () => {
      toast.success("Reservation confirmed.");
      await queryClient.invalidateQueries({ queryKey: ["concerts"] });
      await queryClient.invalidateQueries({ queryKey: ["reservations", "mine"] });
      setPendingConcertId(null);
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to reserve. Please try again.");
      setPendingConcertId(null);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: patchCancel,
    onSuccess: async () => {
      toast.success("Reservation cancelled.");
      await queryClient.invalidateQueries({ queryKey: ["concerts"] });
      await queryClient.invalidateQueries({ queryKey: ["reservations", "mine"] });
      setPendingConcertId(null);
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to cancel. Please try again.");
      setPendingConcertId(null);
    },
  });

  function handleReserve(concertId: string) {
    setPendingConcertId(concertId);
    reserveMutation.mutate(concertId);
  }

  function handleCancel(reservationId: string) {
    // Find the concertId from reservations to set the pending indicator
    const res = myReservations.find((r) => r.id === reservationId);
    if (res) setPendingConcertId(res.concert.id);
    cancelMutation.mutate(reservationId);
  }

  // Loading state
  if (concertsLoading) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <ConcertCardSkeleton />
        <ConcertCardSkeleton />
        <ConcertCardSkeleton />
      </div>
    );
  }

  // Error state
  if (concertsError) {
    return (
      <ErrorState
        message="Failed to load concerts."
        onRetry={() => void refetchConcerts()}
      />
    );
  }

  // Empty state
  if (!concerts || concerts.length === 0) {
    return (
      <EmptyState
        message="No concerts available right now."
        icon={CalendarOff}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <ConcertList
        concerts={concerts}
        myReservations={myReservations}
        onReserve={handleReserve}
        onCancel={handleCancel}
        pendingConcertId={pendingConcertId}
      />
    </div>
  );
}
