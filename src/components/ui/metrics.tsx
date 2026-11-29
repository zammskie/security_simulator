import type { ReactNode } from "react";
import { cn } from "../../lib/cn";
import type { OutcomeCounts } from "../../types";

export function ProgressMeter({
  value,
  max,
  label,
  tone = "brand",
}: {
  value: number;
  max: number;
  label?: string;
  tone?: "brand" | "accent";
}) {
  const safeMax = Math.max(1, max);
  const pct = Math.min(100, Math.round((value / safeMax) * 100));
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between text-xs font-medium text-fg-muted">
        <span>{label ?? "Progres"}</span>
        <span className="num-tabular font-semibold text-fg">
          {value}/{max}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-200",
            tone === "accent" ? "bg-accent" : "bg-brand",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function KeyValue({
  label,
  value,
  detail,
  mono = false,
}: {
  label: string;
  value: ReactNode;
  detail?: string;
  mono?: boolean;
}) {
  return (
    <div className="border-l-2 border-line pl-3.5">
      <p className="text-xs font-medium text-fg-muted">{label}</p>
      <p
        className={cn(
          "mt-0.5 font-display text-xl font-bold text-fg",
          mono && "num-tabular",
        )}
      >
        {value}
      </p>
      {detail && <p className="mt-0.5 text-xs text-fg-muted">{detail}</p>}
    </div>
  );
}

export function OutcomeBar({
  counts,
  total,
}: {
  counts: OutcomeCounts;
  total: number;
}) {
  const denom = Math.max(1, total);
  const amanPct = (counts.aman / denom) * 100;
  const parsialPct = (counts.kompromi_parsial / denom) * 100;
  const berisikoPct = (counts.berisiko / denom) * 100;
  const terkompromiPct = (counts.terkompromi / denom) * 100;

  return (
    <div className="space-y-2">
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-2">
        <div style={{ width: `${amanPct}%` }} className="bg-safe" title="Aman" />
        <div
          style={{ width: `${parsialPct}%` }}
          className="bg-accent"
          title="Kompromi Parsial"
        />
        <div style={{ width: `${berisikoPct}%` }} className="bg-warn-fg" title="Berisiko" />
        <div
          style={{ width: `${terkompromiPct}%` }}
          className="bg-danger-fg"
          title="Terkompromi"
        />
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium text-fg-muted num-tabular">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-safe" />
          Aman {counts.aman}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-accent" />
          Kompromi Parsial {counts.kompromi_parsial}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-warn-fg" />
          Berisiko {counts.berisiko}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-danger-fg" />
          Terkompromi {counts.terkompromi}
        </span>
      </div>
    </div>
  );
}
