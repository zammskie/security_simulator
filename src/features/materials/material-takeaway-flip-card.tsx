"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, MessageSquareText, RotateCw } from "lucide-react";
import { ButtonLink } from "../../components/ui";
import { cn } from "../../lib/cn";
import type { MaterialFlipSummaryCard } from "../../types";

export function MaterialTakeawayFlipCard({
  card,
  practiceHref = "/student/scenarios",
}: {
  card: MaterialFlipSummaryCard;
  practiceHref?: string;
}) {
  const [flippedIds, setFlippedIds] = useState<string[]>([]);

  function toggleFlip(id: string) {
    setFlippedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold tracking-wide text-brand">
            Inti yang Perlu Diingat
          </p>
          <p className="mt-0.5 text-xs text-fg-muted">{card.instruksi}</p>
        </div>
        <span className="num-tabular rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-fg-muted">
          {flippedIds.length}/{card.keping.length} terbuka
        </span>
      </div>

      <div className="space-y-2.5">
        {card.keping.map((item, idx) => {
          const isFlipped = flippedIds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              data-flip-item={item.id}
              aria-pressed={isFlipped}
              aria-label={
                isFlipped
                  ? `Inti ${idx + 1} terbuka: ${item.belakang}. Ketuk untuk melihat pertanyaan lagi.`
                  : `Pertanyaan inti ${idx + 1}: ${item.depan}. Ketuk untuk membalik kartu dan melihat jawaban.`
              }
              onClick={() => toggleFlip(item.id)}
              className={cn(
                "w-full min-h-14 cursor-pointer rounded-2xl border p-4 text-left transition-colors",
                isFlipped
                  ? "border-brand bg-brand-soft/65 text-fg dark:bg-brand-soft/45"
                  : "border-line bg-canvas text-fg hover:border-brand",
              )}
            >
              {!isFlipped ? (
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <span className="num-tabular mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-bold text-fg">
                      {idx + 1}
                    </span>
                    <span className="text-sm leading-relaxed font-semibold text-fg sm:text-[15px]">
                      {item.depan}
                    </span>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-brand">
                    <RotateCw className="h-3 w-3" aria-hidden="true" />
                    <span>Balik</span>
                  </span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-brand">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Inti #{idx + 1}</span>
                    </span>
                    <span className="font-medium text-fg-muted">Ketuk untuk tutup</span>
                  </div>
                  <p className="text-sm leading-relaxed font-semibold text-fg sm:text-[15px]">
                    {item.belakang}
                  </p>
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-line bg-surface-2/70 p-3.5 sm:flex sm:items-center sm:justify-between sm:gap-4">
        <p className="text-xs leading-relaxed text-fg-muted sm:text-sm">
          Siap menguji ketelitianmu menghadapi chat dari nomor asing?
        </p>
        <ButtonLink
          href={practiceHref}
          variant="navy"
          size="md"
          className="mt-2.5 min-h-12 w-full shrink-0 sm:mt-0 sm:w-auto"
        >
          <MessageSquareText className="h-4 w-4" aria-hidden="true" />
          <span>Coba di Latihan Chat</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </ButtonLink>
      </div>
    </div>
  );
}
