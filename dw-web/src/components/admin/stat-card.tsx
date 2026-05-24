import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: number;
  className?: string;
}

/**
 * StatCard — dashboard summary card with icon, label, and large count.
 */
export function StatCard({ icon: Icon, label, value, className }: StatCardProps) {
  return (
    <div className={cn("rounded-xl p-6 flex flex-col items-center gap-2", className)}>
      <Icon className="size-8 opacity-80" aria-hidden="true" />
      <span className="text-sm font-medium opacity-90">{label}</span>
      <span className="text-4xl font-bold">{value.toLocaleString()}</span>
    </div>
  );
}

/**
 * StatCardSkeleton — loading placeholder.
 */
export function StatCardSkeleton() {
  return <Skeleton className="rounded-xl h-36" />;
}
