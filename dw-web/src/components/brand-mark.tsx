import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2 text-brand-secondary", className)}>
      <span aria-hidden className="inline-block size-3 rounded-full bg-current" />
      <span className="text-sm font-bold tracking-[0.15em]">BRAND</span>
    </div>
  );
}
