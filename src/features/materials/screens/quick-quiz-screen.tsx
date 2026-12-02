"use client";

import { useState } from "react";
import type { LessonQuizQuestion } from "../../../data/materials/mat01-lesson";
import { cn } from "../../../lib/cn";

/**
 * Layar Kuis Kilat 3 soal satu per satu, umpan balik langsung tanpa hukuman salah.
 */
export function QuickQuizScreen({
  pengantar,
  soal,
}: {
  pengantar: string;
  soal: LessonQuizQuestion[];
}) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const current = soal[questionIndex] ?? soal[0]!;
  const pickedId = answers[current.id] ?? null;
  const isAnswered = pickedId !== null;
  const isCorrect = pickedId === current.jawabanBenarId;
  const hasNextQuestion = questionIndex < soal.length - 1;

  function selectAnswer(optionId: string) {
    setAnswers((prev) => ({ ...prev, [current.id]: optionId }));
  }

  function clearCurrentAnswer() {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[current.id];
      return next;
    });
  }

  return (
    <section data-materi-screen="quick_quiz" className="space-y-6">
      <div className="space-y-1">
        <p className="num-tabular text-sm font-semibold text-brand">
          Soal {questionIndex + 1} dari {soal.length}
        </p>
        <p className="text-sm text-fg-muted">{pengantar}</p>
      </div>

      <h2 className="font-display text-xl leading-snug font-bold text-fg">
        {current.pertanyaan}
      </h2>

      <div className="space-y-3">
        {current.pilihan.map((opt, idx) => {
          const isPicked = pickedId === opt.id;
          const isKey = opt.id === current.jawabanBenarId;
          const letter = String.fromCharCode(65 + idx);

          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isPicked}
              onClick={() => selectAnswer(opt.id)}
              className={cn(
                "flex min-h-12 w-full cursor-pointer items-start gap-3.5 rounded-xl border px-4 py-3.5 text-left text-base leading-relaxed transition-colors",
                !isAnswered &&
                  "border-line bg-surface text-fg hover:border-brand",
                isAnswered &&
                  isPicked &&
                  isKey &&
                  "border-safe bg-safe-soft/70 text-fg font-medium",
                isAnswered &&
                  isPicked &&
                  !isKey &&
                  "border-warn bg-warn-soft/70 text-fg font-medium",
                isAnswered &&
                  !isPicked &&
                  isKey &&
                  "border-safe/60 bg-safe-soft/35 text-fg",
                isAnswered &&
                  !isPicked &&
                  !isKey &&
                  "border-line bg-surface/60 text-fg-muted",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "num-tabular mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                  isPicked
                    ? "bg-brand text-brand-ink"
                    : "bg-surface-2 text-fg-muted",
                )}
              >
                {letter}
              </span>
              <span>{opt.teks}</span>
            </button>
          );
        })}
      </div>

      {isAnswered && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "space-y-3 border-l-2 pl-4",
            isCorrect ? "border-safe" : "border-warn",
          )}
        >
          <p
            className={cn(
              "text-sm font-bold",
              isCorrect ? "text-safe" : "text-warn-fg",
            )}
          >
            {isCorrect
              ? "Tepat sekali."
              : "Belum tepat, tidak mengurangi poin."}
          </p>
          <p className="max-w-[60ch] text-base leading-relaxed text-fg">
            {current.penjelasan}
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-1">
            {!isCorrect && (
              <button
                type="button"
                onClick={clearCurrentAnswer}
                className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-fg-muted hover:text-brand"
              >
                Coba jawab lagi
              </button>
            )}
            {hasNextQuestion && (
              <button
                type="button"
                onClick={() => setQuestionIndex((prev) => prev + 1)}
                className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-brand hover:underline"
              >
                Lanjut ke soal {questionIndex + 2} dari {soal.length}
              </button>
            )}
          </div>
        </div>
      )}

      {soal.length > 1 && (
        <div className="flex items-center gap-3 pt-1 text-xs text-fg-muted">
          {soal.map((q, idx) => (
            <button
              key={q.id}
              type="button"
              onClick={() => setQuestionIndex(idx)}
              aria-current={idx === questionIndex ? "step" : undefined}
              className={cn(
                "min-h-11 cursor-pointer px-1 font-semibold",
                idx === questionIndex
                  ? "text-brand underline underline-offset-4"
                  : "text-fg-muted hover:text-fg",
              )}
            >
              Soal {idx + 1}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
