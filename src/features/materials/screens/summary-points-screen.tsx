"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { LessonSummaryPoint } from "../../../data/materials/mat01-lesson";
import { cn } from "../../../lib/cn";

/**
 * Layar Rangkum 3 Poin (wajib tampil SEBELUM Kuis Kilat).
 * Daftar baris editorial dengan garis pemisah tipis, nol kartu bersarang.
 */
export function SummaryPointsScreen({
  pengantar,
  poin,
}: {
  pengantar: string;
  poin: LessonSummaryPoint[];
}) {
  const [openedIds, setOpenedIds] = useState<string[]>([poin[0]?.id ?? ""]);

  function togglePoint(id: string) {
    setOpenedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  return (
    <section data-materi-screen="summary_points" className="space-y-5">
      <p className="type-materi-prose text-fg">{pengantar}</p>

      <ol className="divide-y divide-line border-y border-line">
        {poin.map((item, idx) => {
          const isOpen = openedIds.includes(item.id);
          return (
            <li key={item.id} className="py-3">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => togglePoint(item.id)}
                className="flex min-h-12 w-full cursor-pointer items-start justify-between gap-4 text-left"
              >
                <span className="flex items-start gap-3">
                  <span className="num-tabular mt-0.5 font-display text-base font-bold text-brand">
                    0{idx + 1}
                  </span>
                  <span className="text-base leading-snug font-bold text-fg">
                    {item.inti}
                  </span>
                </span>
                <ChevronDown
                  className={cn(
                    "mt-1 h-4 w-4 shrink-0 text-fg-muted transition-transform duration-200",
                    isOpen && "rotate-180 text-brand",
                  )}
                  aria-hidden="true"
                />
              </button>

              {isOpen && (
                <p className="mt-2 max-w-[60ch] pl-8 text-base leading-relaxed text-fg-muted">
                  {item.alasan}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
