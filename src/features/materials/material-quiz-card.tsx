"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, HelpCircle, RotateCcw } from "lucide-react";
import { cn } from "../../lib/cn";
import type { MaterialQuizCard } from "../../types";

export function MaterialQuizCardView({ card }: { card: MaterialQuizCard }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const isAnswered = selectedId !== null;
  const isCorrect = selectedId === card.jawabanBenarId;

  return (
    <div data-material-quiz-card={card.id} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-bold tracking-wide text-brand uppercase">
          <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Kuis Kilat Situasi</span>
        </span>
        <span className="text-xs font-medium text-fg-muted">
          Tanpa pengurangan poin
        </span>
      </div>

      <p className="font-display text-base leading-snug font-bold text-fg sm:text-lg">
        {card.pertanyaan}
      </p>

      <div className="space-y-2.5">
        {card.pilihan.map((opt, idx) => {
          const isPicked = selectedId === opt.id;
          const isAnswerKey = opt.id === card.jawabanBenarId;
          const letter = String.fromCharCode(65 + idx);

          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isPicked}
              onClick={() => setSelectedId(opt.id)}
              className={cn(
                "flex w-full cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left text-xs leading-relaxed transition-colors sm:text-sm",
                !isAnswered &&
                  "border-line bg-surface-2/60 text-fg hover:border-brand hover:bg-brand-soft/35",
                isAnswered &&
                  isPicked &&
                  isAnswerKey &&
                  "border-safe bg-safe-soft/75 font-medium text-fg",
                isAnswered &&
                  isPicked &&
                  !isAnswerKey &&
                  "border-warn bg-warn-soft/75 font-medium text-fg",
                isAnswered &&
                  !isPicked &&
                  isAnswerKey &&
                  "border-safe/50 bg-safe-soft/35 text-fg",
                isAnswered &&
                  !isPicked &&
                  !isAnswerKey &&
                  "border-line bg-surface-2/40 text-fg-muted opacity-80",
              )}
            >
              <span
                className={cn(
                  "num-tabular mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                  isPicked
                    ? "bg-brand text-brand-ink"
                    : "bg-surface text-fg-muted border border-line",
                )}
              >
                {letter}
              </span>
              <span>{opt.teks}</span>
            </button>
          );
        })}
      </div>

      {isAnswered && (
        <div
          role="status"
          className={cn(
            "rounded-xl border p-3.5",
            isCorrect
              ? "border-safe/40 bg-safe-soft/60"
              : "border-warn/45 bg-warn-soft/60",
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {isCorrect ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-safe-fg"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-warn-fg"
                  aria-hidden="true"
                />
              )}
              <div className="space-y-1">
                <p
                  className={cn(
                    "text-xs font-bold",
                    isCorrect ? "text-safe-fg" : "text-warn-fg",
                  )}
                >
                  {isCorrect
                    ? "Tepat sekali, langkahmu aman"
                    : "Belum tepat - simak alasannya"}
                </p>
                <p className="text-xs leading-relaxed text-fg sm:text-sm">
                  {card.penjelasan}
                </p>
              </div>
            </div>

            {!isCorrect && (
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-fg hover:border-brand hover:text-brand"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Coba lagi</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
