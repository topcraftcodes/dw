"use client";

/**
 * /admin/concerts — ADMIN home page.
 *
 * Layout:
 *   - 3 stat cards (total seats, reserves, cancels)
 *   - Tabs: Overview (concert list + delete) | Create (form)
 *   - Delete confirmation dialog
 */

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Users, Award, XCircle, CalendarOff } from "lucide-react";
import { StatCard, StatCardSkeleton } from "@/components/admin/stat-card";
import { AdminConcertList } from "@/components/admin/admin-concert-list";
import { CreateConcertForm } from "@/components/admin/create-concert-form";
import { DeleteConcertDialog } from "@/components/admin/delete-concert-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { HttpError } from "@/lib/http-error";
import {
  concertArraySchema,
  adminStatsSchema,
  type Concert,
  type AdminStats,
} from "@/lib/api-schemas";

// ---------------------------------------------------------------------------
// Fetch helpers
// ---------------------------------------------------------------------------

async function fetchAdminConcerts(): Promise<Concert[]> {
  const res = await fetch("/api/admin/concerts", { credentials: "same-origin" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: "Failed to load concerts" })) as { message?: string };
    throw new HttpError(res.status, body.message ?? "Failed to load concerts");
  }
  const raw: unknown = await res.json();
  return concertArraySchema.parse(raw);
}

async function fetchAdminStats(): Promise<AdminStats> {
  const res = await fetch("/api/admin/stats", { credentials: "same-origin" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: "Failed to load stats" })) as { message?: string };
    throw new HttpError(res.status, body.message ?? "Failed to load stats");
  }
  const raw: unknown = await res.json();
  return adminStatsSchema.parse(raw);
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

export default function AdminConcertsPage() {
  const [activeTab, setActiveTab] = React.useState<"overview" | "create">("overview");
  const [pendingDelete, setPendingDelete] = React.useState<Concert | null>(null);

  const queryClient = useQueryClient();

  const {
    data: stats,
    isLoading: statsLoading,
  } = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: fetchAdminStats,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  const {
    data: concerts,
    isLoading: concertsLoading,
    isError: concertsError,
    refetch: refetchConcerts,
  } = useQuery({
    queryKey: ["admin", "concerts"],
    queryFn: fetchAdminConcerts,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  function handleCreateSuccess() {
    setActiveTab("overview");
    // Invalidation is handled inside CreateConcertForm.onSuccess
    void queryClient.invalidateQueries({ queryKey: ["admin", "concerts"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {statsLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : stats ? (
          <>
            <StatCard
              icon={Users}
              label="Total of seats"
              value={stats.totalSeats}
              className="bg-secondary text-secondary-foreground"
            />
            <StatCard
              icon={Award}
              label="Reserve"
              value={stats.reserveCount}
              className="bg-reserve text-reserve-foreground"
            />
            <StatCard
              icon={XCircle}
              label="Cancel"
              value={stats.cancelCount}
              className="bg-cancel text-cancel-foreground"
            />
          </>
        ) : null}
      </div>

      {/* Overview / Create tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "overview" | "create")}
      >
        <TabsList className="border-b border-border bg-transparent p-0 gap-0 rounded-none h-auto w-full justify-start">
          <TabsTrigger
            value="overview"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-secondary data-[state=active]:text-secondary pb-2 px-4 text-sm font-medium text-muted-foreground data-[state=active]:bg-transparent"
          >
            Overview
          </TabsTrigger>
          <TabsTrigger
            value="create"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-secondary data-[state=active]:text-secondary pb-2 px-4 text-sm font-medium text-muted-foreground data-[state=active]:bg-transparent"
          >
            Create
          </TabsTrigger>
        </TabsList>

        {/* Overview tab */}
        <TabsContent value="overview" className="mt-4">
          {concertsLoading ? (
            <div className="flex flex-col gap-4" aria-busy="true">
              <Skeleton className="h-40 rounded-xl" />
              <Skeleton className="h-40 rounded-xl" />
            </div>
          ) : concertsError ? (
            <ErrorState
              message="Failed to load concerts."
              onRetry={() => void refetchConcerts()}
            />
          ) : !concerts || concerts.length === 0 ? (
            <EmptyState message="No concerts yet." icon={CalendarOff} />
          ) : (
            <AdminConcertList
              concerts={concerts}
              onDelete={setPendingDelete}
            />
          )}
        </TabsContent>

        {/* Create tab */}
        <TabsContent value="create" className="mt-4">
          <CreateConcertForm onSuccess={handleCreateSuccess} />
        </TabsContent>
      </Tabs>

      {/* Delete confirmation dialog */}
      <DeleteConcertDialog
        concert={pendingDelete}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
}
