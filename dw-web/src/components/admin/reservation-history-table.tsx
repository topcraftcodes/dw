"use client";

import * as React from "react";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import type { ReservationEventView } from "@/lib/api-schemas";

interface ReservationHistoryTableProps {
  events: ReservationEventView[];
}

/**
 * Format ISO datetime to DD/MM/YYYY HH:mm:ss as shown in the design.
 */
function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
    .format(d)
    .replace(",", "");
}

/**
 * ReservationHistoryTable — shows the full reservation audit log for admins.
 * Columns: Date time, Username, Concert name, Action.
 */
export function ReservationHistoryTable({ events }: ReservationHistoryTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="border-b border-border">
          <TableHead scope="col" className="font-semibold text-foreground">
            Date time
          </TableHead>
          <TableHead scope="col" className="font-semibold text-foreground">
            Username
          </TableHead>
          <TableHead scope="col" className="font-semibold text-foreground">
            Concert name
          </TableHead>
          <TableHead scope="col" className="font-semibold text-foreground">
            Action
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {events.map((event) => (
          <TableRow key={event.id} className="border-b border-border">
            <TableCell className="text-sm text-foreground">
              {formatDateTime(event.createdAt)}
            </TableCell>
            <TableCell className="text-sm text-foreground">{event.userEmail}</TableCell>
            <TableCell className="text-sm text-foreground">{event.concertName}</TableCell>
            <TableCell>
              <span className="text-sm font-medium text-foreground">
                {event.action === "RESERVE" ? "Reserve" : "Cancel"}
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/**
 * ReservationHistoryTableSkeleton — loading state placeholder (5 rows).
 */
export function ReservationHistoryTableSkeleton() {
  return (
    <Table>
      <TableHeader>
        <TableRow className="border-b border-border">
          <TableHead scope="col" className="font-semibold text-foreground">Date time</TableHead>
          <TableHead scope="col" className="font-semibold text-foreground">Username</TableHead>
          <TableHead scope="col" className="font-semibold text-foreground">Concert name</TableHead>
          <TableHead scope="col" className="font-semibold text-foreground">Action</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody aria-busy="true">
        {Array.from({ length: 5 }).map((_, i) => (
          <TableRow key={i} className="border-b border-border">
            <TableCell><Skeleton className="h-4 w-36" /></TableCell>
            <TableCell><Skeleton className="h-4 w-32" /></TableCell>
            <TableCell><Skeleton className="h-4 w-28" /></TableCell>
            <TableCell><Skeleton className="h-4 w-16" /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
