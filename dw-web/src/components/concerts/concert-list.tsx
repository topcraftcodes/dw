"use client";

import * as React from "react";
import { ConcertCard } from "@/components/concerts/concert-card";
import type { Concert, MyReservation } from "@/lib/api-schemas";

interface ConcertListProps {
  concerts: Concert[];
  myReservations: MyReservation[];
  onReserve: (concertId: string) => void;
  onCancel: (reservationId: string) => void;
  pendingConcertId: string | null;
}

/**
 * ConcertList — single-column stack of ConcertCard components.
 *
 * Cross-references myReservations once to build a lookup map so we do not
 * make N additional API calls per card.
 */
export function ConcertList({
  concerts,
  myReservations,
  onReserve,
  onCancel,
  pendingConcertId,
}: ConcertListProps) {
  // Build a lookup map: concertId → reservationId (ACTIVE reservations only)
  const activeReservationMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const res of myReservations) {
      if (res.status === "ACTIVE") {
        map.set(res.concert.id, res.id);
      }
    }
    return map;
  }, [myReservations]);

  return (
    <div className="flex flex-col gap-4" aria-busy={false}>
      {concerts.map((concert) => {
        const reservationId = activeReservationMap.get(concert.id) ?? null;
        const userHasReservation = reservationId !== null;
        const isPending = pendingConcertId === concert.id;

        return (
          <ConcertCard
            key={concert.id}
            concert={concert}
            userHasReservation={userHasReservation}
            reservationId={reservationId}
            onReserve={onReserve}
            onCancel={onCancel}
            isPending={isPending}
          />
        );
      })}
    </div>
  );
}
