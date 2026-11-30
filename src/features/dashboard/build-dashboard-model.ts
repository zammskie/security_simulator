import type { EduAttemptRecord } from "../../lib/services/edu-attempt-store";
import type {
  ScenarioId,
  StudentAssessmentHistoryView,
  StudentMaterialState,
  StudentProgress,
  StudentTaskOverviewItem,
  StudentTaskOverviewStatus,
} from "../../types";
import {
  type DerivedDetectiveRank,
  deriveDetectiveRank,
} from "../progress/detective-level-card";
import { resolveScenarioCatalogCardView } from "../scenarios/scenario-card-view";

export type NextStep =
  | {
      kind: "teacher_task";
      sessionId: string;
      title: string;
      closesAt: string;
      inProgress: boolean;
      href: string;
    }
  | {
      kind: "resume_chat";
      scenarioId: ScenarioId;
      neutralName: string;
      turnCount: number;
      href: string;
    }
  | {
      kind: "start_here";
      materialTitle: string;
      materialHref: string;
      simulationName: string;
      simulationHref: string;
    }
  | {
      kind: "resume_material";
      materialId: string;
      title: string;
      sectionLabel: string;
      started: boolean;
      href: string;
    }
  | {
      kind: "try_simulation";
      scenarioId: ScenarioId;
      neutralName: string;
      href: string;
    }
  | {
      kind: "all_done";
      summary: string;
      href: string;
    };

export interface DashboardTaskRow {
  sessionId: string;
  title: string;
  status: StudentTaskOverviewStatus;
  statusLabel: string;
  closesAt: string;
  href: string;
}

export interface DashboardHistoryRow {
  id: string;
  kind: "edu" | "assessment";
  title: string;
  resultLabel: string;
  tone: "safe" | "danger" | "warn" | "neutral";
  whenIso: string;
}

export interface DashboardStats {
  simulationsDone: number;
  simulationsTotal: number;
  materialsRead: number;
  materialsTotal: number;
  redFlagsFound: number;
}

export interface DashboardModel {
  nextStep: NextStep;
  isNewStudent: boolean;
  rank: DerivedDetectiveRank;
  stats: DashboardStats;
  tasks: DashboardTaskRow[];
  history: DashboardHistoryRow[];
}

export interface DashboardInput {
  progress: StudentProgress;
  eduAttempts: EduAttemptRecord[];
  taskOverview: StudentTaskOverviewItem[];
  assessmentHistory: StudentAssessmentHistoryView[];
}

export const TASK_STATUS_LABEL: Record<StudentTaskOverviewStatus, string> = {
  not_started: "Belum dikerjakan",
  in_progress: "Sedang dikerjakan",
  submitted: "Sudah dikirim",
  closed: "Ditutup",
};

function materialStatus(item: StudentMaterialState): "belum" | "sedang" | "selesai" {
  if (item.status === "selesai" || Boolean(item.readAt)) return "selesai";
  if (item.status === "sedang") return "sedang";
  return "belum";
}

function simulateHref(scenarioId: ScenarioId): string {
  return `/student/scenarios/${scenarioId}/simulate`;
}

function sectionLabelOf(item: StudentMaterialState): string {
  const total = Math.max(1, item.totalSectionCount ?? 1);
  const active = Math.min(total, (item.completedSectionCount ?? 0) + 1);
  return `Bagian ${active} dari ${total}`;
}

/**
 * Menyusun model Beranda siswa dari data nyata (tanpa angka contoh).
 * Prioritas "Langkah berikutnya": (1) tugas guru, (2) percakapan belum selesai,
 * (3) materi belum/sedang dibaca, (4) simulasi belum dicoba, (5) semua selesai.
 * Siswa yang benar-benar baru melihat kartu "Mulai dari sini" (setelah poin 1 dan 2).
 */
