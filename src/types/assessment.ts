import type { SimIntentCategory, SimNodeCode } from "../features/sim/nodes";
import type { ScenarioId } from "../features/simulator/engine/types";
import type {
  ChatMessageRecord,
  SimulatorSessionState,
} from "../features/simulator/contracts/engine-contracts";
import type { StudentDisplayMessage } from "../features/simulator/runtime/student-conversation-http";
import type {
  SanitizedCallLogSummary,
  StoredCallLogRecord,
} from "../lib/services/simulator-debug-store";

export type AssessmentSessionLabel = "pretest" | "posttest" | "latihan nilai";

export type AssessmentSessionStatus =
  | "scheduled"
  | "open"
  | "closed"
  | "archived";

export type AssessmentAttemptRecordStatus =
  | "in_progress"
  | "submitted"
  | "auto_closed";

export type StudentTaskAttemptStatus =
  | "not_started"
  | "in_progress"
  | "submitted";

export interface AssessmentSessionRecord {
  id: string;
  createdBy: string;
  scenarioId: ScenarioId;
  className: string;
  title: string;
  label: AssessmentSessionLabel | null;
  opensAt: string;
  closesAt: string;
  resultsReleased: boolean;
  status: AssessmentSessionStatus;
  closedEarlyAt?: string;
  createdAt: string;
}

export interface AssessmentTurnIntentEntry {
  turn: number;
  fromNode: SimNodeCode;
  nextNode: SimNodeCode;
  intent: SimIntentCategory;
  studentText: string;
  scammerReply: string;
  at: string;
}

/**
 * Evaluasi rahasia percobaan asesmen (setara tabel `simulation_attempt_results`).
 * DILARANG dikirim ke siswa selama `resultsReleased === false`.
 */
export interface AssessmentSecretEvaluation {
  attemptId: string;
  scoreTotal: number;
  scoreResponse: number;
  scoreForensic: number;
  scoreEfficiency: number;
  scorePenalty: number;
  hasCompromised: boolean;
  finalNode: SimNodeCode;
  initialWallet: number;
  finalWallet: number;
  turnCount: number;
  inspectedClues: ("profile" | "link" | "file")[];
  turnIntents: AssessmentTurnIntentEntry[];
  coachSummary: string;
  teacherNote: string | null;
  teacherNoteUpdatedAt: string | null;
}

export interface AssessmentAttemptRecord {
  id: string;
  studentId: string;
  scenarioId: ScenarioId;
  mode: "exam";
  assessmentSessionId: string;
  isTeacherPreview: false;
  status: AssessmentAttemptRecordStatus;
  startedAt: string;
  endedAt?: string;
  currentNode: SimNodeCode;
  turnCount: number;
  offCount: number;
  penalty: boolean;
  compromised: boolean;
  panic: number;
  initialWallet: number;
  currentWallet: number;
  inspectedClues: ("profile" | "link" | "file")[];
  turnIntents: AssessmentTurnIntentEntry[];
  /** Transkrip lengkap panggilan telepon + voice_source khusus guru/penelitian. */
  callLogs?: StoredCallLogRecord[];
  /** State percakapan engine disimpan di server agar refresh halaman melanjutkan percakapan utuh. */
  engineSessionState: SimulatorSessionState;
}

export type StudentTaskOverviewStatus =
  | "not_started"
  | "in_progress"
  | "submitted"
  | "closed";

/** Satu baris daftar "Tugas dari guru" di Beranda siswa (termasuk yang sudah ditutup). */
export interface StudentTaskOverviewItem {
  sessionId: string;
  title: string;
  label: AssessmentSessionLabel | null;
  scenarioId: ScenarioId;
  neutralScenarioName: string;
  closesAt: string;
  status: StudentTaskOverviewStatus;
}

/** Tampilan aman tanpa bocoran untuk bagian "Tugas dari guru" di halaman Simulasi siswa. */
export interface StudentTeacherTaskItem {
  sessionId: string;
  title: string;
  label: AssessmentSessionLabel | null;
  scenarioId: ScenarioId;
  neutralScenarioName: string;
  opensAt: string;
  closesAt: string;
  attemptStatus: StudentTaskAttemptStatus;
  attemptId?: string;
}

