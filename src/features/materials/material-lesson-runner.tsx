"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "../../components/ui";
import {
  MAT01_LESSON_FLOW,
  type LessonBranchOptionId,
  buildMaterialStepMetas,
} from "../../data/materials/mat01-lesson";
import { getMaterialLessonFlow } from "../../data/materials/lessons-part-3";
import {
  type MaterialNewsItem,
  getVerifiedNewsForMaterial,
} from "../../data/news/material-news";
import { cn } from "../../lib/cn";
import type { ComputedMaterialProgressSummary } from "../../lib/services/material-progress-store";
import { SegmentedStepBar } from "./components/segmented-step-bar";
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
  const lessonFlow = useMemo(
    () => getMaterialLessonFlow(materialId) ?? MAT01_LESSON_FLOW,
    [materialId],
  );

  const verifiedNews = useMemo(
    () =>
      verifiedNewsOverride !== undefined
        ? verifiedNewsOverride
        : getVerifiedNewsForMaterial(materialId),
    [materialId, verifiedNewsOverride],
  );

  const steps = useMemo(
    () => buildMaterialStepMetas(materialId, Boolean(verifiedNews), lessonFlow),
    [materialId, verifiedNews, lessonFlow],
  );

  const initialIdx = restartFromFirst
    ? 0
    : Math.max(0, Math.min(steps.length - 1, initialSummary.lastCardIndex));

  const [currentIndex, setCurrentIndex] = useState(initialIdx);
  const [maxVisitedIndex, setMaxVisitedIndex] = useState(() =>
    initialSummary.status === "selesai" ? steps.length - 1 : initialIdx,
  );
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
  const isTwoColumnStep = activeStep.kind === "scenario_choice";
  const needsChoiceBeforeNext =
    activeStep.kind === "scenario_choice" && selectedChoiceId === null;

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

  async function handleSelectVisitedStep(targetIdx: number) {
    if (targetIdx < 0 || targetIdx > maxVisitedIndex || targetIdx === currentIndex) {
      return;
    }
    const dwellMs = getDwellMs();
    setCurrentIndex(targetIdx);
    const data = await postProgress({
      action: "checkpoint",
      materialId,
      lastCardIndex: targetIdx,
      cardId: activeStep.id,
      dwellMs,
    });
    applySummary(data?.summary);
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
    if (needsChoiceBeforeNext) return;
    const dwellMs = getDwellMs();

    if (!isLast) {
      const nextIdx = currentIndex + 1;
      const nextStep = steps[nextIdx];
      setCurrentIndex(nextIdx);
      setMaxVisitedIndex((prev) => Math.max(prev, nextIdx));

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
    <div data-lesson-runner={materialId} className="space-y-4">
      <SegmentedStepBar
        steps={steps}
        currentIndex={currentIndex}
        maxVisitedIndex={maxVisitedIndex}
        onSelectStep={(idx) => void handleSelectVisitedStep(idx)}
      />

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

      {/* Konten layar aktif: lebar 2 kolom untuk Pilihan, maks 680px editorial untuk layar lain */}
      <div
        data-active-card-id={activeStep.id}
        data-active-card-type={activeStep.kind}
        className={cn("pt-1", !isTwoColumnStep && "max-w-[680px]")}
      >
        {activeStep.kind === "news_clipping" && verifiedNews && (
          <NewsClippingScreen item={verifiedNews} />
        )}

        {activeStep.kind === "scenario_choice" && (
          <ScenarioChoiceScreen
            pengantarAdegan={lessonFlow.scenarioChoice.pengantarAdegan}
            namaKontak={lessonFlow.scenarioChoice.namaKontak}
            gelembung={lessonFlow.scenarioChoice.gelembung}
            pertanyaan={lessonFlow.scenarioChoice.pertanyaan}
            pertanyaanJedaDulu={lessonFlow.scenarioChoice.pertanyaanJedaDulu}
            pilihan={lessonFlow.scenarioChoice.pilihan}
            selectedId={selectedChoiceId}
            onSelect={setSelectedChoiceId}
          />
        )}

        {activeStep.kind === "consequence_concept" && (
          <ConsequenceConceptScreen
            pilihan={lessonFlow.scenarioChoice.pilihan}
            selectedChoiceId={selectedChoiceId}
            defaultChoiceId={lessonFlow.consequenceConcept.defaultChoiceId}
            pengantarKonsep={lessonFlow.consequenceConcept.pengantarKonsep}
            judulGarisWaktu={lessonFlow.consequenceConcept.judulGarisWaktu}
            instruksiGarisWaktu={
              lessonFlow.consequenceConcept.instruksiGarisWaktu
            }
            aset={lessonFlow.consequenceConcept.aset}
          />
        )}

        {activeStep.kind === "message_dissect" && (
          <MessageDissectScreen
            instruksi={lessonFlow.messageDissect.instruksi}
            namaKontak={lessonFlow.messageDissect.namaKontak}
            waktuPesan={lessonFlow.messageDissect.waktuPesan}
            frasa={lessonFlow.messageDissect.frasa}
          />
        )}

        {activeStep.kind === "summary_points" && (
          <SummaryPointsScreen
            pengantar={lessonFlow.summaryPoints.pengantar}
            poin={lessonFlow.summaryPoints.poin}
          />
        )}

        {activeStep.kind === "quick_quiz" && (
          <QuickQuizScreen
            pengantar={lessonFlow.quickQuiz.pengantar}
            soal={lessonFlow.quickQuiz.soal}
          />
        )}

        {activeStep.kind === "practice_closing" && (
          <PracticeClosingScreen
            judulPenutup={lessonFlow.practiceClosing.judulPenutup}
            ringkasan={lessonFlow.practiceClosing.ringkasan}
            yangSudahDipelajari={lessonFlow.practiceClosing.yangSudahDipelajari}
            labelTombolSimulasi={lessonFlow.practiceClosing.labelTombolSimulasi}
            hrefSimulasi={lessonFlow.practiceClosing.hrefSimulasi}
            pointsEarned={summary.pointsEarned}
            onRestart={() => void handleRestart()}
          />
        )}
      </div>

      {/* Navigasi bawah */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4",
          !isTwoColumnStep && "max-w-[680px]",
        )}
      >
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
          <div className="flex items-center gap-3">
            {needsChoiceBeforeNext && (
              <span className="hidden text-xs text-fg-muted sm:inline">
                Pilih salah satu tindakan untuk lanjut
              </span>
            )}
            <Button
              variant="primary"
              size="md"
              data-deck-next-btn="true"
              disabled={needsChoiceBeforeNext}
              onClick={() => void handleNextOrComplete()}
              className="min-h-11 rounded-xl px-5 text-sm shadow-none sm:text-base"
            >
              <span>Lanjut</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        ) : summary.status !== "selesai" ? (
          <Button
            variant="primary"
            size="md"
            data-deck-next-btn="true"
            onClick={() => void handleNextOrComplete()}
            className="min-h-11 rounded-xl px-5 text-sm shadow-none sm:text-base"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Tandai selesai</span>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