export function buildDashboardModel(input: DashboardInput): DashboardModel {
  const { progress, eduAttempts, taskOverview, assessmentHistory } = input;

  const playable = progress.scenarios.filter(
    (s) => s.scenario.developmentStatus !== "PLANNED",
  );
  const neutralNameOf = (id: ScenarioId): string => {
    const entry = progress.scenarios.find((s) => s.scenario.id === id);
    return entry
      ? resolveScenarioCatalogCardView(entry, null).cardTitle
      : "Pesan masuk baru";
  };

  const rank = deriveDetectiveRank(progress);
  const materialsRead = progress.materials.filter(
    (m) => materialStatus(m) === "selesai",
  ).length;

  const stats: DashboardStats = {
    simulationsDone: playable.filter((s) => s.status === "selesai").length,
    simulationsTotal: playable.length,
    materialsRead,
    materialsTotal: progress.materials.length,
    redFlagsFound: rank.totalEvidenceFound,
  };

  const tasks: DashboardTaskRow[] = taskOverview.map((t) => ({
    sessionId: t.sessionId,
    title: t.title,
    status: t.status,
    statusLabel: TASK_STATUS_LABEL[t.status],
    closesAt: t.closesAt,
    href:
      t.status === "not_started" || t.status === "in_progress"
        ? `${simulateHref(t.scenarioId)}?sessionId=${encodeURIComponent(t.sessionId)}`
        : "/student/progress",
  }));

  const historyRows: DashboardHistoryRow[] = [
    ...eduAttempts
      .filter((a) => a.status !== "in_progress")
      .map<DashboardHistoryRow>((a) => ({
        id: a.id,
        kind: "edu",
        title: neutralNameOf(a.scenarioId),
        resultLabel:
          a.status === "completed"
            ? a.outcome === "terjebak"
              ? "Terjebak"
              : "Aman"
            : "Dihentikan",
        tone:
          a.status === "completed"
            ? a.outcome === "terjebak"
              ? "danger"
              : "safe"
            : "neutral",
        whenIso: a.endedAt ?? a.startedAt,
      })),
    ...assessmentHistory
      .filter((h) => h.status !== "in_progress")
      .map<DashboardHistoryRow>((h) => ({
        id: h.attemptId,
        kind: "assessment",
        title: h.sessionTitle,
        resultLabel:
          h.resultsReleased && h.releasedResult
            ? `Skor ${h.releasedResult.scoreTotal}/100`
            : "Menunggu penilaian guru",
        tone: h.resultsReleased && h.releasedResult ? "safe" : "warn",
        whenIso: h.endedAt ?? h.startedAt,
      })),
  ]
    .sort((a, b) => Date.parse(b.whenIso) - Date.parse(a.whenIso))
    .slice(0, 3);

  const hasMaterialActivity = progress.materials.some(
    (m) => materialStatus(m) !== "belum",
  );
  const isNewStudent =
    eduAttempts.length === 0 &&
    !hasMaterialActivity &&
    taskOverview.length === 0 &&
    assessmentHistory.length === 0;

  return {
    nextStep: resolveNextStep({
      progress,
      eduAttempts,
      taskOverview,
      playable: playable.map((s) => s.scenario.id),
      isNewStudent,
      neutralNameOf,
      stats,
    }),
    isNewStudent,
    rank,
    stats,
    tasks,
    history: historyRows,
  };
}

function resolveNextStep(args: {
  progress: StudentProgress;
  eduAttempts: EduAttemptRecord[];
  taskOverview: StudentTaskOverviewItem[];
  playable: ScenarioId[];
  isNewStudent: boolean;
  neutralNameOf: (id: ScenarioId) => string;
  stats: DashboardStats;
}): NextStep {
  const { progress, eduAttempts, taskOverview, playable, neutralNameOf, stats } =
    args;

  // 1. Tugas dari guru yang sedang dibuka dan belum selesai dikerjakan
  const activeTask = taskOverview.find(
    (t) => t.status === "not_started" || t.status === "in_progress",
  );
  if (activeTask) {
    return {
      kind: "teacher_task",
      sessionId: activeTask.sessionId,
      title: activeTask.title,
      closesAt: activeTask.closesAt,
      inProgress: activeTask.status === "in_progress",
      href: `${simulateHref(activeTask.scenarioId)}?sessionId=${encodeURIComponent(activeTask.sessionId)}`,
    };
  }

  // 2. Percakapan simulasi yang belum selesai
  const running = eduAttempts.find((a) => a.status === "in_progress");
  if (running && playable.includes(running.scenarioId)) {
    return {
      kind: "resume_chat",
      scenarioId: running.scenarioId,
      neutralName: neutralNameOf(running.scenarioId),
      turnCount: running.turnCount,
      href: simulateHref(running.scenarioId),
    };
  }

  const firstPlayable = playable[0];

  // Siswa baru: satu materi pendek dan satu simulasi
  const firstMaterial = progress.materials[0];
  if (args.isNewStudent && firstMaterial && firstPlayable) {
    return {
      kind: "start_here",
      materialTitle: firstMaterial.material.title,
      materialHref: `/student/materials/${firstMaterial.material.id}`,
      simulationName: neutralNameOf(firstPlayable),
      simulationHref: simulateHref(firstPlayable),
    };
  }

  // 3. Materi yang belum atau sedang dibaca
  const pendingMaterial =
    progress.materials.find((m) => materialStatus(m) === "sedang") ??
    progress.materials.find((m) => materialStatus(m) === "belum");
  if (pendingMaterial) {
    return {
      kind: "resume_material",
      materialId: pendingMaterial.material.id,
      title: pendingMaterial.material.title,
      sectionLabel: sectionLabelOf(pendingMaterial),
      started: materialStatus(pendingMaterial) === "sedang",
      href: `/student/materials/${pendingMaterial.material.id}`,
    };
  }

  // 4. Simulasi yang belum dicoba
  const nextScenario = progress.scenarios.find(
    (s) =>
      playable.includes(s.scenario.id) && s.status !== "selesai",
  );
  if (nextScenario) {
    return {
      kind: "try_simulation",
      scenarioId: nextScenario.scenario.id,
      neutralName: neutralNameOf(nextScenario.scenario.id),
      href: simulateHref(nextScenario.scenario.id),
    };
  }

  // 5. Semua selesai
  return {
    kind: "all_done",
    summary: `${stats.simulationsDone} simulasi dan ${stats.materialsRead} materi sudah kamu selesaikan.`,
    href: firstPlayable ? simulateHref(firstPlayable) : "/student/scenarios",
  };
}