/**
 * Snapshot percobaan asesmen yang boleh diterima klien siswa selama pengerjaan.
 * Tanpa skor, tanpa Coach Note, tanpa Panik, tanpa Poin Detektif, tanpa intent_category.
 */
export interface SanitizedStudentAssessmentRuntimeView {
  attemptId: string;
  sessionId: string;
  sessionTitle: string;
  scenarioId: ScenarioId;
  closesAt: string;
  status: AssessmentAttemptRecordStatus;
  startedAt: string;
  endedAt?: string;
  initialWallet: number;
  currentWallet: number;
  inspectedClues: ("profile" | "link" | "file")[];
  messages: StudentDisplayMessage[];
  pendingCallOffer: boolean;
  voiceCallStarted: boolean;
  callSequence?: number;
  canStartCall?: boolean;
  voiceTimeoutMs?: number;
  /** Ringkasan satu baris log panggilan ala WhatsApp (tanpa teks transkrip & tanpa voice_source). */
  callLogSummaries?: SanitizedCallLogSummary[];
}

/** Baris riwayat asesmen untuk halaman Riwayat siswa (terkunci sebelum dirilis guru). */
export interface StudentAssessmentHistoryView {
  attemptId: string;
  sessionId: string;
  sessionTitle: string;
  sessionLabel: AssessmentSessionLabel | null;
  scenarioId: ScenarioId;
  neutralScenarioName: string;
  status: AssessmentAttemptRecordStatus;
  startedAt: string;
  endedAt?: string;
  resultsReleased: boolean;
  /** Hanya terisi apabila `resultsReleased === true`. */
  releasedResult: {
    scoreTotal: number;
    scoreResponse: number;
    scoreForensic: number;
    scoreEfficiency: number;
    scorePenalty: number;
    hasCompromised: boolean;
    finalNode: SimNodeCode;
    initialWallet: number;
    finalWallet: number;
    coachSummary: string;
    teacherNote: string | null;
  } | null;
}

export type TeacherStudentMonitorStatus =
  | "belum_mulai"
  | "sedang_dikerjakan"
  | "selesai";

export interface TeacherSessionSummaryItem {
  session: AssessmentSessionRecord;
  scenarioTitle: string;
  totalStudents: number;
  completedCount: number;
  inProgressCount: number;
  notStartedCount: number;
  hasAnyAttempt: boolean;
}

export interface TeacherStudentAttemptDetail {
  attemptId: string;
  studentId: string;
  nis: string;
  fullName: string;
  className: string;
  status: AssessmentAttemptRecordStatus;
  startedAt: string;
  endedAt?: string;
  scoreTotal: number;
  scoreResponse: number;
  scoreForensic: number;
  scoreEfficiency: number;
  scorePenalty: number;
  hasCompromised: boolean;
  finalNode: SimNodeCode;
  turnCount: number;
  initialWallet: number;
  finalWallet: number;
  inspectedClues: ("profile" | "link" | "file")[];
  turnIntents: AssessmentTurnIntentEntry[];
  transcript: ChatMessageRecord[];
  callLogs?: StoredCallLogRecord[];
  coachSummary: string;
  teacherNote: string | null;
  teacherNoteUpdatedAt: string | null;
}

export interface TeacherSessionStudentRow {
  studentId: string;
  nis: string;
  fullName: string;
  className: string;
  monitorStatus: TeacherStudentMonitorStatus;
  attemptId?: string;
  startedAt?: string;
  endedAt?: string;
  scoreTotal?: number;
  scoreResponse?: number;
  scoreForensic?: number;
  scoreEfficiency?: number;
  hasCompromised?: boolean;
  turnCount?: number;
  finalNode?: SimNodeCode;
  hasTeacherNote: boolean;
  detail: TeacherStudentAttemptDetail | null;
}

export interface TeacherSessionMonitorView {
  session: AssessmentSessionRecord;
  scenarioTitle: string;
  totalStudents: number;
  completedCount: number;
  inProgressCount: number;
  notStartedCount: number;
  hasAnyAttempt: boolean;
  rows: TeacherSessionStudentRow[];
}
