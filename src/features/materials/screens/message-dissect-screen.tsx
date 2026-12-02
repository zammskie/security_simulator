"use client";

import { useState } from "react";
import type { LessonMessagePhrase } from "../../../data/materials/mat01-lesson";
import { cn } from "../../../lib/cn";

/**
 * Layar Bedah Pesan: tepat SATU tingkat bingkai mock ponsel.
 * Frasa diketuk langsung di dalam aliran pesan tanpa kotak tombol bersarang.
 */
export function MessageDissectScreen({
  instruksi,
  namaKontak,
  waktuPesan,
  frasa,
}: {
  instruksi: string;
  namaKontak: string;
  waktuPesan: string;
  frasa: LessonMessagePhrase[];
}) {
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const redFlags = frasa.filter((f) => f.tandaBahaya);
  const foundCount = redFlags.filter((f) => checkedIds.includes(f.id)).length;
  const activePhrase = frasa.find((f) => f.id === activeId) ?? null;

  function handlePick(id: string) {
    setActiveId(id);
    setCheckedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }

  function handleRevealAll() {
    const allRed = redFlags.map((f) => f.id);
    setCheckedIds((prev) => Array.from(new Set([...prev, ...allRed])));
    if (redFlags[0]) setActiveId(redFlags[0].id);
  }

  return (
    <section data-materi-screen="message_dissect" className="space-y-5">
      <div className="space-y-1.5">
        <p className="type-materi-prose text-fg">{instruksi}</p>
        <p className="num-tabular text-sm font-semibold text-fg-muted">
          Tanda bahaya ditemukan: {foundCount} dari {redFlags.length}
        </p>
      </div>

      {/* Satu-satunya kotak di layar: bingkai layar pesan ponsel */}
      <div className="max-w-md rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-2 border-b border-line pb-3">
          <span className="text-sm font-bold text-fg">{namaKontak}</span>
          <span className="num-tabular text-xs text-fg-muted">{waktuPesan}</span>
        </div>

        <div className="mt-4 space-y-2.5 text-base leading-relaxed text-fg">
          {frasa.map((item) => {
            const isChecked = checkedIds.includes(item.id);
            const isActive = activeId === item.id;
            const isDanger = isChecked && item.tandaBahaya;
            const isNeutral = isChecked && !item.tandaBahaya;

            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isChecked}
                onClick={() => handlePick(item.id)}
                className={cn(
                  "block min-h-11 w-full cursor-pointer rounded-lg px-2.5 py-2 text-left transition-colors",
                  !isChecked &&
                    "underline decoration-line-strong decoration-dashed underline-offset-4 hover:bg-surface-2",
                  isDanger && "bg-danger-soft text-fg font-medium",
                  isNeutral && "bg-surface-2 text-fg-muted",
                  isActive && "outline-2 outline-brand",
                )}
              >
                {item.teks}
              </button>
            );
          })}
        </div>
      </div>

      {/* Umpan balik langsung di luar bingkai pesan */}
      <div role="status" aria-live="polite" className="min-h-14">
        {activePhrase ? (
          <div className="border-l-2 border-brand pl-4">
            <p
              className={cn(
                "text-sm font-bold",
                activePhrase.tandaBahaya ? "text-danger-fg" : "text-fg-muted",
              )}
            >
              {activePhrase.tandaBahaya
                ? "Tanda bahaya terdeteksi"
                : "Kalimat pembuka wajar"}
            </p>
            <p className="mt-1 max-w-[60ch] text-base leading-relaxed text-fg">
              {activePhrase.analisis}
            </p>
          </div>
        ) : (
          <p className="text-sm text-fg-muted">
            Ketuk salah satu kalimat bergaris bawah putus-putus pada layar pesan di atas.
          </p>
        )}
      </div>

      {foundCount < redFlags.length && (
        <button
          type="button"
          onClick={handleRevealAll}
          className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-brand hover:underline"
        >
          Tampilkan semua tanda bahaya
        </button>
      )}
    </section>
  );
}
