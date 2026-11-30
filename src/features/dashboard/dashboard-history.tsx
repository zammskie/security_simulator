import Link from "next/link";
import { History } from "lucide-react";
import { cn } from "../../lib/cn";
import { formatDateTime } from "../../lib/format";
import type { DashboardHistoryRow } from "./build-dashboard-model";

const TONE_CLASS: Record<DashboardHistoryRow["tone"], string> = {
  safe: "bg-safe-soft text-safe",
  danger: "bg-danger-soft text-danger-fg",
  warn: "bg-accent-soft text-warn-fg",
  neutral: "bg-surface-2 text-fg-muted",
};

/** Tiga percobaan terbaru. Tidak dirender bila belum ada riwayat sama sekali. */
export function DashboardRecentHistory({ rows }: { rows: DashboardHistoryRow[] }) {
  if (rows.length === 0) return null;

  return (
    <section
      aria-labelledby="dash-history-heading"
      data-dashboard-history="true"
      className="rounded-2xl bg-surface-2 p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="dash-history-heading"
          className="flex items-center gap-2 font-display text-lg font-bold text-fg"
        >
          <History className="h-5 w-5 text-fg-muted" aria-hidden="true" />
          Riwayat terakhir
        </h2>
        <Link
          href="/student/progress"
          className="inline-flex min-h-11 items-center px-1 text-sm font-semibold text-brand hover:underline"
        >
          Lihat semua
        </Link>
      </div>
      <ul className="mt-2 space-y-2">
        {rows.map((row) => (
          <li
            key={`${row.kind}-${row.id}`}
            className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3.5 py-3"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-fg">{row.title}</p>
              <p className="num-tabular text-sm text-fg-muted">
                {row.kind === "assessment" ? "Tugas dari guru · " : ""}
                {formatDateTime(row.whenIso)}
              </p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-2.5 py-1 text-xs font-bold",
                TONE_CLASS[row.tone],
              )}
            >
              {row.resultLabel}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
