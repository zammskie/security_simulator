import type {
  AssignmentView,
  ClassGroup,
  ClassOverview,
  InteractionEvent,
  Material,
  MaterialSummary,
  Role,
  Scenario,
  ScenarioBriefing,
  ScenarioSummary,
  SessionUser,
  Student,
  StudentProgress,
  StudentSummary,
} from "../../types";

export interface AuthService {
  getSessionUser(role: Role | undefined, studentId?: string): Promise<SessionUser | null>;
  getPreviewStudents(): Promise<Student[]>;
  getActiveClassGroup(): Promise<ClassGroup>;
}

export interface MaterialService {
  listPublished(): Promise<MaterialSummary[]>;
  listAll(): Promise<MaterialSummary[]>;
  /** Menerima `materialId` (`mat-01`) maupun `slug` (`dasar-keamanan-digital`). */
  getBySlug(identifier: string, options?: { includeDraft?: boolean }): Promise<Material | null>;
}

export interface ScenarioService {
  listPublished(): Promise<ScenarioSummary[]>;
  listAll(): Promise<ScenarioSummary[]>;
  /**
   * Mengembalikan detail/briefing skenario yang aman untuk siswa berdasarkan `scenarioId` (`SC-01`)
   * atau `slug` (`penipuan-pengiriman-paket`). Tidak membocorkan temuan bukti rahasia atau Coach Note.
   */
  getBriefingBySlug(identifier: string): Promise<ScenarioBriefing | null>;
  /** Mengembalikan cetak biru penuh untuk Admin berdasarkan `scenarioId` atau `slug`. */
  getBlueprintBySlug(identifier: string): Promise<Scenario | null>;
}

/**
 * Antarmuka repository progres siswa yang disiapkan untuk integrasi Supabase PostgreSQL pada Tahap 04.
 */
export interface ProgressService {
  getStudentProgress(
    studentId: string,
    extraCompletedMaterialIds?: string[],
  ): Promise<StudentProgress | null>;
  getStudentAssignments(
    studentId: string,
    extraCompletedMaterialIds?: string[],
  ): Promise<AssignmentView[]>;
  getClassOverview(classId?: string): Promise<ClassOverview>;
  listStudentSummaries(classId?: string): Promise<StudentSummary[]>;
}

/**
 * Kontrak engine percakapan untuk Tahap 03 (Universal Simulator Engine — Hybrid Free-Text + Voice Call).
 */
export interface ConversationTurnInput {
  attemptId: string;
  scenarioId: string;
  currentStage: number;
  studentMessage: string;
  inputMode: "text" | "voice_transcript";
  priorEvents: InteractionEvent[];
}

export interface ConversationTurnOutput {
  scammerReply: string;
  nextStage: number;
  emittedEvents: InteractionEvent[];
  resolvedEndingId?: string;
}

export interface ConversationEngine {
  processTurn(input: ConversationTurnInput): Promise<ConversationTurnOutput>;
  inspectEvidence(attemptId: string, evidenceId: string): Promise<InteractionEvent>;
}

export interface AppServices {
  auth: AuthService;
  materials: MaterialService;
  scenarios: ScenarioService;
  progress: ProgressService;
}
