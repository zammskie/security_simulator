import type {
  EndingClassification,
  InteractionEventType,
  MaterialSummary,
  Outcome,
  ScenarioId,
  ScenarioSummary,
} from "./content";
import type { SimulatedPermissionType } from "../features/simulator/modules/types";
import type { ClassGroup, Student } from "./user";

export type AttemptStatus = "selesai" | "berjalan" | "ditinggalkan";

export type ScenarioProgressStatus = "belum" | "berjalan" | "selesai";

export interface InteractionEvent {
  id: string;
  at: string;
  type: InteractionEventType;
  label: string;
  permission?: SimulatedPermissionType;
}

/** Rekaman mentah satu sesi simulasi (bentuk penyimpanan). */
export interface SimulationAttempt {
  id: string;
  studentId: string;
  scenarioId: ScenarioId;
  status: AttemptStatus;
  startedAt: string;
  endedAt?: string;
  currentStage: number;
  endingId?: string;
  messageCount: number;
  evidenceInspected: number;
  /**
   * Daftar izin sensitif yang pernah diberikan selama sesi (tetap tercatat meskipun kemudian dicabut).
   */
  historicalPermissionsGranted?: SimulatedPermissionType[];
  events: InteractionEvent[];
}

/** Sesi yang sudah diperkaya untuk tampilan. */
export interface AttemptView {
  id: string;
  status: AttemptStatus;
  startedAt: string;
  endedAt?: string;
  currentStage: number;
  stageCount: number;
  messageCount: number;
  evidenceInspected: number;
  evidenceTotal: number;
  historicalPermissionsGranted: SimulatedPermissionType[];
  scenario: ScenarioSummary;
  events: InteractionEvent[];
  /** Hanya terisi bila status `selesai`. */
  ending?: {
    id: string;
    title: string;
    outcome: Outcome;
    classification: EndingClassification;
  };
  /** Hanya terisi bila status `selesai` — Coach Note tidak boleh muncul sebelum simulasi berakhir. */
  coachNote?: string;
}

export interface MaterialRead {
  studentId: string;
  materialId: string;
  readAt: string;
}

export interface StudentScenarioState {
  scenario: ScenarioSummary;
  status: ScenarioProgressStatus;
  attemptCount: number;
  latestAttempt?: AttemptView;
  latestOutcome?: Outcome;
  latestClassification?: EndingClassification;
}

export type MaterialReadingStatus = "belum" | "sedang" | "selesai";

export interface StudentMaterialState {
  material: MaterialSummary;
  readAt?: string;
  status?: MaterialReadingStatus;
  completedSectionIds?: string[];
  completedSectionCount?: number;
  totalSectionCount?: number;
  lastCardIndex?: number;
  totalCardCount?: number;
  pointsEarned?: number;
  lastOpenedAt?: string;
}

export interface StudentProgress {
  student: Student;
  /** Penanda eksplisit bahwa rekaman ini berasal dari dataset pratinjau pengembangan (mock). */
  isSampleData: boolean;
  scenarios: StudentScenarioState[];
  completedScenarios: StudentScenarioState[];
  incompleteScenarios: StudentScenarioState[];
  materials: StudentMaterialState[];
  attempts: AttemptView[];
  completedScenarioCount: number;
  blueprintReadyScenarioCount: number;
  materialsReadCount: number;
  /** Total Poin Detektif yang berasal dari materi interaktif (dihitung murni di server). */
  materialPointsTotal?: number;
  lastActivityAt?: string;
}

export interface Assignment {
  id: string;
  classId: string;
  title: string;
  instruction: string;
  dueAt: string;
  target: { kind: "scenario"; id: ScenarioId } | { kind: "material"; id: string };
}

export interface AssignmentView extends Assignment {
  targetTitle: string;
  targetHref: string;
  done: boolean;
}

export type OutcomeCounts = Record<Outcome, number>;

export interface ScenarioClassStat {
  scenario: ScenarioSummary;
  completedStudents: number;
  inProgressStudents: number;
  outcomes: OutcomeCounts;
}

export interface AttentionItem {
  student: Student;
  scenario: ScenarioSummary;
  endingTitle: string;
  outcome: Outcome;
  at: string;
}

export interface ActivityItem {
  student: Student;
  attempt: AttemptView;
}

export interface ClassOverview {
  classGroup: ClassGroup;
  studentCount: number;
  activeLast7Days: number;
  completedSessions: number;
  publishedScenarioCount: number;
  totalScenarioCount: number;
  scenarioStats: ScenarioClassStat[];
  attention: AttentionItem[];
  recentActivity: ActivityItem[];
}

export interface StudentSummary {
  student: Student;
  completedScenarioCount: number;
  inProgressCount: number;
  materialsReadCount: number;
  latestOutcome?: Outcome;
  lastActivityAt?: string;
  needsAttention: boolean;
  scenarioTrail: {
    scenarioCode: ScenarioId;
    status: ScenarioProgressStatus;
    outcome?: Outcome;
  }[];
}
