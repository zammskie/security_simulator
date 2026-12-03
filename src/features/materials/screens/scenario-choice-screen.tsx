"use client";

import { useState } from "react";
import { PauseCircle } from "lucide-react";
import type {
  LessonBranchOption,
  LessonBranchOptionId,
  LessonChatBubble,
} from "../../../data/materials/mat01-lesson";
import { cn } from "../../../lib/cn";
import { MateriChatScene } from "../components/materi-chat-scene";

export function ScenarioChoiceScreen({
  pengantarAdegan,
  namaKontak,
  gelembung,
  pertanyaan,
  pertanyaanJedaDulu,
  pilihan,
  selectedId,
  onSelect,
}: {
  pengantarAdegan: string;
  namaKontak: string;
  gelembung: LessonChatBubble[];
  pertanyaan: string;
  pertanyaanJedaDulu: string[];
  pilihan: LessonBranchOption[];
  selectedId: LessonBranchOptionId | null;
  onSelect: (id: LessonBranchOptionId) => void;
}) {
  // Murni state lokal tanpa poin, tanpa hukuman, tanpa menyimpan data
  const [pauseOpen, setPauseOpen] = useState(false);
  const pickedOption = pilihan.find((opt) => opt.id === selectedId) ?? null;

  return (
    <section
      data-materi-screen="scenario_choice"
      className="grid gap-5 lg:grid-cols-[minmax(0,370px)_minmax(0,1fr)] lg:items-start lg:gap-8"
    >
      {/* Kolom kiri (desktop) / atas (HP): adegan chat */}
      <div className="space-y-2.5">
        <p className="text-sm leading-snug text-fg-muted">{pengantarAdegan}</p>
        <MateriChatScene namaKontak={namaKontak} gelembung={gelembung} />
      </div>

      {/* Kolom kanan (desktop) / bawah (HP): pertanyaan, Jeda dulu, dan pilihan */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg leading-snug font-bold text-fg sm:text-xl">
            {pertanyaan}
          </h2>

          <button
            type="button"
            data-jeda-dulu-btn="true"
            aria-expanded={pauseOpen}
            onClick={() => setPauseOpen((prev) => !prev)}
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-brand transition-colors hover:bg-brand-soft/60"
          >
            <PauseCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Jeda dulu</span>
          </button>
        </div>

        {pauseOpen && (
          <div
            data-jeda-dulu-panel="true"
            className="space-y-1.5 border-l-2 border-line-strong pl-3.5 text-sm leading-relaxed text-fg"
          >
            <p className="text-xs font-semibold text-fg-muted">
              Tanyakan tiga hal ini pada dirimu sebelum membalas:
            </p>
            <ul className="space-y-1">
              {pertanyaanJedaDulu.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
          </div>
        )}

        <div role="radiogroup" aria-label={pertanyaan} className="space-y-2.5">
          {pilihan.map((opt, idx) => {
            const active = selectedId === opt.id;
            const dimmed = selectedId !== null && !active;
            const letter = String.fromCharCode(65 + idx);
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelect(opt.id)}
                className={cn(
                  "flex min-h-11 w-full cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left text-[15px] leading-snug transition-all",
                  active
                    ? "border-brand bg-brand-soft/55 font-medium text-fg"
                    : "border-line bg-surface text-fg hover:border-brand",
                  dimmed && "opacity-55 hover:opacity-90",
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
            className="border-l-2 border-brand pl-3.5 text-[15px] leading-relaxed text-fg"
          >
            <p>{pickedOption.umpanBalikSingkat}</p>
            <p className="mt-1 text-xs text-fg-muted">
              Tekan Lanjut untuk melihat konsekuensi dan konsep pertahanan berlapis.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
