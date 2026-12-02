"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";
import { Button, SurfaceCard } from "../../components/ui";
import { flattenMaterialDeck } from "../../data/materials/cards";
import { cn } from "../../lib/cn";
import type { ComputedMaterialProgressSummary } from "../../lib/services/material-progress-store";
import type { MaterialCategory, MaterialInteractiveDeck } from "../../types";
import { MaterialCardStepStrip } from "./material-card-step-strip";
import { MaterialNewsEvidenceCardView } from "./material-news-evidence-card";
import { MaterialQuizCardView } from "./material-quiz-card";
import { MaterialScamDissectCardView } from "./material-scam-dissect-card";
import { MaterialTakeawayFlipCard } from "./material-takeaway-flip-card";
import { MATERIAL_TOPIC_THEMES } from "./material-topic-theme";
import { MaterialVisualFlowCardView } from "./material-visual-flow-card";

export function MaterialCardDeck({
  materialId,
  category,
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
  const flatCards = useMemo(() => flattenMaterialDeck(deck), [deck]);
  const theme = MATERIAL_TOPIC_THEMES[category];

  const [currentIndex, setCurrentIndex] = useState(() => {
    if (restartFromFirst) return 0;
    return Math.max(
      0,
      Math.min(flatCards.length - 1, initialSummary.lastCardIndex),
    );
  });
  const [summary, setSummary] = useState(initialSummary);
  const [toastText, setToastText] = useState<string | null>(null);

  const cardEnteredAtRef = useRef<number>(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    cardEnteredAtRef.current = Date.now();
  }, [currentIndex]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const entry = flatCards[currentIndex] ?? flatCards[0]!;
  const progressPct = Math.round(((currentIndex + 1) / flatCards.length) * 100);

  function showPointsToast(points: number, bonus: number) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    const label =
      bonus > 0
        ? `+${points} Poin Detektif (materi selesai)`
        : `+${points} Poin Detektif`;
    setToastText(label);
    toastTimerRef.current = setTimeout(() => {
      setToastText(null);
    }, 4000);
  }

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
        bonusPointsAwarded?: number;
        materialJustCompleted?: boolean;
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
    const cardId = entry.card.id;
    setCurrentIndex(prevIdx);

    const data = await postProgress({
      action: "checkpoint",
      materialId,
      lastCardIndex: prevIdx,
      cardId,
      dwellMs,
    });
    applySummary(data?.summary);
  }

  async function handleNextOrFinish() {
    const dwellMs = getElapsedDwellMs();
    const cardId = entry.card.id;

    if (!entry.isLastCardInMaterial) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);

      if (entry.isLastCardInSection) {
        const data = await postProgress({
          action: "complete_section",
          materialId,
          sectionId: entry.sectionId,
          nextCardIndex: nextIdx,
          cardId,
          dwellMs,
        });
        applySummary(data?.summary);
        if (data?.pointsJustAwarded && data.pointsJustAwarded > 0) {
          showPointsToast(data.pointsJustAwarded, data.bonusPointsAwarded ?? 0);
        }
      } else {
        const data = await postProgress({
          action: "checkpoint",
          materialId,
          lastCardIndex: nextIdx,
          cardId,
          dwellMs,
        });
        applySummary(data?.summary);
      }
      return;
    }

    // Kartu terakhir pada materi
    const data = await postProgress({
      action: "complete_section",
      materialId,
      sectionId: entry.sectionId,
      nextCardIndex: currentIndex,
      cardId,
      dwellMs,
    });
    applySummary(data?.summary);
    if (data?.pointsJustAwarded && data.pointsJustAwarded > 0) {
      showPointsToast(data.pointsJustAwarded, data.bonusPointsAwarded ?? 0);
    }
  }

  async function handleJumpToCard(targetIndex: number) {
    if (
      targetIndex === currentIndex ||
      targetIndex < 0 ||
      targetIndex >= flatCards.length
    ) {
      return;
    }
    const dwellMs = getElapsedDwellMs();
    const cardId = entry.card.id;
    setCurrentIndex(targetIndex);

    const data = await postProgress({
      action: "checkpoint",
      materialId,
      lastCardIndex: targetIndex,
      cardId,
      dwellMs,
    });
    applySummary(data?.summary);
  }

  async function handleRestart() {
    setCurrentIndex(0);
    const data = await postProgress({
      action: "checkpoint",
      materialId,
      lastCardIndex: 0,
    });
    applySummary(data?.summary);
  }

  return (
    <div className="space-y-3.5">
      {/* Toast Poin Detektif (muncul sekali saat bagian/materi pertama kali tuntas) */}
      {toastText && (
        <div
          role="status"
          aria-live="polite"
          data-points-toast="true"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#F0CA5E] bg-[#0E1330] px-4 py-2.5 text-white shadow-sm"
        >
          <span className="inline-flex items-center gap-2 text-xs font-bold sm:text-sm">
            <Award className="h-4 w-4 shrink-0 text-[#F7C02B]" aria-hidden="true" />
            <span>{toastText}</span>
          </span>
          <span className="text-[11px] font-medium text-[#CBD5F5]">
            Tersimpan di profilmu
          </span>
        </div>
      )}

      {/* Judul Bagian Kecil + Progres "3 dari 7" + Bar Tipis */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 truncate text-xs font-semibold text-fg-muted">
            <span className="num-tabular font-bold text-fg">
              Bagian {entry.sectionIndex + 1}
            </span>{" "}
            · {entry.sectionTitle}
          </p>
          <span
            data-card-progress-text="true"
            className="num-tabular shrink-0 text-xs font-bold text-fg"
          >
            {currentIndex + 1} dari {flatCards.length}
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-300 ease-out",
              theme.accentBarClassName,
            )}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <MaterialCardStepStrip
          entries={flatCards}
          currentIndex={currentIndex}
          onSelectIndex={(idx) => void handleJumpToCard(idx)}
        />
      </div>

      {/* Satu Kartu per Layar (mendukung geser kiri/kanan tambahan di HP) */}
      <SurfaceCard
        data-active-card-id={entry.card.id}
        data-active-card-type={entry.card.tipe}
        onTouchStart={(e) => {
          const t = e.changedTouches[0];
          if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          const start = touchStartRef.current;
          touchStartRef.current = null;
          const end = e.changedTouches[0];
          if (!start || !end) return;
          const dx = end.clientX - start.x;
          const dy = end.clientY - start.y;
          if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
          if (dx < 0 && (!entry.isLastCardInMaterial || summary.status !== "selesai")) {
            void handleNextOrFinish();
          } else if (dx > 0 && currentIndex > 0) {
            void handlePrev();
          }
        }}
        className={cn(
          "border-t-4 p-5 sm:p-7",
          theme.cardTopBorderClassName,
        )}
      >
        {entry.card.tipe === "teks" && (
          <div className="max-w-[65ch] space-y-2.5">
            {entry.card.label && (
              <span className="inline-flex rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-bold text-fg-muted">
                {entry.card.label}
              </span>
            )}
            <p className="text-[15px] leading-relaxed text-fg sm:text-base sm:leading-7">
              {entry.card.isi}
            </p>
          </div>
        )}

        {entry.card.tipe === "daftar" && (
          <div className="max-w-[65ch] space-y-3.5">
            {entry.card.pengantar && (
              <p className="text-[15px] leading-relaxed font-semibold text-fg sm:text-base">
                {entry.card.pengantar}
              </p>
            )}
            <ul className="space-y-2.5">
              {entry.card.item.map((point, idx) => (
                <li
                  key={point}
                  className="flex items-start gap-3 rounded-xl bg-surface-2/75 p-3.5 text-sm leading-relaxed text-fg sm:text-[15px]"
                >
                  <span className="num-tabular mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-brand-ink">
                    {idx + 1}
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {entry.card.tipe === "berita" && (
          <MaterialNewsEvidenceCardView key={entry.card.id} card={entry.card} />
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
      </SurfaceCard>

      {/* Navigasi Bawah: "Kembali" teks biasa, "Lanjut" besar >= 48px */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          data-deck-prev-btn="true"
          disabled={currentIndex === 0}
          onClick={() => void handlePrev()}
          className="inline-flex min-h-12 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali</span>
        </button>

        {!entry.isLastCardInMaterial ? (
          <Button
            variant="primary"
            size="lg"
            data-deck-next-btn="true"
            onClick={() => void handleNextOrFinish()}
            className="min-h-12 px-6 text-sm sm:text-[15px]"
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
            className="min-h-12 px-6 text-sm sm:text-[15px]"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Selesai membaca</span>
          </Button>
        ) : (
          <button
            type="button"
            onClick={() => void handleRestart()}
            className="inline-flex min-h-12 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold text-brand transition-colors hover:bg-brand-soft"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Ulangi dari kartu 1</span>
          </button>
        )}
      </div>
    </div>
  );
}
