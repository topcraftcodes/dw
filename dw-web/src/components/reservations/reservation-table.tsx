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
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { MyReservation } from "@/lib/api-schemas";

interface ReservationTableProps {
  reservations: MyReservation[];
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

/**
 * ReservationTable — displays the authenticated user's reservations.
 * Columns: Concert Name, Date Booked, Status.
 */
export function ReservationTable({ reservations }: ReservationTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="border-b border-border">
          <TableHead scope="col" className="font-semibold text-foreground">
            Concert Name
          </TableHead>
          <TableHead scope="col" className="font-semibold text-foreground">
            Date Booked
          </TableHead>
          <TableHead scope="col" className="font-semibold text-foreground">
            Status
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {reservations.map((res) => (
          <TableRow key={res.id} className="border-b border-border">
            <TableCell className="text-sm text-foreground">{res.concert.name}</TableCell>
            <TableCell className="text-sm text-foreground">{formatDate(res.createdAt)}</TableCell>
            <TableCell>
              {res.status === "ACTIVE" ? (
                <Badge className="bg-reserve/15 text-reserve border-reserve/30">Active</Badge>
              ) : (
                <Badge className="bg-muted text-muted-foreground">Cancelled</Badge>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/**
 * ReservationTableSkeleton — loading state placeholder.
 */
export function ReservationTableSkeleton() {
  return (
    <Table>
      <TableHeader>
        <TableRow className="border-b border-border">
          <TableHead scope="col" className="font-semibold text-foreground">Concert Name</TableHead>
          <TableHead scope="col" className="font-semibold text-foreground">Date Booked</TableHead>
          <TableHead scope="col" className="font-semibold text-foreground">Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody aria-busy="true">
        {Array.from({ length: 4 }).map((_, i) => (
          <TableRow key={i} className="border-b border-border">
            <TableCell><Skeleton className="h-4 w-32" /></TableCell>
            <TableCell><Skeleton className="h-4 w-28" /></TableCell>
            <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
