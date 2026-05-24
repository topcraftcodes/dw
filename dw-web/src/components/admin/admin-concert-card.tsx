"use client";

import * as React from "react";
import { Users, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Concert } from "@/lib/api-schemas";

interface AdminConcertCardProps {
  concert: Concert;
  onDelete: (concert: Concert) => void;
}

/**
 * AdminConcertCard — same visual structure as user ConcertCard but with a
 * Delete button instead of Reserve/Cancel. Shows totalSeats (not availableSeats).
 */
export function AdminConcertCard({ concert, onDelete }: AdminConcertCardProps) {
  return (
    <div className="concert-card rounded-xl border border-border bg-card p-6 flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-semibold text-secondary mb-2">{concert.name}</h2>
        <hr className="border-border" />
      </div>

      <p className="text-sm text-foreground leading-relaxed">{concert.description}</p>

      <div className="flex items-center justify-between mt-auto">
        {/* Total seat count (admin view shows total, not available) */}
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Users className="size-4 shrink-0" aria-hidden="true" />
          <span>{concert.totalSeats.toLocaleString()}</span>
        </div>

        <Button
          variant="solid-destructive"
          size="default"
          onClick={() => onDelete(concert)}
        >
          <Trash2 className="size-4" />
          Delete
        </Button>
      </div>
    </div>
  );
}
