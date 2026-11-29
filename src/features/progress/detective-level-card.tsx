import { Search } from "lucide-react";
import { SurfaceCard } from "../../components/ui";
import type { StudentProgress } from "../../types";

export interface DerivedDetectiveRank {
  level: number;
  points: number;
  nextLevelPoints: number;
  progressPct: number;
  totalEvidenceFound: number;
}

/**
 * Menghitung level & poin gamifikasi ringan murni dari capaian nyata pada `StudentProgress`
 * tanpa membuat angka acak/palsu dan tanpa mengubah rumus skor simulasi.
 */
export function deriveDetectiveRank(
  progress: StudentProgress,
): DerivedDetectiveRank {
  const materialPts =
    typeof progress.materialPointsTotal === "number"
      ? progress.materialPointsTotal
      : progress.materialsReadCount * 20;
  const completedScenarioPts = progress.completedScenarioCount * 60;
  const totalEvidenceFound = progress.attempts.reduce(
    (sum, att) => sum + att.evidenceInspected,
    0,
  );
  const evidencePts = totalEvidenceFound * 10;

  const points = materialPts + completedScenarioPts + evidencePts;
  const level = Math.max(1, Math.floor(points / 100) + 1);
  const levelFloor = (level - 1) * 100;
  const nextLevelPoints = level * 100;
  const inLevelPct = Math.min(
    100,
    Math.max(8, Math.round(((points - levelFloor) / 100) * 100)),
  );

  return {
    level,
    points,
    nextLevelPoints,
    progressPct: inLevelPct,
    totalEvidenceFound,
  };
}

export function DetectiveLevelBanner({
  progress,
}: {
  progress: StudentProgress;
}) {
  const rank = deriveDetectiveRank(progress);

  return (
    <SurfaceCard variant="navy" className="space-y-3.5">
      <div className="flex items-center gap-3.5">
        <span
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink"
        >
          <Search className="h-5 w-5 stroke-[2.4]" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-white sm:text-xl">
              Detektif Level {rank.level}
            </h2>
            {progress.isSampleData && (
              <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] font-medium text-white/80">
                Data pratinjau
              </span>
            )}
          </div>
          <p className="num-tabular mt-0.5 text-xs text-white/80 sm:text-sm">
            {rank.points} dari {rank.nextLevelPoints} poin menuju Level{" "}
            {rank.level + 1}
          </p>
        </div>
      </div>

      <div
        role="progressbar"
        aria-valuenow={rank.points}
        aria-valuemin={0}
        aria-valuemax={rank.nextLevelPoints}
        aria-label={`Progres Detektif Level ${rank.level}`}
        className="h-2.5 w-full overflow-hidden rounded-full bg-white/15"
      >
        <div
          className="h-full rounded-full bg-accent transition-all duration-300"
          style={{ width: `${rank.progressPct}%` }}
        />
      </div>
    </SurfaceCard>
  );
}
