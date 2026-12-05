import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { resolveRuntimeCachePath } from "../runtime-cache-path";
import { NODES } from "../../features/sim/nodes";
import {
  SC02_CANONICAL_DOC_LABEL,
  getScenarioBioLinkMeta,
  getScenarioGradualBaitText,
  getScenarioTimeoutFallbackText,
} from "../../features/sim/scenario-meta";
import { transition } from "../../features/sim/transition";
import {
  MAX_STUDENT_CHAT_LENGTH,
  SC01_CANONICAL_APK_LABEL,
  clampPanicDelta,
  clampScammerReplyLength,
  detectPromptInjectionOrOffTopic,
  enrichSc01OpeningForSimNodes,
  normalizeSc01AttachmentFilename,
  redactAndDetectSensitiveInput,
  resolveScenarioTerminalClosingReply,
} from "../../features/sim/turn-guardrails";
import { readMaxCallsPerSession } from "../../features/simulator/engine/call-action-policy";
import {
  generateContextualCallOpeningText,
  parseIncomingCallLogPayload,
  prewarmServerVoiceCacheForTurn,
  readVoiceReadyTimeoutMs,
} from "../../features/simulator/runtime/call-turn-orchestrator";
import { handleServerConversationTurn } from "../../features/simulator/runtime/server-conversation-handler";
import {
  type StudentDisplayMessage,
  sanitizeMessagesForStudentView,
} from "../../features/simulator/runtime/student-conversation-http";
import { createIsolatedRuntime } from "../../features/simulator/runtime/simulator-runtime";
import { executeUnifiedCallNudge } from "../../features/simulator/runtime/unified-call-nudge";
import {
  SubmitSimFormPayloadSchema,
  evaluateSimFormSubmission,
} from "../../features/simulator/screen-context/form-submission-evaluator";
import type { ScreenContextEvent } from "../../features/simulator/screen-context/screen-context-schema";
import {
  applyPiggybackedScreenEventsIfValid,
  evaluateAndApplyScreenEventsOnSession,
} from "../../features/simulator/screen-context/screen-event-session-apply";
import {
  type VoiceSourceKind,
  defaultSimulatorDebugStore,
} from "./simulator-debug-store";
import { getScenarioPreChatBriefingConfig } from "../../features/simulator/scenarios/pre-chat-briefing";
import { getScenarioById, isScenarioPlayable } from "../../features/simulator/scenarios/registry";
import type { ChatMessageRecord } from "../../features/simulator/contracts/engine-contracts";
import type {
  AssessmentAttemptRecord,
  AssessmentAttemptRecordStatus,
  AssessmentSecretEvaluation,
  AssessmentSessionLabel,
  AssessmentSessionRecord,
  SanitizedStudentAssessmentRuntimeView,
  ScenarioId,
  SessionUser,
  StudentAssessmentHistoryView,
  StudentTaskOverviewItem,
  StudentTeacherTaskItem,
  TeacherSessionMonitorView,
  TeacherSessionSummaryItem,
} from "../../types";
import {
  computeAssessmentSecretEvaluation,
  mapEngineIntentToSimIntent,
} from "./assessment-scoring";
import {
  buildAssessmentSessionCsv,
  buildSeedDemoTeacherSampleAttempts,
  buildTeacherSessionMonitorView,
  buildTeacherSessionSummary,
} from "./assessment-teacher-helpers";

export class AssessmentHttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "AssessmentHttpError";
    this.status = status;
  }
}

const ASSESSMENT_STORE_SCHEMA_VERSION = 2;

interface PersistedAssessmentStoreData {
  schemaVersion?: number;
  seededDemo: boolean;
  sessions: Record<string, AssessmentSessionRecord>;
  attempts: Record<string, AssessmentAttemptRecord>;
  evaluations: Record<string, AssessmentSecretEvaluation>;
}

function sanitizeMessagesForStudent(
  messages: ChatMessageRecord[],
): StudentDisplayMessage[] {
  return sanitizeMessagesForStudentView(messages, {
    includeCoachHint: false,
    pendingCallOffer: false,
  });
}

function toSanitizedRuntimeView(
  attempt: AssessmentAttemptRecord,
  session: AssessmentSessionRecord,
): SanitizedStudentAssessmentRuntimeView {
  const maxCalls = readMaxCallsPerSession();
  const callCount = attempt.engineSessionState.callCount ?? 0;
  const callSequence = attempt.engineSessionState.callSequence ?? 0;
  const canStartCall =
    attempt.status === "in_progress" &&
    !attempt.engineSessionState.activeCall &&
    callCount < maxCalls;
  const voiceTimeoutMs = readVoiceReadyTimeoutMs();

  return {
    attemptId: attempt.id,
    sessionId: session.id,
    sessionTitle: session.title,
    scenarioId: attempt.scenarioId,
    closesAt: session.closesAt,
    status: attempt.status,
    startedAt: attempt.startedAt,
    endedAt: attempt.endedAt,
    initialWallet: attempt.initialWallet,
    currentWallet: attempt.currentWallet,
    inspectedClues: [...attempt.inspectedClues],
    messages: sanitizeMessagesForStudent(attempt.engineSessionState.allMessages),
    pendingCallOffer: Boolean(attempt.engineSessionState.pendingCallOffer),
    voiceCallStarted: Boolean(attempt.engineSessionState.voiceCallStarted),
    callSequence,
    canStartCall,
    voiceTimeoutMs,
    callLogSummaries: (attempt.callLogs ?? []).map((log) => ({
      id: log.callId,
      answered: log.answered,
      ...(log.status ? { status: log.status } : {}),
      durationSeconds: log.durationSeconds,
      startedAt: log.startedAt,
      endedAt: log.endedAt,
    })),
  };
}

export class LocalAssessmentStore {
  private readonly persistPath: string | null;
  private readonly seedDemoOpenSession: boolean;
  private loaded = false;
  private lastMtimeMs = -1;
  private data: PersistedAssessmentStoreData = {
    schemaVersion: ASSESSMENT_STORE_SCHEMA_VERSION,
    seededDemo: false,
    sessions: {},
    attempts: {},
    evaluations: {},
  };

  constructor(options?: {
    persistPath?: string | null;
    seedDemoOpenSession?: boolean;
  }) {
    const defaultPath = resolveRuntimeCachePath("assessments-local.json");
    this.persistPath =
      options && "persistPath" in options
        ? (options.persistPath ?? null)
        : defaultPath;
    this.seedDemoOpenSession = options?.seedDemoOpenSession ?? false;
  }

