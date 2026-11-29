import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

type CalloutTone = "neutral" | "signal" | "warn" | "danger";

const CALLOUT_STYLE: Record<CalloutTone, string> = {
  neutral: "border-line bg-surface text-fg",
  signal: "border-brand/25 bg-brand-soft text-fg",
  warn: "border-accent/60 bg-accent-soft text-fg",
  danger: "border-danger-fg/35 bg-danger-soft text-fg",
};

export function Callout({
  title,
  children,
  tone = "neutral",
  eyebrow,
}: {
  title: string;
  children: ReactNode;
  tone?: CalloutTone;
  eyebrow?: string;
}) {
  return (
    <div className={cn("rounded-2xl border p-4", CALLOUT_STYLE[tone])}>
      {eyebrow && (
        <p className="mb-1 text-xs font-semibold text-fg-muted">{eyebrow}</p>
      )}
      <p className="text-sm font-bold text-fg">{title}</p>
      <div className="mt-1 text-sm leading-relaxed text-fg-muted">{children}</div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-6 text-center">
      <p className="text-base font-bold text-fg">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-fg-muted">
        {description}
      </p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
