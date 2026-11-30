"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { SurfaceCard } from "@/components/ui";

export default function StudentDashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <SurfaceCard
      role="alert"
      data-dashboard-error="true"
      className="mx-auto max-w-lg space-y-4 p-6"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-danger-fg" aria-hidden="true" />
        <div>
          <h1 className="font-display text-lg font-bold text-fg">Beranda belum bisa dimuat</h1>
          <p className="mt-1 text-sm leading-relaxed text-fg-muted">
            Data kemajuanmu gagal diambil. Progresmu tidak hilang. Coba muat ulang sebentar lagi.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => reset()}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:opacity-90"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        Coba lagi
      </button>
    </SurfaceCard>
  );
}
