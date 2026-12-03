"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type {
  LessonAssetTimelineItem,
  LessonBranchOption,
  LessonBranchOptionId,
} from "../../../data/materials/mat01-lesson";
import { cn } from "../../../lib/cn";

export function ConsequenceConceptScreen({
  pilihan,
  selectedChoiceId,
  defaultChoiceId,
  pengantarKonsep,
  judulGarisWaktu,
  instruksiGarisWaktu,
  aset,
}: {
  pilihan: LessonBranchOption[];
  selectedChoiceId: LessonBranchOptionId | null;
  defaultChoiceId: LessonBranchOptionId;
  pengantarKonsep: string;
  judulGarisWaktu: string;
  instruksiGarisWaktu: string;
  aset: LessonAssetTimelineItem[];
}) {
  const [viewedChoiceId, setViewedChoiceId] = useState<LessonBranchOptionId>(
    selectedChoiceId ?? defaultChoiceId,
  );
  const [openAssetIds, setOpenAssetIds] = useState<string[]>([aset[0]?.id ?? ""]);

  const activeChoice =
    pilihan.find((p) => p.id === (selectedChoiceId ?? viewedChoiceId)) ??
    pilihan[0]!;
  const activeChoiceIndex = pilihan.findIndex((p) => p.id === activeChoice.id);
  const activeChoiceLetter = String.fromCharCode(65 + Math.max(0, activeChoiceIndex));

  function toggleAsset(id: string) {
    setOpenAssetIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  return (
    <section data-materi-screen="consequence_concept" className="space-y-7">
      {/* Bagian 1: Konsekuensi pilihan (tanpa kotak bersarang) */}
      <div className="space-y-3 border-l-2 border-brand pl-4">
        <p className="text-xs font-semibold text-brand">
          {selectedChoiceId
            ? `Dampak dari pilihanmu · Pilihan ${activeChoiceLetter}`
            : `Dampak dari Pilihan ${activeChoiceLetter}`}
        </p>
        <h2 className="font-display text-xl leading-snug font-bold text-fg">
          {activeChoice.judulKonsekuensi}
        </h2>
        <p className="type-materi-prose text-fg">
          {activeChoice.uraianKonsekuensi}
        </p>

        {!selectedChoiceId && (
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-fg-muted">
            <span>Bandingkan cabang:</span>
            {pilihan.map((opt, idx) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setViewedChoiceId(opt.id)}
                className={cn(
                  "min-h-11 cursor-pointer font-semibold underline-offset-4 hover:text-brand",
                  viewedChoiceId === opt.id
                    ? "text-brand underline"
                    : "text-fg-muted",
                )}
              >
                Pilihan {String.fromCharCode(65 + idx)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bagian 2: Konsep singkat */}
      <p className="type-materi-prose text-fg">{pengantarKonsep}</p>

      {/* Bagian 3: Garis waktu 3 aset (ketuk-untuk-buka, nol kartu bersarang) */}
      <div className="space-y-3">
        <div>
          <h3 className="font-display text-lg font-bold text-fg">
            {judulGarisWaktu}
          </h3>
          <p className="mt-0.5 text-sm text-fg-muted">{instruksiGarisWaktu}</p>
        </div>

        <ol className="space-y-1 border-l-2 border-line pl-5">
          {aset.map((item) => {
            const isOpen = openAssetIds.includes(item.id);
            return (
              <li key={item.id} className="relative py-2">
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-5 -left-[25px] h-2.5 w-2.5 rounded-full border-2",
                    isOpen
                      ? "border-brand bg-brand"
                      : "border-line-strong bg-canvas",
                  )}
                />
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleAsset(item.id)}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 text-left"
                >
                  <div>
                    <span className="block text-base font-bold text-fg">
                      {item.judul}
                    </span>
                    <span className="block text-sm text-fg-muted">
                      {item.ringkas}
                    </span>
                  </div>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 shrink-0 text-fg-muted transition-transform duration-200",
                      isOpen && "rotate-180 text-brand",
                    )}
                    aria-hidden="true"
                  />
                </button>

                {isOpen && (
                  <p className="mt-2 max-w-[60ch] text-base leading-relaxed text-fg">
                    {item.penjelasan}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