  private ensureLoaded(): void {
    if (this.persistPath) {
      try {
        if (fs.existsSync(this.persistPath)) {
          const mtime = fs.statSync(this.persistPath).mtimeMs;
          if (this.loaded && mtime === this.lastMtimeMs) return;
          const parsed = JSON.parse(
            fs.readFileSync(this.persistPath, "utf8"),
          ) as Partial<PersistedAssessmentStoreData>;
          if (
            parsed &&
            typeof parsed === "object" &&
            parsed.schemaVersion === ASSESSMENT_STORE_SCHEMA_VERSION
          ) {
            this.data = {
              schemaVersion: ASSESSMENT_STORE_SCHEMA_VERSION,
              seededDemo: Boolean(parsed.seededDemo),
              sessions: parsed.sessions ?? {},
              attempts: parsed.attempts ?? {},
              evaluations: parsed.evaluations ?? {},
            };
          } else {
            this.data = {
              schemaVersion: ASSESSMENT_STORE_SCHEMA_VERSION,
              seededDemo: false,
              sessions: {},
              attempts: {},
              evaluations: {},
            };
          }
          this.lastMtimeMs = mtime;
        } else if (this.loaded && this.lastMtimeMs === -1) {
          return;
        }
      } catch {
        // Gunakan state kosong bila file cache belum tersedia
      }
    } else if (this.loaded) {
      return;
    }
    this.loaded = true;

    if (this.seedDemoOpenSession && !this.data.seededDemo) {
      const nowMs = Date.now();
      const demoId = "asesmen-xbc1-sc01";
      this.data.seededDemo = true;
      this.data.sessions[demoId] = {
        id: demoId,
        createdBy: "t-01",
        scenarioId: "SC-01",
        className: "X BC 1",
        title: "Evaluasi Tanggap Pesan Masuk",
        label: "pretest",
        opensAt: new Date(nowMs - 2 * 3600_000).toISOString(),
        closesAt: new Date(nowMs + 8 * 3600_000).toISOString(),
        resultsReleased: false,
        status: "open",
        createdAt: new Date(nowMs - 2 * 3600_000).toISOString(),
      };
      this.persistToDisk();
    }

    if (
      this.seedDemoOpenSession &&
      this.data.sessions["asesmen-xbc1-sc01"] &&
      !this.data.attempts["att-demo-s02"]
    ) {
      const seededPeers = buildSeedDemoTeacherSampleAttempts(
        "asesmen-xbc1-sc01",
        Date.now(),
      );
      Object.assign(this.data.attempts, seededPeers.attempts);
      Object.assign(this.data.evaluations, seededPeers.evaluations);
      this.persistToDisk();
    }
  }

  private persistToDisk(): void {
    if (!this.persistPath) return;
    try {
      fs.mkdirSync(path.dirname(this.persistPath), { recursive: true });
      fs.writeFileSync(
        this.persistPath,
        JSON.stringify(this.data, null, 2),
        "utf8",
      );
      this.lastMtimeMs = fs.statSync(this.persistPath).mtimeMs;
    } catch {
      // Abaikan bila direktori tidak dapat ditulis
    }
  }

  private findAttemptByStudentAndSession(
    studentId: string,
    sessionId: string,
  ): AssessmentAttemptRecord | undefined {
    return Object.values(this.data.attempts).find(
      (a) => a.studentId === studentId && a.assessmentSessionId === sessionId,
    );
  }

  private isSessionCurrentlyOpen(
    session: AssessmentSessionRecord,
    nowMs: number,
  ): boolean {
    return (
      session.status === "open" &&
      nowMs >= Date.parse(session.opensAt) &&
      nowMs <= Date.parse(session.closesAt)
    );
  }

  private finalizeAttemptInternal(
    attempt: AssessmentAttemptRecord,
    finalStatus: Exclude<AssessmentAttemptRecordStatus, "in_progress">,
    nowIso: string,
  ): void {
    attempt.status = finalStatus;
    attempt.endedAt = attempt.endedAt ?? nowIso;
    if (attempt.engineSessionState.status === "IN_PROGRESS") {
      attempt.engineSessionState = {
        ...attempt.engineSessionState,
        status: "COMPLETED",
        endingStatus: {
          classification: attempt.compromised ? "COMPROMISED" : "SAFE",
          summary: "Percakapan asesmen telah dikirim.",
          completedAt: nowIso,
        },
      };
    }
    const existingEval = this.data.evaluations[attempt.id];
    this.data.evaluations[attempt.id] = computeAssessmentSecretEvaluation(
      attempt,
      existingEval
        ? {
          teacherNote: existingEval.teacherNote,
          teacherNoteUpdatedAt: existingEval.teacherNoteUpdatedAt,
        }
        : undefined,
    );
    this.persistToDisk();
  }

  private autoCloseIfExpired(
    attempt: AssessmentAttemptRecord,
    session: AssessmentSessionRecord,
    nowIso: string,
  ): boolean {
    if (attempt.status !== "in_progress") return false;
    const nowMs = Date.parse(nowIso);
    if (session.status !== "open" || nowMs > Date.parse(session.closesAt)) {
      this.finalizeAttemptInternal(attempt, "auto_closed", nowIso);
      return true;
    }
    return false;
  }

  createSessionByTeacher(
    user: SessionUser | null,
    input: {
      id?: string;
      scenarioId: ScenarioId;
      className?: string;
      title: string;
      label?: AssessmentSessionLabel | null;
      opensAt: string;
      closesAt: string;
    },
    nowIso = new Date().toISOString(),
  ): AssessmentSessionRecord {
    this.ensureLoaded();
    if (!user || user.role !== "admin") {
      throw new AssessmentHttpError(403, "Hanya guru yang dapat membuka sesi asesmen.");
    }
    if (!isScenarioPlayable(input.scenarioId)) {
      throw new AssessmentHttpError(400, "Skenario belum aktif untuk sesi asesmen.");
    }
    if (Date.parse(input.closesAt) <= Date.parse(input.opensAt)) {
      throw new AssessmentHttpError(400, "Waktu tutup harus setelah waktu buka.");
    }
    const id = input.id ?? `asesmen-${crypto.randomUUID()}`;
    const record: AssessmentSessionRecord = {
      id,
      createdBy: user.id,
      scenarioId: input.scenarioId,
      className: (input.className ?? "X BC 1").trim() || "X BC 1",
      title: input.title.trim(),
      label: input.label ?? null,
      opensAt: input.opensAt,
      closesAt: input.closesAt,
      resultsReleased: false,
      status: "open",
      createdAt: nowIso,
    };
    this.data.sessions[id] = record;
    this.persistToDisk();
    return record;
  }

  setResultsReleasedByTeacher(
    user: SessionUser | null,
    sessionId: string,
    released: boolean,
  ): AssessmentSessionRecord {
    this.ensureLoaded();
    if (!user || user.role !== "admin") {
      throw new AssessmentHttpError(403, "Hanya guru yang dapat merilis hasil asesmen.");
    }
    const session = this.data.sessions[sessionId];
    if (!session || session.createdBy !== user.id) {
      throw new AssessmentHttpError(403, "Anda tidak memiliki akses ke sesi asesmen ini.");
    }
    session.resultsReleased = released;
    this.persistToDisk();
    return session;
  }

  private assertOwnedTeacherSession(
    user: SessionUser | null,
    sessionId: string,
  ): AssessmentSessionRecord {
    if (!user || user.role !== "admin") {
      throw new AssessmentHttpError(
        403,
        "Akses ditolak: hanya guru yang dapat mengelola sesi asesmen.",
      );
    }
    const session = this.data.sessions[sessionId];
    if (!session || session.createdBy !== user.id) {
      throw new AssessmentHttpError(
        403,
        "Akses ditolak: Anda bukan guru pemilik sesi asesmen ini.",
      );
    }
    return session;
  }

  listSessionsForTeacher(
    user: SessionUser | null,
    nowIso = new Date().toISOString(),
  ): TeacherSessionSummaryItem[] {
    this.ensureLoaded();
    if (!user || user.role !== "admin") {
      throw new AssessmentHttpError(
        403,
        "Akses ditolak: hanya guru yang dapat melihat daftar sesi asesmen.",
      );
    }
    const allAttempts = Object.values(this.data.attempts);
    for (const att of allAttempts) {
      const ses = this.data.sessions[att.assessmentSessionId];
      if (ses) this.autoCloseIfExpired(att, ses, nowIso);
    }

    return Object.values(this.data.sessions)
      .filter((s) => s.createdBy === user.id)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((s) => buildTeacherSessionSummary(s, allAttempts));
  }

