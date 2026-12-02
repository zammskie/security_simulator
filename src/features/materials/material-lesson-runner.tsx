"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "../../components/ui";
import {
  MAT01_LESSON_FLOW,
  type LessonBranchOptionId,
  buildMat01StepMetas,
} from "../../data/materials/mat01-lesson";
import {
  type MaterialNewsItem,
  getVerifiedNewsForMaterial,
} from "../../data/news/material-news";
import type { ComputedMaterialProgressSummary } from "../../lib/services/material-progress-store";
import { ConsequenceConceptScreen } from "./screens/consequence-concept-screen";
import { MessageDissectScreen } from "./screens/message-dissect-screen";
import { NewsClippingScreen } from "./screens/news-clipping-screen";
import { PracticeClosingScreen } from "./screens/practice-closing-screen";
import { QuickQuizScreen } from "./screens/quick-quiz-screen";
import { ScenarioChoiceScreen } from "./screens/scenario-choice-screen";
import { SummaryPointsScreen } from "./screens/summary-points-screen";

export function MaterialLessonRunner({
  materialId,
  initialSummary,
  restartFromFirst = false,
  verifiedNewsOverride,
  onSummaryChange,
}: {
  materialId: string;
  initialSummary: ComputedMaterialProgressSummary;
  restartFromFirst?: boolean;
  verifiedNewsOverride?: MaterialNewsItem | null;
  onSummaryChange?: (next: ComputedMaterialProgressSummary) => void;
}) {
  const verifiedNews = useMemo(
    () =>
      verifiedNewsOverride !== undefined
        ? verifiedNewsOverride
        : getVerifiedNewsForMaterial(materialId),
    [materialId, verifiedNewsOverride],
  );

  const steps = useMemo(
    () => buildMat01StepMetas(Boolean(verifiedNews)),
    [verifiedNews],
  );

  const [currentIndex, setCurrentIndex] = useState(() => {
    if (restartFromFirst) return 0;
    return Math.max(0, Math.min(steps.length - 1, initialSummary.lastCardIndex));
  });
  const [summary, setSummary] = useState(initialSummary);
  const [selectedChoiceId, setSelectedChoiceId] =
    useState<LessonBranchOptionId | null>(null);
  const [pointsNotice, setPointsNotice] = useState<string | null>(null);

  const enteredAtRef = useRef<number>(0);

  useEffect(() => {
    enteredAtRef.current = Date.now();
  }, [currentIndex]);

  const activeStep = steps[currentIndex] ?? steps[0]!;
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === steps.length - 1;
  const progressPct = Math.round(((currentIndex + 1) / steps.length) * 100);

  function getDwellMs(): number {
    if (enteredAtRef.current <= 0) return 0;
    return Math.max(0, Date.now() - enteredAtRef.current);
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
        summary?: ComputedMaterialProgressSummary;
      };
    } catch {
      return null;
    }
  }

  async function handlePrev() {
    if (isFirst) return;
    const prevIdx = currentIndex - 1;
    const dwellMs = getDwellMs();
    setCurrentIndex(prevIdx);
    const data = await postProgress({
      action: "checkpoint",
      materialId,
      lastCardIndex: prevIdx,
      cardId: activeStep.id,
      dwellMs,
    });
    applySummary(data?.summary);
  }

  async function handleNextOrComplete() {
    const dwellMs = getDwellMs();

    if (!isLast) {
      const nextIdx = currentIndex + 1;
      const nextStep = steps[nextIdx];
      setCurrentIndex(nextIdx);

      // Jika langkah saat ini atau langkah penutup berikutnya menyelesaikan milestone bagian, catat di server.
      const sectionToComplete =
        activeStep.completesSectionId ??
        (nextStep?.kind === "practice_closing"
          ? nextStep.completesSectionId
          : undefined);

      if (sectionToComplete) {
        const data = await postProgress({
          action: "complete_section",
          materialId,
          sectionId: sectionToComplete,
          nextCardIndex: nextIdx,
          cardId: activeStep.id,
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
          cardId: activeStep.id,
          dwellMs,
        });
        applySummary(data?.summary);
      }
      return;
    }

    // Langkah terakhir (bila status materi belum selesai, pastikan milestone b3 tercatat).
    const data = await postProgress({
      action: "complete_section",
      materialId,
      sectionId: "b3",
      nextCardIndex: currentIndex,
      cardId: activeStep.id,
      dwellMs,
    });
    applySummary(data?.summary);
    if (data?.pointsJustAwarded && data.pointsJustAwarded > 0) {
      setPointsNotice(`+${data.pointsJustAwarded} Poin Detektif tersimpan`);
    }
  }

  async function handleRestart() {
    setCurrentIndex(0);
    setSelectedChoiceId(null);
    setPointsNotice(null);
    const data = await postProgress({
      action: "checkpoint",
      materialId,
      lastCardIndex: 0,
    });
    applySummary(data?.summary);
  }

  return (
    <div data-lesson-runner={materialId} className="space-y-6">
      {/* Penanda progres tipis + judul langkah aktif + posisi Langkah X dari N */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p
            data-active-step-title="true"
            className="text-sm font-semibold text-fg"
          >
            {activeStep.title}
          </p>
          <span
            data-card-progress-text="true"
            className="num-tabular text-xs font-semibold text-fg-muted"
          >
            Langkah {currentIndex + 1} dari {steps.length}
          </span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Progres materi: Langkah ${currentIndex + 1} dari ${steps.length}`}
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

      {/* Konten layar aktif (editorial, tanpa kartu luar berborder) */}
      <div
        data-active-card-id={activeStep.id}
        data-active-card-type={activeStep.kind}
        className="pt-2"
      >
        {activeStep.kind === "news_clipping" && verifiedNews && (
          <NewsClippingScreen item={verifiedNews} />
        )}

        {activeStep.kind === "scenario_choice" && (
          <ScenarioChoiceScreen
            objectiveSentence={
              !verifiedNews ? MAT01_LESSON_FLOW.tujuanSatuKalimat : undefined
            }
            situasi={MAT01_LESSON_FLOW.scenarioChoice.situasi}
            pertanyaan={MAT01_LESSON_FLOW.scenarioChoice.pertanyaan}
            pilihan={MAT01_LESSON_FLOW.scenarioChoice.pilihan}
            selectedId={selectedChoiceId}
            onSelect={setSelectedChoiceId}
          />
        )}

        {activeStep.kind === "consequence_concept" && (
          <ConsequenceConceptScreen
            pilihan={MAT01_LESSON_FLOW.scenarioChoice.pilihan}
            selectedChoiceId={selectedChoiceId}
            defaultChoiceId={MAT01_LESSON_FLOW.consequenceConcept.defaultChoiceId}
            pengantarKonsep={MAT01_LESSON_FLOW.consequenceConcept.pengantarKonsep}
            judulGarisWaktu={MAT01_LESSON_FLOW.consequenceConcept.judulGarisWaktu}
            instruksiGarisWaktu={
              MAT01_LESSON_FLOW.consequenceConcept.instruksiGarisWaktu
            }
            aset={MAT01_LESSON_FLOW.consequenceConcept.aset}
          />
        )}

        {activeStep.kind === "message_dissect" && (
          <MessageDissectScreen
            instruksi={MAT01_LESSON_FLOW.messageDissect.instruksi}
            namaKontak={MAT01_LESSON_FLOW.messageDissect.namaKontak}
            waktuPesan={MAT01_LESSON_FLOW.messageDissect.waktuPesan}
            frasa={MAT01_LESSON_FLOW.messageDissect.frasa}
          />
        )}

        {activeStep.kind === "summary_points" && (
          <SummaryPointsScreen
            pengantar={MAT01_LESSON_FLOW.summaryPoints.pengantar}
            poin={MAT01_LESSON_FLOW.summaryPoints.poin}
          />
        )}

        {activeStep.kind === "quick_quiz" && (
          <QuickQuizScreen
            pengantar={MAT01_LESSON_FLOW.quickQuiz.pengantar}
            soal={MAT01_LESSON_FLOW.quickQuiz.soal}
          />
        )}

        {activeStep.kind === "practice_closing" && (
          <PracticeClosingScreen
            judulPenutup={MAT01_LESSON_FLOW.practiceClosing.judulPenutup}
            ringkasan={MAT01_LESSON_FLOW.practiceClosing.ringkasan}
            labelTombolSimulasi={
              MAT01_LESSON_FLOW.practiceClosing.labelTombolSimulasi
            }
            hrefSimulasi={MAT01_LESSON_FLOW.practiceClosing.hrefSimulasi}
            pointsEarned={summary.pointsEarned}
            onRestart={() => void handleRestart()}
          />
        )}
      </div>

      {/* Navigasi bawah (disembunyikan tombol Lanjut di layar penutup yang sudah punya aksi utama) */}
      <div className="flex items-center justify-between gap-3 border-t border-line pt-5">
        <button
          type="button"
          data-deck-prev-btn="true"
          disabled={isFirst}
          onClick={() => void handlePrev()}
          className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-fg-muted transition-colors hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Sebelumnya</span>
        </button>

        {!isLast ? (
          <Button
            variant="primary"
            size="lg"
            data-deck-next-btn="true"
            onClick={() => void handleNextOrComplete()}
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
            onClick={() => void handleNextOrComplete()}
            className="min-h-12 rounded-xl px-6 text-sm shadow-none sm:text-base"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Tandai selesai</span>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
