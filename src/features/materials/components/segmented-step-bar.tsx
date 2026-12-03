"use client";

import { cn } from "../../../lib/cn";

export interface SegmentedStepItem {
  id: string;
  title: string;
}

/**
 * Penanda progres bersegmen (satu segmen per layar).
 * Segmen yang sudah dilewati bisa diklik untuk meninjau; segmen belum dilewati nonaktif.
 * Target sentuh tiap segmen memenuhi min-h-11 (44px) dengan batang visual ramping 6px.
 */
export function SegmentedStepBar({
  steps,
  currentIndex,
  maxVisitedIndex,
  onSelectStep,
}: {
  steps: SegmentedStepItem[];
  currentIndex: number;
  maxVisitedIndex: number;
  onSelectStep: (index: number) => void;
}) {
  const activeStep = steps[currentIndex] ?? steps[0]!;

  return (
    <div data-segmented-step-bar="true" className="space-y-1">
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

      <nav
        aria-label="Progres langkah materi"
        className="grid gap-1.5"
        style={{
          gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))`,
        }}
      >
        {steps.map((step, idx) => {
          const isCurrent = idx === currentIndex;
          const isPassed = idx <= maxVisitedIndex && !isCurrent;
          const isLocked = idx > maxVisitedIndex;

          return (
            <button
              key={step.id}
              type="button"
              disabled={isLocked || isCurrent}
              aria-current={isCurrent ? "step" : undefined}
              aria-label={
                isCurrent
                  ? `Langkah ${idx + 1}: ${step.title} (sedang dibuka)`
                  : isPassed
                    ? `Tinjau langkah ${idx + 1}: ${step.title}`
                    : `Langkah ${idx + 1}: ${step.title} (belum dilewati)`
              }
              onClick={() => {
                if (isPassed) onSelectStep(idx);
              }}
              className={cn(
                "group flex min-h-11 w-full items-center focus-visible:rounded-md",
                isPassed ? "cursor-pointer" : "cursor-default",
              )}
            >
              <span
                data-segment-state={
                  isCurrent ? "active" : isPassed ? "passed" : "upcoming"
                }
                className={cn(
                  "block h-1.5 w-full rounded-full transition-colors",
                  isCurrent && "bg-brand",
                  isPassed && "bg-brand/45 group-hover:bg-brand",
                  isLocked && "bg-surface-2",
                )}
              />
            </button>
          );
        })}
      </nav>
    </div>
  );
}