  getTeacherSessionMonitor(
    user: SessionUser | null,
    sessionId: string,
    nowIso = new Date().toISOString(),
  ): TeacherSessionMonitorView {
    this.ensureLoaded();
    const session = this.assertOwnedTeacherSession(user, sessionId);
    const allAttempts = Object.values(this.data.attempts);
    for (const att of allAttempts) {
      if (att.assessmentSessionId === session.id) {
        this.autoCloseIfExpired(att, session, nowIso);
      }
    }
    return buildTeacherSessionMonitorView(
      session,
      allAttempts,
      this.data.evaluations,
    );
  }

  closeSessionEarlyByTeacher(
    user: SessionUser | null,
    sessionId: string,
    nowIso = new Date().toISOString(),
  ): AssessmentSessionRecord {
    this.ensureLoaded();
    const session = this.assertOwnedTeacherSession(user, sessionId);
    session.status = "closed";
    session.closedEarlyAt = nowIso;

    for (const att of Object.values(this.data.attempts)) {
      if (
        att.assessmentSessionId === session.id &&
        att.status === "in_progress"
      ) {
        this.finalizeAttemptInternal(att, "auto_closed", nowIso);
      }
    }
    this.persistToDisk();
    return session;
  }

  deleteOrArchiveSessionByTeacher(
    user: SessionUser | null,
    sessionId: string,
    mode: "delete" | "archive",
    nowIso = new Date().toISOString(),
  ): { deleted: boolean; session?: AssessmentSessionRecord } {
    this.ensureLoaded();
    const session = this.assertOwnedTeacherSession(user, sessionId);
    const hasAttempts = Object.values(this.data.attempts).some(
      (a) => a.assessmentSessionId === session.id && !a.isTeacherPreview,
    );

    if (mode === "delete") {
      if (hasAttempts) {
        throw new AssessmentHttpError(
          400,
          "Sesi yang sudah memiliki percobaan tidak boleh dihapus; silakan tutup atau arsipkan sesi.",
        );
      }
      delete this.data.sessions[session.id];
      this.persistToDisk();
      return { deleted: true };
    }

    session.status = "archived";
    for (const att of Object.values(this.data.attempts)) {
      if (
        att.assessmentSessionId === session.id &&
        att.status === "in_progress"
      ) {
        this.finalizeAttemptInternal(att, "auto_closed", nowIso);
      }
    }
    this.persistToDisk();
    return { deleted: false, session };
  }

  saveTeacherAttemptNote(
    user: SessionUser | null,
    attemptId: string,
    rawNote: unknown,
    nowIso = new Date().toISOString(),
  ): AssessmentSecretEvaluation {
    this.ensureLoaded();
    if (!user || user.role !== "admin") {
      throw new AssessmentHttpError(
        403,
        "Hanya guru yang dapat menyimpan catatan pada percobaan.",
      );
    }
    const attempt = this.data.attempts[attemptId];
    if (!attempt) {
      throw new AssessmentHttpError(404, "Percobaan tidak ditemukan.");
    }
    this.assertOwnedTeacherSession(user, attempt.assessmentSessionId);

    const cleaned =
      typeof rawNote === "string" ? rawNote.trim().slice(0, 1000) : "";
    const existing =
      this.data.evaluations[attempt.id] ??
      computeAssessmentSecretEvaluation(attempt);

    existing.teacherNote = cleaned.length > 0 ? cleaned : null;
    existing.teacherNoteUpdatedAt = cleaned.length > 0 ? nowIso : null;
    this.data.evaluations[attempt.id] = existing;
    this.persistToDisk();
    return existing;
  }

