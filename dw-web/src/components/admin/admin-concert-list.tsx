"use client";

import * as React from "react";
import { AdminConcertCard } from "@/components/admin/admin-concert-card";
import type { Concert } from "@/lib/api-schemas";

interface AdminConcertListProps {
  concerts: Concert[];
  onDelete: (concert: Concert) => void;
}

/**
 * AdminConcertList — single-column stack of AdminConcertCard components.
 */
export function AdminConcertList({ concerts, onDelete }: AdminConcertListProps) {
  return (
    <div className="flex flex-col gap-4">
      {concerts.map((concert) => (
        <AdminConcertCard key={concert.id} concert={concert} onDelete={onDelete} />
      ))}
    </div>
  );
}
