"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, RotateCcw } from "lucide-react";
import { Button } from "../../components/ui";
import { getVisibleDeckEntries } from "../../data/materials/visible-steps";
import { getVerifiedNewsForMaterial } from "../../data/news/material-news";
import type { ComputedMaterialProgressSummary } from "../../lib/services/material-progress-store";
import type { MaterialCategory, MaterialInteractiveDeck } from "../../types";
import { MaterialQuizCardView } from "./material-quiz-card";
import { MaterialScamDissectCardView } from "./material-scam-dissect-card";
import { MaterialTakeawayFlipCard } from "./material-takeaway-flip-card";
import { MaterialVisualFlowCardView } from "./material-visual-flow-card";
import { NewsClippingScreen } from "./screens/news-clipping-screen";

export function MaterialCardDeck({
  materialId,
  deck,
  initialSummary,
  restartFromFirst = false,
  onSummaryChange,
}: {
  materialId: string;
  category: MaterialCategory;
  deck: MaterialInteractiveDeck;
  initialSummary: ComputedMaterialProgressSummary;
  restartFromFirst?: boolean;
  onSummaryChange?: (next: ComputedMaterialProgressSummary) => void;
}) {
  const flatCards = useMemo(() => getVisibleDeckEntries(deck), [deck]);
  const verifiedNews = useMemo(
    () => getVerifiedNewsForMaterial(materialId),
    [materialId],
  );

  const [currentIndex, setCurrentIndex] = useState(() => {
    if (restartFromFirst) return 0;
    return Math.max(
      0,
      Math.min(flatCards.length - 1, initialSummary.lastCardIndex),
    );
  });
  const [summary, setSummary] = useState(initialSummary);
  const [pointsNotice, setPointsNotice] = useState<string | null>(null);

  const cardEnteredAtRef = useRef<number>(0);

  useEffect(() => {
    cardEnteredAtRef.current = Date.now();
  }, [currentIndex]);

  const entry = flatCards[currentIndex] ?? flatCards[0]!;
  const progressPct = Math.round(((currentIndex + 1) / flatCards.length) * 100);

  function applySummary(next: ComputedMaterialProgressSummary | undefined) {
    if (!next) return;
    setSummary(next);
    onSummaryChange?.(next);
  }

  async function postProgress(payload: Record<string, unknown>) {
    try {
      const res = await fetch("/api/materials/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      return (await res.json()) as {
        pointsJustAwarded?: number;
        summary?: ComputedMaterialProgressSummary;
      };
    } catch {
      return null;
    }
  }

  function getElapsedDwellMs(): number {
    if (cardEnteredAtRef.current <= 0) return 0;
    return Math.max(0, Date.now() - cardEnteredAtRef.current);
  }

  async function handlePrev() {
    if (currentIndex <= 0) return;
    const prevIdx = currentIndex - 1;
    const dwellMs = getElapsedDwellMs();
    setCurrentIndex(prevIdx);
    const data = await postProgress({
      action: "checkpoint",
      materialId,
      lastCardIndex: prevIdx,
      cardId: entry.card.id,
      dwellMs,
    });
    applySummary(data?.summary);
  }

  async function handleNextOrFinish() {
    const dwellMs = getElapsedDwellMs();

    if (!entry.isLastCardInMaterial) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);

      if (entry.isLastCardInSection) {
        const data = await postProgress({
          action: "complete_section",
          materialId,
          sectionId: entry.sectionId,
          nextCardIndex: nextIdx,
          cardId: entry.card.id,
          dwellMs,
        });
        applySummary(data?.summary);
        if (data?.pointsJustAwarded && data.pointsJustAwarded > 0) {
          setPointsNotice(`+${data.pointsJustAwarded} Poin Detektif tersimpan`);
        }
      } else {
        const data = await postProgress({
          action: "checkpoint",
          materialId,
          lastCardIndex: nextIdx,
          cardId: entry.card.id,
          dwellMs,
        });
        applySummary(data?.summary);
      }
      return;
    }

    const data = await postProgress({
      action: "complete_section",
      materialId,
      sectionId: entry.sectionId,
      nextCardIndex: currentIndex,
      cardId: entry.card.id,
      dwellMs,
    });
    applySummary(data?.summary);
    if (data?.pointsJustAwarded && data.pointsJustAwarded > 0) {
      setPointsNotice(`+${data.pointsJustAwarded} Poin Detektif tersimpan`);
    }
  }

  async function handleRestart() {
    setCurrentIndex(0);
    setPointsNotice(null);
    const data = await postProgress({
      action: "checkpoint",
      materialId,
      lastCardIndex: 0,
    });
    applySummary(data?.summary);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="min-w-0 truncate text-sm font-semibold text-fg">
            {entry.sectionTitle}
          </p>
          <span
            data-card-progress-text="true"
            className="num-tabular shrink-0 text-xs font-semibold text-fg-muted"
          >
            Langkah {currentIndex + 1} dari {flatCards.length}
          </span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Progres materi: Langkah ${currentIndex + 1} dari ${flatCards.length}`}
          className="h-1 w-full overflow-hidden rounded-full bg-surface-2"
        >
          <div
            className="h-full rounded-full bg-brand transition-[width] duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {pointsNotice && (
          <p
            role="status"
            aria-live="polite"
            data-points-toast="true"
            className="text-xs font-semibold text-brand"
          >
            {pointsNotice}
          </p>
        )}
      </div>

      {/* Konten editorial tanpa kartu luar berborder agar tidak terjadi kartu bersarang */}
      <div
        data-active-card-id={entry.card.id}
        data-active-card-type={entry.card.tipe}
        className="pt-2"
      >
        {entry.card.tipe === "teks" && (
          <p className="type-materi-prose text-fg">{entry.card.isi}</p>
        )}

        {entry.card.tipe === "daftar" && (
          <div className="max-w-[65ch] space-y-4">
            {entry.card.pengantar && (
              <p className="type-materi-prose font-semibold text-fg">
                {entry.card.pengantar}
              </p>
            )}
            <ol className="divide-y divide-line border-y border-line">
              {entry.card.item.map((point, idx) => (
                <li
                  key={point}
                  className="flex items-start gap-3 py-3.5 text-base leading-relaxed text-fg"
                >
                  <span className="num-tabular font-display text-sm font-bold text-brand">
                    0{idx + 1}
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {entry.card.tipe === "berita" && verifiedNews && (
          <NewsClippingScreen item={verifiedNews} />
        )}

        {entry.card.tipe === "alur_visual" && (
          <MaterialVisualFlowCardView key={entry.card.id} card={entry.card} />
        )}

        {entry.card.tipe === "bedah_pesan" && (
          <MaterialScamDissectCardView key={entry.card.id} card={entry.card} />
        )}

        {entry.card.tipe === "kuis" && (
          <MaterialQuizCardView key={entry.card.id} card={entry.card} />
        )}

        {entry.card.tipe === "balik" && (
          <MaterialTakeawayFlipCard key={entry.card.id} card={entry.card} />
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line pt-5">
        <button
          type="button"
          data-deck-prev-btn="true"
          disabled={currentIndex === 0}
          onClick={() => void handlePrev()}
          className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-fg-muted transition-colors hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Sebelumnya</span>
        </button>

        {!entry.isLastCardInMaterial ? (
          <Button
            variant="primary"
            size="lg"
            data-deck-next-btn="true"
            onClick={() => void handleNextOrFinish()}
            className="min-h-12 rounded-xl px-6 text-sm shadow-none sm:text-base"
          >
            <span>Lanjut</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : summary.status !== "selesai" ? (
          <Button
            variant="primary"
            size="lg"
            data-deck-next-btn="true"
            onClick={() => void handleNextOrFinish()}
            className="min-h-12 rounded-xl px-6 text-sm shadow-none sm:text-base"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Selesai membaca</span>
          </Button>
        ) : (
          <button
            type="button"
            onClick={() => void handleRestart()}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-brand transition-colors hover:bg-brand-soft/60"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Ulangi dari awal</span>
          </button>
        )}
      </div>
    </div>
  );
}