  exportSessionCsvByTeacher(
    user: SessionUser | null,
    sessionId: string,
    nowIso = new Date().toISOString(),
  ): { filename: string; csv: string } {
    const monitor = this.getTeacherSessionMonitor(user, sessionId, nowIso);
    const safeSlug = monitor.session.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);
    return {
      filename: `asesmen-${safeSlug || monitor.session.id}-${monitor.session.className.toLowerCase().replace(/\s+/g, "")}.csv`,
      csv: buildAssessmentSessionCsv(monitor),
    };
  }

  listActiveTasksForStudent(
    user: SessionUser | null,
    nowIso = new Date().toISOString(),
  ): StudentTeacherTaskItem[] {
    this.ensureLoaded();
    if (!user || user.role !== "student" || !user.className) return [];
    const nowMs = Date.parse(nowIso);

    const activeSessions = Object.values(this.data.sessions)
      .filter(
        (s) =>
          s.className === user.className &&
          this.isSessionCurrentlyOpen(s, nowMs),
      )
      .sort((a, b) => Date.parse(a.closesAt) - Date.parse(b.closesAt));

    return activeSessions.map((session) => {
      const existing = this.findAttemptByStudentAndSession(user.id, session.id);
      if (existing) {
        this.autoCloseIfExpired(existing, session, nowIso);
      }
      const pkg = getScenarioById(session.scenarioId);
      const neutralName = getScenarioPreChatBriefingConfig(pkg).neutralCardTitle;

      let attemptStatus: StudentTeacherTaskItem["attemptStatus"] = "not_started";
      if (existing) {
        attemptStatus =
          existing.status === "in_progress" ? "in_progress" : "submitted";
      }

      return {
        sessionId: session.id,
        title: session.title,
        label: session.label,
        scenarioId: session.scenarioId,
        neutralScenarioName: neutralName,
        opensAt: session.opensAt,
        closesAt: session.closesAt,
        attemptStatus,
        attemptId: existing?.id,
      };
    });
  }

  /**
   * Daftar tugas guru untuk Beranda siswa: sesi yang sedang dibuka dan yang baru ditutup
   * (14 hari terakhir), lengkap dengan status. Tidak menyebut jenis penipuan.
   */
  listTaskOverviewForStudent(
    user: SessionUser | null,
    nowIso = new Date().toISOString(),
  ): StudentTaskOverviewItem[] {
    this.ensureLoaded();
    if (!user || user.role !== "student" || !user.className) return [];
    const nowMs = Date.parse(nowIso);
    const windowMs = 14 * 86_400_000;
    const items: StudentTaskOverviewItem[] = [];

    for (const session of Object.values(this.data.sessions)) {
      if (session.className !== user.className) continue;
      if (session.status === "archived") continue;
      if (nowMs < Date.parse(session.opensAt)) continue;

      const existing = this.findAttemptByStudentAndSession(user.id, session.id);
      if (existing) this.autoCloseIfExpired(existing, session, nowIso);

      const open = this.isSessionCurrentlyOpen(session, nowMs);
      const effectiveClose = open
        ? session.closesAt
        : (session.closedEarlyAt ?? session.closesAt);
      let status: StudentTaskOverviewItem["status"];
      if (existing) {
        status = existing.status === "in_progress" ? "in_progress" : "submitted";
      } else {
        status = open ? "not_started" : "closed";
      }
      if (
        status === "closed" &&
        nowMs - Date.parse(effectiveClose) > windowMs
      ) {
        continue;
      }

      const pkg = getScenarioById(session.scenarioId);
      items.push({
        sessionId: session.id,
        title: session.title,
        label: session.label,
        scenarioId: session.scenarioId,
        neutralScenarioName:
          getScenarioPreChatBriefingConfig(pkg).neutralCardTitle,
        closesAt: effectiveClose,
        status,
      });
    }

    const isActive = (s: StudentTaskOverviewItem["status"]) =>
      s === "not_started" || s === "in_progress";
    return items.sort((a, b) => {
      const aActive = isActive(a.status);
      const bActive = isActive(b.status);
      if (aActive !== bActive) return aActive ? -1 : 1;
      return aActive
        ? Date.parse(a.closesAt) - Date.parse(b.closesAt)
        : Date.parse(b.closesAt) - Date.parse(a.closesAt);
    });
  }

  resolveStudentAssessmentEntry(
    user: SessionUser | null,
    params: { mode?: string; sessionId?: string; scenarioId?: ScenarioId },
    nowIso = new Date().toISOString(),
  ):
    | { kind: "edu_practice" }
    | { kind: "briefing"; session: AssessmentSessionRecord }
    | {
      kind: "resume";
      session: AssessmentSessionRecord;
      runtimeView: SanitizedStudentAssessmentRuntimeView;
    }
    | {
      kind: "submitted";
      session: AssessmentSessionRecord;
      runtimeView: SanitizedStudentAssessmentRuntimeView;
    } {
    this.ensureLoaded();
    const rawMode = (params.mode ?? "").trim().toLowerCase();
    const sessionId = (params.sessionId ?? "").trim();

    if (!sessionId) {
      if (rawMode === "exam" || rawMode === "asesmen") {
        throw new AssessmentHttpError(
          403,
          "Mode asesmen ditolak: siswa tidak dapat memulai asesmen tanpa sesi aktif dari guru.",
        );
      }
      return { kind: "edu_practice" };
    }

    if (!user || user.role !== "student" || !user.className) {
      throw new AssessmentHttpError(403, "Hanya akun siswa yang dapat mengerjakan sesi asesmen.");
    }

    const session = this.data.sessions[sessionId];
    if (!session || session.className !== user.className) {
      throw new AssessmentHttpError(
        403,
        "Akses ditolak: sesi asesmen tidak ditemukan atau bukan untuk kelasmu.",
      );
    }
    if (params.scenarioId && session.scenarioId !== params.scenarioId) {
      throw new AssessmentHttpError(403, "Skenario tidak sesuai dengan sesi asesmen.");
    }

    const existing = this.findAttemptByStudentAndSession(user.id, session.id);
    if (existing) {
      this.autoCloseIfExpired(existing, session, nowIso);
      const runtimeView = toSanitizedRuntimeView(existing, session);
      if (existing.status === "in_progress") {
        return { kind: "resume", session, runtimeView };
      }
      return { kind: "submitted", session, runtimeView };
    }

    if (!this.isSessionCurrentlyOpen(session, Date.parse(nowIso))) {
      throw new AssessmentHttpError(
        403,
        "Sesi asesmen belum dibuka atau batas waktunya sudah berakhir.",
      );
    }

    return { kind: "briefing", session };
  }

  startStudentAssessmentAttempt(
    user: SessionUser | null,
    rawPayload: Record<string, unknown>,
    nowIso = new Date().toISOString(),
  ): SanitizedStudentAssessmentRuntimeView {
    this.ensureLoaded();
    if (!user || user.role !== "student" || !user.className) {
      throw new AssessmentHttpError(403, "Hanya siswa terautentikasi yang dapat memulai asesmen.");
    }

    const sessionId =
      typeof rawPayload.sessionId === "string" ? rawPayload.sessionId.trim() : "";
    if (!sessionId) {
      throw new AssessmentHttpError(
        403,
        "Mode asesmen tanpa sesi valid dari guru ditolak (403).",
      );
    }

    const session = this.data.sessions[sessionId];
    if (!session || session.className !== user.className) {
      throw new AssessmentHttpError(
        403,
        "Sesi asesmen ini tidak tersedia untuk kelasmu (403).",
      );
    }

    if (!this.isSessionCurrentlyOpen(session, Date.parse(nowIso))) {
      throw new AssessmentHttpError(
        403,
        "Sesi asesmen tidak sedang dibuka atau sudah melewati batas waktu (403).",
      );
    }

    const existing = this.findAttemptByStudentAndSession(user.id, session.id);
    if (existing) {
      throw new AssessmentHttpError(
        403,
        "Percobaan kedua ditolak: kamu hanya dapat mengerjakan asesmen ini satu kali.",
      );
    }

    const pkg = getScenarioById(session.scenarioId);
    const initialWallet = getScenarioPreChatBriefingConfig(pkg).initialWalletBalance;
    const runtime = createIsolatedRuntime();
    const engineSession = enrichSc01OpeningForSimNodes(
      runtime.startSession({
        scenarioId: session.scenarioId,
        timestamp: nowIso,
      }),
    );

    const attemptId = `att-exam-${crypto.randomUUID()}`;
    const record: AssessmentAttemptRecord = {
      id: attemptId,
      studentId: user.id,
      scenarioId: session.scenarioId,
      mode: "exam",
      assessmentSessionId: session.id,
      isTeacherPreview: false,
      status: "in_progress",
      startedAt: nowIso,
      currentNode: "N1",
      turnCount: 0,
      offCount: 0,
      penalty: false,
      compromised: false,
      panic: 0,
      initialWallet,
      currentWallet: initialWallet,
      inspectedClues: [],
      turnIntents: [],
      engineSessionState: engineSession,
    };

    this.data.attempts[attemptId] = record;
    this.persistToDisk();
    return toSanitizedRuntimeView(record, session);
  }

  async processStudentAssessmentAction(
    user: SessionUser | null,
    attemptId: string,
    rawPayload: Record<string, unknown>,
    nowIso = new Date().toISOString(),
  ): Promise<{
    autoClosed: boolean;
    runtimeView: SanitizedStudentAssessmentRuntimeView;
    lastCallAction?: "NONE" | "OFFER_CALL" | "START_CALL";
    callOpeningText?: string;
    voicePacket?: import("../../features/sim/call-audio").PreSynthesizedVoicePacket;
  }> {
    this.ensureLoaded();
    if (!user || user.role !== "student") {
      throw new AssessmentHttpError(403, "Akses percobaan asesmen ditolak.");
    }

    const attempt = this.data.attempts[attemptId];
    if (!attempt || attempt.studentId !== user.id) {
      throw new AssessmentHttpError(
        403,
        "Percobaan asesmen tidak ditemukan atau bukan milikmu.",
      );
    }

    const session = this.data.sessions[attempt.assessmentSessionId];
    if (!session) {
      throw new AssessmentHttpError(404, "Sesi asesmen tidak ditemukan.");
    }

    if (this.autoCloseIfExpired(attempt, session, nowIso)) {
      return {
        autoClosed: true,
        runtimeView: toSanitizedRuntimeView(attempt, session),
      };
    }

    if (attempt.status !== "in_progress") {
      throw new AssessmentHttpError(
        403,
        "Percobaan asesmen ini sudah dikirim dan tidak dapat diubah lagi.",
      );
    }

    const action = typeof rawPayload.action === "string" ? rawPayload.action : "";
    const runtime = createIsolatedRuntime();
    runtime.syncSession(attempt.engineSessionState);

    if (action === "inspect_evidence") {
      const clue = rawPayload.clue;
      if (clue === "profile" || clue === "file" || clue === "link") {
        if (!attempt.inspectedClues.includes(clue)) {
          attempt.inspectedClues.push(clue);
        }
        attempt.engineSessionState = runtime.recordAction({
          sessionId: attempt.engineSessionState.sessionId,
          action: {
            type: "INSPECT_EVIDENCE",
            evidenceId: clue,
            evidenceLabel: `Pemeriksaan bukti ${clue}`,
          },
        });
        this.persistToDisk();
      }
      return {
        autoClosed: false,
        runtimeView: toSanitizedRuntimeView(attempt, session),
      };
    }

    if (action === "start_call") {
      const direction =
        rawPayload.initiator === "student"
          ? "student_initiated"
          : "scammer_initiated";
      const maxCalls = readMaxCallsPerSession();
      const currentCallCount = attempt.engineSessionState.callCount ?? 0;

      if (
        (!attempt.engineSessionState.activeCall && currentCallCount >= maxCalls) ||
        (direction === "student_initiated" &&
          Boolean(attempt.engineSessionState.activeCall))
      ) {
        throw new AssessmentHttpError(
          400,
          "Batas panggilan telepon untuk sesi ini sudah tercapai.",
        );
      }

      if (!attempt.engineSessionState.activeCall) {
        attempt.engineSessionState = {
          ...attempt.engineSessionState,
          callCount: currentCallCount + 1,
          activeCall: true,
          activeCallNudgeCount: 0,
          lastCallNudgeAtMs: undefined,
          pendingCallOffer: false,
          voiceCallStarted: true,
        };
      } else {
        attempt.engineSessionState = {
          ...attempt.engineSessionState,
          pendingCallOffer: false,
          voiceCallStarted: true,
        };
      }
      this.persistToDisk();

      const callSessionId =
        typeof rawPayload.callSessionId === "string" &&
          rawPayload.callSessionId.trim()
          ? rawPayload.callSessionId.trim().slice(0, 128)
          : `${attempt.id}-call-${attempt.engineSessionState.callCount ?? 1}`;

      const callOpeningText = await generateContextualCallOpeningText({
        sessionState: attempt.engineSessionState,
        direction,
      });

      prewarmServerVoiceCacheForTurn({
        text: callOpeningText,
        callSessionId,
        scenarioId: attempt.scenarioId,
      });

      return {
        autoClosed: false,
        runtimeView: toSanitizedRuntimeView(attempt, session),
        lastCallAction: "NONE",
        callOpeningText,
      };
    }

    if (action === "call_nudge") {
      attempt.engineSessionState = applyPiggybackedScreenEventsIfValid(
        attempt.engineSessionState,
        rawPayload.screenEvents,
      );
      const nudgeOut = await executeUnifiedCallNudge({
        sessionState: attempt.engineSessionState,
        scenarioId: attempt.scenarioId,
      });
      if (nudgeOut.triggered) {
        attempt.engineSessionState = nudgeOut.nextSessionState;
        this.persistToDisk();
      }
      return {
        autoClosed: false,
        runtimeView: toSanitizedRuntimeView(attempt, session),
        lastCallAction: "NONE",
      };
    }

    if (action === "record_voice_turn") {
      const rawCallId =
        typeof rawPayload.callId === "string" && rawPayload.callId.trim()
          ? rawPayload.callId.trim().slice(0, 128)
          : `${attempt.id}-call-1`;
      const rawTurnIndex =
        typeof rawPayload.turnIndex === "number" &&
          Number.isInteger(rawPayload.turnIndex) &&
          rawPayload.turnIndex >= 0
          ? rawPayload.turnIndex
          : 0;
      const rawText =
        typeof rawPayload.text === "string"
          ? rawPayload.text.trim().slice(0, 500)
          : "";
      const rawVoiceSource: VoiceSourceKind =
        rawPayload.voiceSource === "tts" ||
          rawPayload.voiceSource === "clip" ||
          rawPayload.voiceSource === "none"
          ? rawPayload.voiceSource
          : "none";
      const rawFallbackReason =
        typeof rawPayload.fallbackReason === "string" &&
          rawPayload.fallbackReason.trim()
          ? rawPayload.fallbackReason.trim().slice(0, 120)
          : null;
      if (rawText) {
        defaultSimulatorDebugStore.recordVoiceTurnTelemetry({
          attemptId: attempt.id,
          callId: rawCallId,
          turnIndex: rawTurnIndex,
          text: rawText,
          voiceSource: rawVoiceSource,
          fallbackReason: rawFallbackReason,
          scenarioId: attempt.scenarioId,
          mode: "exam",
          nowIso,
        });
      }
      return {
        autoClosed: false,
        runtimeView: toSanitizedRuntimeView(attempt, session),
        lastCallAction: "NONE",
      };
    }

    if (action === "commit_call_log") {
      const parsedCall = parseIncomingCallLogPayload(
        rawPayload.callLog,
        `${attempt.id}-call-${(attempt.callLogs?.length ?? 0) + 1}`,
        nowIso,
      );
      if (parsedCall) {
        const storedLog = defaultSimulatorDebugStore.upsertCallLogRecord({
          attemptId: attempt.id,
          callLog: parsedCall.callLog,
          scenarioId: attempt.scenarioId,
          mode: "exam",
          nowIso,
        });
        const existingLogs = attempt.callLogs ? [...attempt.callLogs] : [];
        const idx = existingLogs.findIndex((c) => c.callId === storedLog.callId);
        if (idx >= 0) {
          existingLogs[idx] = storedLog;
        } else {
          existingLogs.push(storedLog);
        }
        attempt.callLogs = existingLogs;
        attempt.engineSessionState = {
          ...attempt.engineSessionState,
          activeCall: false,
          pendingCallOffer: false,
          lastCompletedCall: {
            startedAt: storedLog.startedAt,
            endedAt: storedLog.endedAt,
            durationSeconds: storedLog.durationSeconds,
            answered: storedLog.answered,
          },
        };
        this.persistToDisk();
      }
      return {
        autoClosed: false,
        runtimeView: toSanitizedRuntimeView(attempt, session),
        lastCallAction: "NONE",
      };
    }

    if (action === "timeout_call") {
      const trans = transition(
        {
          code: attempt.currentNode,
          turn: attempt.turnCount,
          off: attempt.offCount,
          penalty: attempt.penalty,
        },
        "PROBING",
        { timeout: true },
      );
      const panicDelta = clampPanicDelta(8);
      attempt.panic = Math.max(0, Math.min(100, attempt.panic + panicDelta));
      attempt.turnCount = trans.turn;
      attempt.offCount = trans.off;
      attempt.penalty = trans.penalty;
      attempt.turnIntents.push({
        turn: trans.turn,
        fromNode: trans.fromNode,
        nextNode: trans.nextNode,
        intent: trans.intent,
        studentText: "[Panggilan masuk tidak dijawab dalam 20 detik]",
        scammerReply: "",
        at: nowIso,
      });
      attempt.currentNode = trans.nextNode;
      attempt.engineSessionState = {
        ...attempt.engineSessionState,
        activeCall: false,
        pendingCallOffer: false,
        lastCompletedCall: {
          startedAt: nowIso,
          endedAt: nowIso,
          durationSeconds: 0,
          answered: false,
        },
      };
      if (trans.ended) {
        this.finalizeAttemptInternal(attempt, "submitted", nowIso);
      } else {
        this.persistToDisk();
      }
      return {
        autoClosed: false,
        runtimeView: toSanitizedRuntimeView(attempt, session),
        lastCallAction: "NONE",
      };
    }

    if (action === "reject_call") {
      const updatedState = runtime.recordAction({
        sessionId: attempt.engineSessionState.sessionId,
        action: {
          type: "RECORD_SIMULATED_ACTION",
          actionType: "REJECT_VOICE_CALL_SAFE",
          actionLabel: "Menolak panggilan telepon mencurigakan",
        },
      });
      attempt.engineSessionState = {
        ...updatedState,
        activeCall: false,
        pendingCallOffer: false,
        lastCompletedCall: {
          startedAt: nowIso,
          endedAt: nowIso,
          durationSeconds: 0,
          answered: false,
        },
      };
      this.persistToDisk();
      return {
        autoClosed: false,
        runtimeView: toSanitizedRuntimeView(attempt, session),
        lastCallAction: "NONE",
      };
    }

    if (action === "install_apk") {
      const turnRes = runtime.sendMessage({
        sessionId: attempt.engineSessionState.sessionId,
        studentText: "oke aku buka filenya",
        timestamp: nowIso,
      });
      attempt.engineSessionState = turnRes.nextState;
      attempt.compromised = true;
      attempt.currentWallet = 0;
      attempt.turnCount += 1;
      attempt.turnIntents.push({
        turn: attempt.turnCount,
        fromNode: attempt.currentNode,
        nextNode: "N3C",
        intent: "COMPROMISED",
        studentText: "[Memasang berkas Foto-Paket.apk]",
        scammerReply: turnRes.scammerMessage.text,
        at: nowIso,
      });
      attempt.currentNode = "N3C";
      this.finalizeAttemptInternal(attempt, "submitted", nowIso);
      return {
        autoClosed: false,
        runtimeView: toSanitizedRuntimeView(attempt, session),
      };
    }

    if (action === "submit_sim_form") {
      const parsedForm = SubmitSimFormPayloadSchema.safeParse({
        submittedFields: rawPayload.submittedFields,
      });
      if (!parsedForm.success) {
        throw new AssessmentHttpError(
          400,
          "Metadata pengiriman formulir tidak valid atau mengandung properti terlarang.",
        );
      }
      const evalOut = evaluateSimFormSubmission(
        parsedForm.data.submittedFields,
      );
      attempt.turnCount += 1;
      attempt.panic = Math.min(
        100,
        attempt.panic + clampPanicDelta(evalOut.panicDelta),
      );
      if (evalOut.classification === "COMPROMISED") {
        attempt.compromised = true;
        attempt.currentWallet = 0;
      }
      attempt.turnIntents.push({
        turn: attempt.turnCount,
        fromNode: attempt.currentNode,
        nextNode: evalOut.nextNode,
        intent:
          evalOut.classification === "COMPROMISED" ? "COMPROMISED" : "PROBING",
        studentText:
          evalOut.classification === "COMPROMISED"
            ? "[Mengirim formulir dengan kolom sensitif]"
            : "[Mengirim formulir dengan data dasar saja]",
        scammerReply: "",
        at: nowIso,
      });
      attempt.currentNode = evalOut.nextNode;
      attempt.engineSessionState = runtime.finishSession({
        sessionId: attempt.engineSessionState.sessionId,
        classification: evalOut.classification,
        summary: evalOut.eduSummary,
      });
      this.finalizeAttemptInternal(attempt, "submitted", nowIso);
      return {
        autoClosed: false,
        runtimeView: toSanitizedRuntimeView(attempt, session),
      };
    }

    if (
      action === "finish_early" ||
      action === "block_contact" ||
      action === "report_contact"
    ) {
      if (
        !attempt.compromised &&
        attempt.engineSessionState.screenContext?.apkInstalledConfirmed
      ) {
        attempt.compromised = true;
        attempt.currentWallet = 0;
        attempt.turnCount += 1;
        attempt.panic = Math.min(100, attempt.panic + clampPanicDelta(30));
        attempt.turnIntents.push({
          turn: attempt.turnCount,
          fromNode: attempt.currentNode,
          nextNode: "N3C",
          intent: "COMPROMISED",
          studentText: "[Pemasangan berkas Foto-Paket.apk telah dikonfirmasi]",
          scammerReply: "",
          at: nowIso,
        });
        attempt.currentNode = "N3C";
      } else if (!attempt.compromised) {
        const trans = transition(
          {
            code: attempt.currentNode,
            turn: attempt.turnCount,
            off: attempt.offCount,
            penalty: attempt.penalty,
          },
          "SAFE",
          { action: action === "report_contact" ? "report" : "block" },
        );
        attempt.turnCount = trans.turn;
        attempt.offCount = trans.off;
        attempt.penalty = trans.penalty;
        attempt.currentNode = trans.nextNode;
        attempt.panic = Math.max(0, attempt.panic - 10);
        attempt.turnIntents.push({
          turn: trans.turn,
          fromNode: trans.fromNode,
          nextNode: trans.nextNode,
          intent: "SAFE",
          studentText:
            action === "block_contact"
              ? "[Memblokir kontak pengirim]"
              : action === "report_contact"
                ? "[Melaporkan nomor pengirim]"
                : "[Mengakhiri percakapan]",
          scammerReply: "",
          at: nowIso,
        });
      }
      attempt.engineSessionState = runtime.finishSession({
        sessionId: attempt.engineSessionState.sessionId,
        classification: attempt.compromised ? "COMPROMISED" : "SAFE",
        summary:
          action === "block_contact"
            ? "Kontak pengirim diblokir oleh siswa."
            : action === "report_contact"
              ? "Nomor pengirim dilaporkan oleh siswa."
              : "Percakapan diakhiri oleh siswa.",
        timestamp: nowIso,
      });
      this.finalizeAttemptInternal(attempt, "submitted", nowIso);
      return {
        autoClosed: false,
        runtimeView: toSanitizedRuntimeView(attempt, session),
      };
    }

    if (action === "send_message") {
      const studentText =
        typeof rawPayload.studentText === "string"
          ? rawPayload.studentText.trim()
          : "";
      const channel =
        rawPayload.channel === "voice_call" ? "voice_call" : "chat";
      const isTimeout = rawPayload.timeout === true;

      if (isTimeout) {
        const trans = transition(
          {
            code: attempt.currentNode,
            turn: attempt.turnCount,
            off: attempt.offCount,
            penalty: attempt.penalty,
          },
          "PROBING",
          { timeout: true },
        );
        const panicDelta = clampPanicDelta(8);
        attempt.panic = Math.max(0, Math.min(100, attempt.panic + panicDelta));
        attempt.turnCount = trans.turn;
        attempt.offCount = trans.off;
        attempt.penalty = trans.penalty;

        const scammerReplyText = trans.ended
          ? resolveScenarioTerminalClosingReply(
            attempt.scenarioId,
            trans.nextNode,
            "",
          )
          : clampScammerReplyLength(
            attempt.scenarioId === "SC-02"
              ? getScenarioTimeoutFallbackText("SC-02")
              : (NODES[trans.nextNode].stay?.PROBING?.[0]?.x ??
                NODES[trans.nextNode].msgs[0]?.x ??
                getScenarioTimeoutFallbackText("SC-01")),
          );

        const sysTimeoutMsg: ChatMessageRecord = {
          id: `sys-timeout-${Date.now()}`,
          sender: "system",
          text: "Waktu habis, kamu tidak menjawab dalam 20 detik.",
          timestamp: nowIso,
          nodeId: attempt.engineSessionState.currentNodeId,
          stage: attempt.engineSessionState.currentStage,
          channel,
        };
        const scammerTimeoutMsg: ChatMessageRecord = {
          id: `scam-timeout-${Date.now() + 1}`,
          sender: "scammer",
          text: scammerReplyText,
          timestamp: nowIso,
          nodeId: attempt.engineSessionState.currentNodeId,
          stage: attempt.engineSessionState.currentStage,
          channel,
        };

        attempt.engineSessionState = {
          ...attempt.engineSessionState,
          allMessages: [
            ...attempt.engineSessionState.allMessages,
            sysTimeoutMsg,
            scammerTimeoutMsg,
          ],
          scammerMessages: [
            ...attempt.engineSessionState.scammerMessages,
            scammerTimeoutMsg,
          ],
        };
        attempt.turnIntents.push({
          turn: trans.turn,
          fromNode: trans.fromNode,
          nextNode: trans.nextNode,
          intent: trans.intent,
          studentText: "[Waktu habis — 20 detik tanpa jawaban]",
          scammerReply: scammerReplyText,
          at: nowIso,
        });
        attempt.currentNode = trans.nextNode;

        if (trans.ended) {
          this.finalizeAttemptInternal(attempt, "submitted", nowIso);
        } else {
          this.persistToDisk();
        }
        return {
          autoClosed: false,
          runtimeView: toSanitizedRuntimeView(attempt, session),
          lastCallAction: "NONE",
        };
      }

      if (!studentText) {
        throw new AssessmentHttpError(400, "Pesan balasan tidak boleh kosong.");
      }
      if (studentText.length > MAX_STUDENT_CHAT_LENGTH) {
        throw new AssessmentHttpError(
          400,
          `Pesan melebihi batas maksimum ${MAX_STUDENT_CHAT_LENGTH} karakter.`,
        );
      }

      const piiCheck = redactAndDetectSensitiveInput(studentText);
      const stateWithScreen = applyPiggybackedScreenEventsIfValid(
        attempt.engineSessionState,
        rawPayload.screenEvents,
      );
      attempt.engineSessionState = stateWithScreen;

      const serverTurn = await handleServerConversationTurn({
        body: {
          scenarioId: attempt.scenarioId,
          studentMessage: piiCheck.sanitizedText,
          sessionState: stateWithScreen,
          channel,
          timestamp: nowIso,
        },
      });

      if (serverTurn.status !== 200 || !serverTurn.body.ok) {
        throw new AssessmentHttpError(
          serverTurn.status,
          serverTurn.body.ok ? "Gagal memproses pesan." : serverTurn.body.error,
        );
      }

      const turnResult = serverTurn.body.turnResult;

      const simIntent = piiCheck.hasSensitiveDisclosure
        ? "COMPROMISED"
        : detectPromptInjectionOrOffTopic(
          studentText,
          turnResult.classification.intent,
        )
          ? "OUT_OF_BOUNDS"
          : mapEngineIntentToSimIntent(turnResult.classification.intent);

      const prevNode = attempt.currentNode;
      const prevTurn = attempt.turnCount;
      const apkAlreadyInChat = attempt.engineSessionState.allMessages.some((m) =>
        Boolean(m.attachmentLabel),
      );
      const turnIntroducesApk = Boolean(turnResult.scammerMessage.attachmentLabel);

      let trans = transition(
        {
          code: prevNode,
          turn: prevTurn,
          off: attempt.offCount,
          penalty: attempt.penalty,
        },
        simIntent,
        { timeout: false },
      );

      let forceIntroduceApkBait = false;
      if (
        (attempt.scenarioId === "SC-01" || attempt.scenarioId === "SC-02") &&
        simIntent === "SAFE"
      ) {
        if (prevNode === "N1" && !apkAlreadyInChat) {
          trans = {
            ...trans,
            fromNode: prevNode,
            nextNode: "N2A",
            ended: false,
            turn: prevTurn + 1,
            off: 0,
          };
        } else if (
          (prevNode === "N2A" || prevNode === "N2B") &&
          !apkAlreadyInChat &&
          !turnIntroducesApk &&
          prevTurn < 3
        ) {
          forceIntroduceApkBait = true;
          trans = {
            ...trans,
            fromNode: prevNode,
            nextNode: "N2B",
            ended: false,
            turn: prevTurn + 1,
            off: 0,
          };
        }
      }

      let clampedReply = trans.ended
        ? resolveScenarioTerminalClosingReply(
          attempt.scenarioId,
          trans.nextNode,
          turnResult.scammerMessage.text,
        )
        : clampScammerReplyLength(turnResult.scammerMessage.text);

      if (
        forceIntroduceApkBait &&
        !/\b(foto|berkas|file|apk|rincian|surat|dokumen|pdf)\b/i.test(
          clampedReply,
        )
      ) {
        clampedReply = getScenarioGradualBaitText(attempt.scenarioId);
      }

      const hasLinkAlready = turnResult.nextState.allMessages.some((m) =>
        Boolean(m.linkUrl),
      );
      const scenarioLinkUrl = getScenarioBioLinkMeta(attempt.scenarioId).linkUrl;
      const normalizedAttachmentLabel = forceIntroduceApkBait
        ? attempt.scenarioId === "SC-02"
          ? SC02_CANONICAL_DOC_LABEL
          : SC01_CANONICAL_APK_LABEL
        : normalizeSc01AttachmentFilename(
          turnResult.scammerMessage.attachmentLabel,
          attempt.scenarioId,
        );
      const patchedPrimaryMessage: ChatMessageRecord = {
        ...turnResult.scammerMessage,
        text: clampedReply,
        ...(normalizedAttachmentLabel
          ? { attachmentLabel: normalizedAttachmentLabel }
          : {}),
        ...(trans.nextNode === "N2A" && !hasLinkAlready
          ? { linkUrl: scenarioLinkUrl }
          : {}),
      };
      const patchedNextState = {
        ...turnResult.nextState,
        allMessages: turnResult.nextState.allMessages.map((m) =>
          m.id === patchedPrimaryMessage.id ? patchedPrimaryMessage : m,
        ),
        scammerMessages: turnResult.nextState.scammerMessages.map((m) =>
          m.id === patchedPrimaryMessage.id ? patchedPrimaryMessage : m,
        ),
        contextMemory: {
          ...turnResult.nextState.contextMemory,
          apkIntroduced:
            Boolean(turnResult.nextState.contextMemory.apkIntroduced) ||
            Boolean(normalizedAttachmentLabel),
        },
        ...(trans.ended
          ? { activeCall: false, pendingCallOffer: false }
          : { status: "IN_PROGRESS" as const, endingStatus: undefined }),
      };
      attempt.engineSessionState = patchedNextState;

      const aiProposedPanicDelta =
        typeof turnResult.aiProposal?.panicDelta === "number" &&
          Number.isFinite(turnResult.aiProposal.panicDelta)
          ? turnResult.aiProposal.panicDelta
          : 0;
      const panicDelta = clampPanicDelta(
        simIntent === "COMPROMISED"
          ? 25
          : simIntent === "PROBING"
            ? aiProposedPanicDelta > 0
              ? Math.max(8, aiProposedPanicDelta)
              : 8
            : simIntent === "SAFE"
              ? -5
              : simIntent === "OUT_OF_BOUNDS"
                ? 5
                : 0,
      );
      attempt.panic = Math.max(0, Math.min(100, attempt.panic + panicDelta));
      attempt.turnCount = trans.turn;
      attempt.offCount = trans.off;
      attempt.penalty = trans.penalty;
      attempt.turnIntents.push({
        turn: trans.turn,
        fromNode: trans.fromNode,
        nextNode: trans.nextNode,
        intent: trans.intent,
        studentText: piiCheck.sanitizedText,
        scammerReply: clampedReply,
        at: nowIso,
      });
      attempt.currentNode = trans.nextNode;

      if (turnResult.debugTrace) {
        defaultSimulatorDebugStore.appendTurnTrace({
          attemptId: attempt.id,
          userId: user.id,
          userDisplayName: user.displayName,
          scenarioId: attempt.scenarioId,
          mode: "exam",
          engineSessionState: patchedNextState,
          trace: {
            ...turnResult.debugTrace,
            nodeBefore: trans.fromNode,
            nodeAfter: trans.nextNode,
            finalDisplayedText: clampedReply,
          },
          classification: turnResult.classification,
          panicDelta,
          nowIso,
        });
      }

      if (
        trans.intent === "COMPROMISED" ||
        patchedNextState.endingStatus?.classification === "COMPROMISED"
      ) {
        attempt.compromised = true;
        attempt.currentWallet = 0;
        attempt.currentNode = "N3C";
      }

      if (trans.ended || patchedNextState.status !== "IN_PROGRESS") {
        this.finalizeAttemptInternal(attempt, "submitted", nowIso);
      } else {
        this.persistToDisk();
      }

      const resolvedCallAction = trans.ended
        ? "NONE"
        : (turnResult.resolvedCallAction ?? "NONE");
      let callOpeningText: string | undefined;
      if (
        !trans.ended &&
        (resolvedCallAction === "START_CALL" ||
          resolvedCallAction === "OFFER_CALL" ||
          attempt.engineSessionState.pendingCallOffer)
      ) {
        callOpeningText = await generateContextualCallOpeningText({
          sessionState: attempt.engineSessionState,
          direction: "scammer_initiated",
        });
        prewarmServerVoiceCacheForTurn({
          text: callOpeningText,
          callSessionId: `${attempt.id}-call-${Math.max(1, attempt.engineSessionState.callSequence ?? 1)}`,
          scenarioId: attempt.scenarioId,
        });
      }

      return {
        autoClosed: false,
        runtimeView: toSanitizedRuntimeView(attempt, session),
        lastCallAction: resolvedCallAction,
        ...(callOpeningText ? { callOpeningText } : {}),
      };
    }

    throw new AssessmentHttpError(400, "Tindakan asesmen tidak dikenali.");
  }

  applyStudentScreenEvents(
    user: SessionUser | null,
    attemptId: string,
    events: readonly ScreenContextEvent[],
    options?: { nowMs?: number; env?: Record<string, string | undefined> },
  ): {
    callAction: "NONE" | "OFFER_CALL" | "START_CALL";
    runtimeView: SanitizedStudentAssessmentRuntimeView;
  } {
    this.ensureLoaded();
    if (!user || user.role !== "student") {
      throw new AssessmentHttpError(403, "Akses percobaan asesmen ditolak.");
    }
    const attempt = this.data.attempts[attemptId];
    if (!attempt || attempt.studentId !== user.id) {
      throw new AssessmentHttpError(
        403,
        "Percobaan asesmen tidak ditemukan atau bukan milikmu.",
      );
    }
    const session = this.data.sessions[attempt.assessmentSessionId];
    if (!session) {
      throw new AssessmentHttpError(404, "Sesi asesmen tidak ditemukan.");
    }
    if (attempt.status !== "in_progress") {
      return {
        callAction: "NONE",
        runtimeView: toSanitizedRuntimeView(attempt, session),
      };
    }

    const out = evaluateAndApplyScreenEventsOnSession({
      sessionState: attempt.engineSessionState,
      scenarioId: attempt.scenarioId,
      events,
      nowMs: options?.nowMs,
      env: options?.env,
    });
    attempt.engineSessionState = out.nextSessionState;
    this.persistToDisk();

    return {
      callAction: out.callAction,
      runtimeView: toSanitizedRuntimeView(attempt, session),
    };
  }

  getStudentAttemptResultOrThrow(
    user: SessionUser | null,
    attemptId: string,
    nowIso = new Date().toISOString(),
  ): AssessmentSecretEvaluation {
    this.ensureLoaded();
    if (!user || user.role !== "student") {
      throw new AssessmentHttpError(403, "Akses hasil asesmen ditolak.");
    }
    const attempt = this.data.attempts[attemptId];
    if (!attempt || attempt.studentId !== user.id) {
      throw new AssessmentHttpError(
        403,
        "Hasil percobaan tidak ditemukan atau bukan milikmu.",
      );
    }
    const session = this.data.sessions[attempt.assessmentSessionId];
    if (!session) {
      throw new AssessmentHttpError(404, "Sesi asesmen tidak ditemukan.");
    }
    this.autoCloseIfExpired(attempt, session, nowIso);

    if (!session.resultsReleased) {
      throw new AssessmentHttpError(
        403,
        "Hasil asesmen dikunci sampai gurumu merilis penilaian.",
      );
    }

    const evaluation = this.data.evaluations[attempt.id];
    if (!evaluation) {
      throw new AssessmentHttpError(403, "Percobaan asesmen belum selesai dikirim.");
    }
    return evaluation;
  }

  listStudentAssessmentHistory(
    user: SessionUser | null,
    nowIso = new Date().toISOString(),
  ): StudentAssessmentHistoryView[] {
    this.ensureLoaded();
    if (!user || user.role !== "student") return [];

    const ownAttempts = Object.values(this.data.attempts)
      .filter((a) => a.studentId === user.id)
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));

    return ownAttempts.flatMap((attempt) => {
      const session = this.data.sessions[attempt.assessmentSessionId];
      if (!session) return [];
      this.autoCloseIfExpired(attempt, session, nowIso);

      const pkg = getScenarioById(attempt.scenarioId);
      const neutralScenarioName =
        getScenarioPreChatBriefingConfig(pkg).neutralCardTitle;
      const evalRecord = this.data.evaluations[attempt.id];

      return [
        {
          attemptId: attempt.id,
          sessionId: session.id,
          sessionTitle: session.title,
          sessionLabel: session.label,
          scenarioId: attempt.scenarioId,
          neutralScenarioName,
          status: attempt.status,
          startedAt: attempt.startedAt,
          endedAt: attempt.endedAt,
          resultsReleased: session.resultsReleased,
          releasedResult:
            session.resultsReleased && evalRecord
              ? {
                scoreTotal: evalRecord.scoreTotal,
                scoreResponse: evalRecord.scoreResponse,
                scoreForensic: evalRecord.scoreForensic,
                scoreEfficiency: evalRecord.scoreEfficiency,
                scorePenalty: evalRecord.scorePenalty,
                hasCompromised: evalRecord.hasCompromised,
                finalNode: evalRecord.finalNode,
                initialWallet: evalRecord.initialWallet,
                finalWallet: evalRecord.finalWallet,
                coachSummary: evalRecord.coachSummary,
                teacherNote: evalRecord.teacherNote,
              }
              : null,
        },
      ];
    });
  }

  getAttemptRecordForServerCheck(attemptId: string): {
    studentId: string;
    status: AssessmentAttemptRecordStatus;
    scenarioId: ScenarioId;
  } | null {
    this.ensureLoaded();
    const rec = this.data.attempts[attemptId];
    if (!rec) return null;
    return {
      studentId: rec.studentId,
      status: rec.status,
      scenarioId: rec.scenarioId,
    };
  }

  resetDemoAttemptForDevPreview(studentId: string, sessionId: string): void {
    this.ensureLoaded();
    for (const [attId, att] of Object.entries(this.data.attempts)) {
      if (att.studentId === studentId && att.assessmentSessionId === sessionId) {
        delete this.data.attempts[attId];
        delete this.data.evaluations[attId];
      }
    }
    const session = this.data.sessions[sessionId];
    if (session) {
      session.resultsReleased = false;
      session.status = "open";
    }
    this.persistToDisk();
  }
}

const globalAssessmentStoreHolder = globalThis as typeof globalThis & {
  __defaultAssessmentStore?: LocalAssessmentStore;
};

export const defaultAssessmentStore: LocalAssessmentStore =
  globalAssessmentStoreHolder.__defaultAssessmentStore ??
  (globalAssessmentStoreHolder.__defaultAssessmentStore =
    new LocalAssessmentStore());
