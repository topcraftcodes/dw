import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Variant = "default" | "secondary";

export interface AccessLevelCardProps {
  variant: Variant;
  iconSrc: string;
  title: string;
  description: string;
  ctaLabel: string;
}

const SURFACE: Record<Variant, string> = {
  default: "shadow-md",
  secondary: "bg-secondary text-secondary-foreground",
};

const BUTTON_VARIANT: Record<Variant, "accent" | "default"> = {
  default: "accent",
  secondary: "default",
};

export function AccessLevelCard({
  variant,
  iconSrc,
  title,
  description,
  ctaLabel,
}: AccessLevelCardProps) {
  return (
    <Card className={cn("flex w-full max-w-[440px] min-h-[470px] flex-col justify-between gap-4 rounded-[10px] p-[60px] text-base ring-0", SURFACE[variant])}>
      <div>
        <Image src={iconSrc} alt="" width={64} height={64} priority />
      </div>
      <h2 className="text-2xl font-bold">{title}</h2>
      <p className="text-sm leading-relaxed text-current/80">{description}</p>
      <Button variant={BUTTON_VARIANT[variant]} size="xl" className="w-full">
        {ctaLabel}
        <ArrowRight />
      </Button>
    </Card>
  );
}
