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
  default: "",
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
    <Card className={cn("flex flex-col gap-0 p-8 text-base ring-0", SURFACE[variant])}>
      <Image src={iconSrc} alt="" width={64} height={64} priority />
      <h2 className="mt-6 text-2xl font-bold">{title}</h2>
      <p className="mt-3 text-sm leading-relaxed text-current/80">{description}</p>
      <Button variant={BUTTON_VARIANT[variant]} size="xl" className="mt-8 w-full">
        {ctaLabel}
        <ArrowRight />
      </Button>
    </Card>
  );
}
