import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
  /** "sm" (default) = navbar/home size; "lg" = auth panel size. */
  size?: "sm" | "lg";
}

export function BrandMark({ className, size = "sm" }: BrandMarkProps) {
  return (
    <div
      className={cn(
        "flex items-center text-brand-secondary",
        size === "sm" ? "gap-2" : "gap-3",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "inline-block flex-shrink-0 rounded-full bg-current",
          size === "sm" ? "size-3" : "size-8",
        )}
      />
      <span
        className={cn(
          "font-bold tracking-[0.15em]",
          size === "sm" ? "text-sm" : "text-3xl",
        )}
      >
        BRAND
      </span>
    </div>
  );
}
