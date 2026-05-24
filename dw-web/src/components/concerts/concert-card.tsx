"use client";

import * as React from "react";
import { Users, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Concert } from "@/lib/api-schemas";

interface ConcertCardProps {
  concert: Concert;
  /** True when the authenticated user has an ACTIVE reservation for this concert. */
  userHasReservation: boolean;
  /** The reservation id (needed to cancel). Null if no active reservation. */
  reservationId: string | null;
  onReserve: (concertId: string) => void;
  onCancel: (reservationId: string) => void;
  isPending: boolean;
}

/**
 * ConcertCard — displays concert details with a role-aware action button.
 *
 * Three states (per spec):
 *   1. User has ACTIVE reservation → Cancel button (cancel — red #F96464)
 *   2. availableSeats === 0 AND no reservation → Sold Out (outline, disabled)
 *   3. Otherwise → Reserve button (reserve — green #00A58B)
 */
export function ConcertCard({
  concert,
  userHasReservation,
  reservationId,
  onReserve,
  onCancel,
  isPending,
}: ConcertCardProps) {
  const isSoldOut = concert.availableSeats === 0 && !userHasReservation;

  return (
    <div className="concert-card rounded-xl border border-border bg-card p-6 flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-semibold text-secondary mb-2">{concert.name}</h2>
        <hr className="border-border" />
      </div>

      <p className="text-sm text-foreground leading-relaxed">{concert.description}</p>

      <div className="flex items-center justify-between mt-auto">
        {/* Seat count */}
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Users className="size-4 shrink-0" aria-hidden="true" />
          <span>{concert.availableSeats.toLocaleString()}</span>
        </div>

        {/* Action button */}
        {userHasReservation && reservationId ? (
          <Button
            variant="cancel"
            onClick={() => onCancel(reservationId)}
            disabled={isPending}
          >
            {isPending ? <Loader2 className="size-4 animate-spin" /> : "Cancel"}
          </Button>
        ) : isSoldOut ? (
          <Button variant="outline" disabled>
            Sold Out
          </Button>
        ) : (
          <Button
            variant="reserve"
            onClick={() => onReserve(concert.id)}
            disabled={isPending}
          >
            {isPending ? <Loader2 className="size-4 animate-spin" /> : "Reserve"}
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * ConcertCardSkeleton — loading placeholder matching the card layout.
 */
export function ConcertCardSkeleton() {
  return (
    <div className="concert-card rounded-xl border border-border bg-card p-6 flex flex-col gap-4">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-px w-full" />
      <Skeleton className="h-16 w-full" />
      <div className="flex justify-between">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-8 w-24" />
      </div>
    </div>
  );
}
