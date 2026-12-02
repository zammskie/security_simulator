"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Layers,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { cn } from "../../lib/cn";
import type { MaterialVisualFlowCard } from "../../types";

export function MaterialVisualFlowCardView({
  card,
}: {
  card: MaterialVisualFlowCard;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const step = card.tahap[activeIndex] ?? card.tahap[0]!;
  const hasNext = activeIndex < card.tahap.length - 1;

  return (
    <div data-material-visual-flow={card.id} className="space-y-4">
      <div className="space-y-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-bold tracking-wide text-brand uppercase">
          <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Ilustrasi Alur Kejadian</span>
        </span>
        <h2 className="font-display text-lg leading-snug font-bold text-fg sm:text-xl">
          {card.judulAlur}
        </h2>
        <p className="text-xs leading-relaxed text-fg-muted sm:text-sm">
          {card.instruksi}
        </p>
      </div>

      {/* Stepper interaktif yang bisa diklik */}
      <div
        role="tablist"
        aria-label={card.judulAlur}
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {card.tahap.map((item, idx) => {
          const isActive = idx === activeIndex;
          const isVisited = idx < activeIndex;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveIndex(idx)}
              className={cn(
                "cursor-pointer rounded-xl border px-2.5 py-2 text-left text-xs leading-snug font-semibold transition-colors",
                isActive
                  ? "border-brand bg-brand text-brand-ink shadow-xs"
                  : isVisited
                    ? "border-brand/40 bg-brand-soft/60 text-fg hover:border-brand"
                    : "border-line bg-surface-2/70 text-fg-muted hover:border-line-strong hover:text-fg",
              )}
            >
              {item.langkah}
            </button>
          );
        })}
      </div>

      {/* Perbandingan visual: Di Layar HP Korban vs Di Balik Layar Penipu */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface-2/65 p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-fg">
            <Smartphone className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            <span>Di Layar HP Korban</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-fg sm:text-sm">
            {step.tampilanKorban}
          </p>
        </div>

        <div className="rounded-xl border border-danger/35 bg-danger-soft/55 p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-danger-fg">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Di Balik Layar Penipu</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-fg sm:text-sm">
            {step.aksiPenipuDiBalikLayar}
          </p>
        </div>
      </div>

      {/* Titik Putus Aman */}
      <div className="flex flex-col gap-3 rounded-xl border border-safe/35 bg-safe-soft/55 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-safe-fg"
            aria-hidden="true"
          />
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-safe-fg">
              Cara Memutus Rantai di Tahap Ini
            </p>
            <p className="text-xs leading-relaxed text-fg sm:text-sm">
              {step.titikPutusAman}
            </p>
          </div>
        </div>

        {hasNext && (
          <button
            type="button"
            onClick={() => setActiveIndex((prev) => Math.min(card.tahap.length - 1, prev + 1))}
            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-bold text-fg transition-colors hover:border-brand hover:text-brand"
          >
            <span>Tahap berikutnya</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
