import type { MaterialReadingStatus } from "../../types";

export interface MaterialStepProgressInput {
  status?: MaterialReadingStatus;
  readAt?: string;
  lastCardIndex?: number;
  totalCardCount?: number;
}

export interface MaterialStepProgressView {
  status: MaterialReadingStatus;
  activeStep: number;
  totalSteps: number;
  statusText: string;
  progressPct: number;
}

/**
 * Satu sumber kebenaran tampilan progres untuk seluruh area Materi:
 * banner "Lanjutkan belajar", daftar vertikal materi, dan layar belajar dalam.
 */
export function deriveMaterialStepProgress(
  input: MaterialStepProgressInput,
): MaterialStepProgressView {
  const status: MaterialReadingStatus =
    input.status === "selesai" || Boolean(input.readAt)
      ? "selesai"
      : input.status === "sedang"
        ? "sedang"
        : "belum";

  const totalSteps = Math.max(1, input.totalCardCount ?? 6);
  const clampedIndex = Math.max(
    0,
    Math.min(totalSteps - 1, input.lastCardIndex ?? 0),
  );
  const activeStep = clampedIndex + 1;

  if (status === "selesai") {
    return {
      status,
      activeStep: totalSteps,
      totalSteps,
      statusText: "Selesai",
      progressPct: 100,
    };
  }

  if (status === "sedang") {
    return {
      status,
      activeStep,
      totalSteps,
      statusText: `Langkah ${activeStep} dari ${totalSteps}`,
      progressPct: Math.round((activeStep / totalSteps) * 100),
    };
  }

  return {
    status: "belum",
    activeStep: 1,
    totalSteps,
    statusText: "Belum mulai",
    progressPct: 0,
  };
}
