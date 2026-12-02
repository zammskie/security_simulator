"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Eye, Info, Search } from "lucide-react";
import { cn } from "../../lib/cn";
import type { MaterialScamDissectCard } from "../../types";

export function MaterialScamDissectCardView({
  card,
}: {
  card: MaterialScamDissectCard;
}) {
  const [clickedIds, setClickedIds] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const redFlagSegments = card.segmen.filter((s) => s.tandaBahaya);
  const foundRedFlagCount = redFlagSegments.filter((s) =>
    clickedIds.includes(s.id),
  ).length;
  const allFound =
    redFlagSegments.length > 0 && foundRedFlagCount === redFlagSegments.length;

  const selectedSegment =
    card.segmen.find((s) => s.id === selectedId) ?? null;

  function handleSelectSegment(segmentId: string) {
    setSelectedId(segmentId);
    setClickedIds((prev) =>
      prev.includes(segmentId) ? prev : [...prev, segmentId],
    );
  }

  function handleRevealAll() {
    const allRedIds = redFlagSegments.map((s) => s.id);
    setClickedIds((prev) => Array.from(new Set([...prev, ...allRedIds])));
    if (redFlagSegments[0]) {
      setSelectedId(redFlagSegments[0].id);
    }
  }

  return (
    <div data-material-dissect-card={card.id} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-2.5 py-1 text-[11px] font-bold tracking-wide text-warn-fg uppercase">
          <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Bedah Pesan Mencurigakan</span>
        </span>
        <span
          data-dissect-counter="true"
          className={cn(
            "num-tabular inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold",
            allFound
              ? "bg-safe-soft text-safe-fg"
              : "bg-surface-2 text-fg-muted",
          )}
        >
          {allFound && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
          <span>
            Tanda bahaya: {foundRedFlagCount} dari {redFlagSegments.length}
          </span>
        </span>
      </div>

      <p className="text-xs leading-relaxed text-fg-muted sm:text-sm">
        {card.instruksi}
      </p>

      {/* Simulasi Gelembung Pesan Chat */}
      <div className="rounded-2xl border border-line-strong bg-canvas p-3.5 sm:p-4">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-line pb-2.5">
          <span className="truncate text-xs font-bold text-fg">
            {card.pengirim}
          </span>
          <span className="num-tabular shrink-0 text-[11px] font-medium text-fg-subtle">
            {card.waktu}
          </span>
        </div>

        <div className="space-y-2 rounded-xl border border-line bg-surface p-3">
          {card.segmen.map((seg) => {
            const isClicked = clickedIds.includes(seg.id);
            const isSelected = selectedId === seg.id;
            const isFoundDanger = isClicked && seg.tandaBahaya;
            const isFoundNeutral = isClicked && !seg.tandaBahaya;

            return (
              <button
                key={seg.id}
                type="button"
                aria-pressed={isClicked}
                onClick={() => handleSelectSegment(seg.id)}
                className={cn(
                  "block w-full cursor-pointer rounded-lg border px-3 py-2 text-left text-xs leading-relaxed transition-colors sm:text-sm",
                  isFoundDanger &&
                    "border-danger/60 bg-danger-soft/75 text-fg font-medium",
                  isFoundNeutral &&
                    "border-line-strong bg-surface-2/85 text-fg-muted",
                  !isClicked &&
                    "border-dashed border-line-strong/80 bg-surface-2/35 text-fg hover:border-brand hover:bg-brand-soft/35",
                  isSelected && "ring-2 ring-brand/50",
                )}
              >
                {seg.teks}
              </button>
            );
          })}
        </div>
      </div>

      {/* Penjelasan Forensik untuk segmen yang diklik */}
      {selectedSegment ? (
        <div
          className={cn(
            "rounded-xl border p-3.5",
            selectedSegment.tandaBahaya
              ? "border-danger/40 bg-danger-soft/55"
              : "border-line bg-surface-2/75",
          )}
        >
          <div className="flex items-start gap-2.5">
            {selectedSegment.tandaBahaya ? (
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-danger-fg"
                aria-hidden="true"
              />
            ) : (
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                aria-hidden="true"
              />
            )}
            <div className="space-y-0.5">
              <p
                className={cn(
                  "text-xs font-bold",
                  selectedSegment.tandaBahaya
                    ? "text-danger-fg"
                    : "text-fg",
                )}
              >
                {selectedSegment.tandaBahaya
                  ? "Tanda Bahaya Terdeteksi"
                  : "Kalimat Umpan Netral"}
              </p>
              <p className="text-xs leading-relaxed text-fg sm:text-sm">
                {selectedSegment.penjelasan}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-xs text-fg-muted">
          Ketuk salah satu potongan kalimat di dalam kotak pesan untuk melihat analisisnya.
        </p>
      )}

      {!allFound && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleRevealAll}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-brand transition-colors hover:bg-brand-soft"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tampilkan semua tanda bahaya</span>
          </button>
        </div>
      )}
    </div>
  );
}
