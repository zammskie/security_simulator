import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../lib/cn";

export type CardVariant = "default" | "subtle" | "navy" | "sheet";

const CARD_VARIANT_CLASSES: Record<CardVariant, string> = {
  default:
    "rounded-2xl border border-line bg-surface p-4 sm:p-5 text-fg",
  subtle:
    "rounded-xl bg-surface-2 p-3.5 sm:p-4 text-fg",
  navy:
    "rounded-[22px] bg-[#0E1330] p-4 sm:p-5 text-white",
  sheet:
    "rounded-t-[28px] bg-surface px-5 pt-6 pb-7 text-fg sm:rounded-3xl sm:border sm:border-line sm:p-8",
};

export function SurfaceCard({
  variant = "default",
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  variant?: CardVariant;
  children: ReactNode;
}) {
  return (
    <div className={cn(CARD_VARIANT_CLASSES[variant], className)} {...rest}>
      {children}
    </div>
  );
}
