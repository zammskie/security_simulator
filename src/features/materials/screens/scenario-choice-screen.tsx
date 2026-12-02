"use client";

import type {
  LessonBranchOption,
  LessonBranchOptionId,
} from "../../../data/materials/mat01-lesson";
import { cn } from "../../../lib/cn";

export function ScenarioChoiceScreen({
  objectiveSentence,
  situasi,
  pertanyaan,
  pilihan,
  selectedId,
  onSelect,
}: {
  objectiveSentence?: string;
  situasi: string;
  pertanyaan: string;
  pilihan: LessonBranchOption[];
  selectedId: LessonBranchOptionId | null;
  onSelect: (id: LessonBranchOptionId) => void;
}) {
  const pickedOption = pilihan.find((opt) => opt.id === selectedId) ?? null;

  return (
    <section data-materi-screen="scenario_choice" className="space-y-6">
      {objectiveSentence && (
        <p className="border-b border-line pb-4 text-sm leading-relaxed text-fg-muted">
          {objectiveSentence}
        </p>
      )}

      <div className="space-y-4">
        <p className="type-materi-prose text-fg">{situasi}</p>
        <h2 className="font-display text-xl font-bold text-fg">
          {pertanyaan}
        </h2>
      </div>

      <div role="radiogroup" aria-label={pertanyaan} className="space-y-3">
        {pilihan.map((opt, idx) => {
          const active = selectedId === opt.id;
          const letter = String.fromCharCode(65 + idx);
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onSelect(opt.id)}
              className={cn(
                "flex min-h-12 w-full cursor-pointer items-start gap-3.5 rounded-xl border px-4 py-3.5 text-left text-base leading-relaxed transition-colors",
                active
                  ? "border-brand bg-brand-soft/50 text-fg font-medium"
                  : "border-line bg-surface text-fg hover:border-brand",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "num-tabular mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                  active
                    ? "bg-brand text-brand-ink"
                    : "bg-surface-2 text-fg-muted",
                )}
              >
                {letter}
              </span>
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {pickedOption && (
        <div
          role="status"
          aria-live="polite"
          className="border-l-2 border-brand pl-4 text-base leading-relaxed text-fg"
        >
          <p>{pickedOption.umpanBalikSingkat}</p>
          <p className="mt-1 text-sm text-fg-muted">
            Tekan Lanjut untuk melihat konsekuensi dan konsep pertahanan berlapis.
          </p>
        </div>
      )}
    </section>
  );
}
