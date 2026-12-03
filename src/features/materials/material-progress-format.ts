import type { MaterialReadingStatus, StudentMaterialState } from "../../types";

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

/**
 * Memilih materi berstatus "sedang" yang TERAKHIR DIBUKA (berdasarkan lastOpenedAt terbaru,
 * bukan urutan daftar). Bila belum ada lastOpenedAt, jatuh ke materi "sedang" pertama.
 */
export function pickMostRecentlyOpenedActiveMaterial(
  items: readonly StudentMaterialState[],
): StudentMaterialState | null {
  const activeItems = items.filter(
    (item) => deriveMaterialStepProgress(item).status === "sedang",
  );
  if (activeItems.length === 0) return null;

  let best = activeItems[0]!;
  let bestMs = Date.parse(best.lastOpenedAt ?? "");
  if (!Number.isFinite(bestMs)) bestMs = -1;

  for (let i = 1; i < activeItems.length; i += 1) {
    const candidate = activeItems[i]!;
    const ms = Date.parse(candidate.lastOpenedAt ?? "");
    if (Number.isFinite(ms) && ms > bestMs) {
      best = candidate;
      bestMs = ms;
    }
  }
  return best;
}
