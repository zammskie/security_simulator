"use client";

import { useEffect, useState } from "react";
import type { LessonChatBubble } from "../../../data/materials/mat01-lesson";
import { cn } from "../../../lib/cn";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TS";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

/**
 * Panel adegan percakapan khusus Materi (tanpa menyentuh komponen simulator).
 * Memakai token gelembung & wallpaper dari globals.css, dengan kemunculan berurutan
 * <= 1,2 detik total yang menghormati prefers-reduced-motion.
 */
export function MateriChatScene({
  namaKontak,
  gelembung,
}: {
  namaKontak: string;
  gelembung: LessonChatBubble[];
}) {
  const [visibleCount, setVisibleCount] = useState(gelembung.length);

  useEffect(() => {
    if (gelembung.length <= 1) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const timers: ReturnType<typeof setTimeout>[] = [];
    // Mulai dari gelembung pertama lalu tampilkan berikutnya secara berurutan (< 1,2 detik total)
    const startTimer = setTimeout(() => {
      setVisibleCount(1);
      for (let i = 1; i < gelembung.length; i += 1) {
        timers.push(
          setTimeout(() => {
            setVisibleCount(i + 1);
          }, i * 420),
        );
      }
    }, 0);

    return () => {
      clearTimeout(startTimer);
      for (const t of timers) clearTimeout(t);
    };
  }, [gelembung.length]);

  const initials = getInitials(namaKontak);

  return (
    <div
      data-materi-chat-scene="true"
      className="overflow-hidden rounded-2xl border border-line bg-surface"
    >
      {/* Header kontak ringkas bergaya aplikasi pesan */}
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <span
          aria-hidden="true"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand"
        >
          {initials}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-fg">{namaKontak}</p>
          <p className="text-xs text-fg-muted">pesan masuk</p>
        </div>
      </div>

      {/* Area gelembung chat (dibatasi tinggi di < 1024px agar pilihan tetap dekat) */}
      <div
        aria-label={`Percakapan dari ${namaKontak}`}
        className="chat-dot-wallpaper max-h-[250px] space-y-2 overflow-y-auto px-3.5 py-3.5 lg:max-h-none"
      >
        {gelembung.map((msg, idx) => {
          const isVisible = idx < visibleCount;
          const isFirst = idx === 0;
          return (
            <div
              key={msg.id}
              data-materi-chat-bubble={msg.id}
              className={cn(
                "max-w-[92%] border border-line/80 bg-bubble-in px-3.5 py-2.5 text-[15px] leading-snug text-fg transition-opacity duration-300",
                isFirst
                  ? "rounded-[18px] rounded-tl-[4px]"
                  : "rounded-[18px]",
                isVisible ? "opacity-100" : "opacity-0",
              )}
            >
              <p className="break-words">{msg.teks}</p>
              <span className="num-tabular mt-1 block text-right text-[11px] leading-none text-fg-subtle">
                {msg.waktu}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
