import fs from "node:fs";
import path from "node:path";
import { resolveRuntimeCachePath } from "../runtime-cache-path";
import type { TurnDebugTrace } from "../../features/simulator/contracts/ai-conversation-contracts";
import type {
  IntentClassificationResult,
  SimulatorSessionState,
} from "../../features/simulator/contracts/engine-contracts";
import type { ScenarioId } from "../../features/simulator/engine/types";
import type {
  SimIntentCategory,
  SimNodeCode,
} from "../../features/sim/nodes";
import type { SimMode } from "../../features/sim/score";
import type { SessionUser } from "../../types";

export class SimulatorDebugHttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "SimulatorDebugHttpError";
    this.status = status;
  }
}

export function isSimulatorDebugFlagEnabled(
  rawFlag = process.env.SIMULATOR_DEBUG,
): boolean {
  return rawFlag === "true";
}

export function assertTeacherSimulatorDebugAccess(
  user: SessionUser | null | undefined,
  rawFlag = process.env.SIMULATOR_DEBUG,
): asserts user is SessionUser {
  if (!user || user.role !== "admin") {
    throw new SimulatorDebugHttpError(
      403,
      "Akses ditolak (403): halaman diagnostik hanya untuk Guru atau Admin.",
    );
  }
  if (!isSimulatorDebugFlagEnabled(rawFlag)) {
    throw new SimulatorDebugHttpError(
      403,
      "Fitur diagnostik nonaktif (403): atur SIMULATOR_DEBUG=true pada lingkungan server.",
    );
  }
}

export interface StoredTurnClassificationReason {
  confidence: number;
  matchedKeywords: string[];
  matchedPhrases: string[];
  isAmbiguous: boolean;
  negationDetected: boolean;
  secondaryIntent?: string;
}

export interface StoredTurnDebugEntry {
  trace: TurnDebugTrace;
  panicDelta: number;
  classificationReason: StoredTurnClassificationReason;
  recordedAt: string;
}

export type VoiceSourceKind = "tts" | "clip" | "none";

export type CallInitiatorDirection = "student_initiated" | "scammer_initiated";

export interface StoredCallTurnTelemetry {
  callId: string;
  turnIndex: number;
  speaker: "scammer" | "student";
  text: string;
  voiceSource?: VoiceSourceKind;
  fallbackReason?: string | null;
  voiceProvider?: string | null;
  voiceName?: string | null;
  recordedAt: string;
}

export type CallLogPillStatus =
  | "ongoing"
  | "answered"
  | "unanswered"
  | "unconnected";

export interface StoredCallLogRecord {
  callId: string;
  direction: CallInitiatorDirection;
  answered: boolean;
  status?: Exclude<CallLogPillStatus, "ongoing">;
  durationSeconds: number;
  startedAt: string;
  endedAt: string;
  entries: StoredCallTurnTelemetry[];
}

export interface StoredCoachNoteTelemetry {
  noteId: string;
  turnNumber: number;
  text: string;
  shownAt: string;
  openedByStudent: boolean;
  openedAt: string | null;
}

export interface SanitizedCallLogSummary {
  id: string;
  answered: boolean;
  status?: Exclude<CallLogPillStatus, "ongoing">;
  durationSeconds: number;
  startedAt?: string;
  endedAt: string;
}

export interface ServerTrackedEduHudState {
  initialWallet: number;
  wallet: number;
  integ: number;
  panic: number;
  pts: number;
  inspectedClues: string[];
  apkCancelledCount: number;
  callLogSummaries?: SanitizedCallLogSummary[];
  currentNode?: SimNodeCode;
  turnCount?: number;
  offCount?: number;
  penalty?: boolean;
  turnHistory?: Array<{
    code: SimNodeCode;
    i: SimIntentCategory;
    act?: boolean;
  }>;
}

export interface StoredAttemptDebugRecord {
  attemptId: string;
  userId: string;
  userDisplayName: string;
  scenarioId: ScenarioId;
  mode: SimMode;
  startedAt: string;
  updatedAt: string;
  engineSessionState?: SimulatorSessionState;
  eduHud?: ServerTrackedEduHudState;
  turns: StoredTurnDebugEntry[];
  voiceTurns?: StoredCallTurnTelemetry[];
  callLogs?: StoredCallLogRecord[];
  coachNoteEvents?: StoredCoachNoteTelemetry[];
}

interface PersistedDebugStorePayload {
  schemaVersion: 1;
  records: Record<string, StoredAttemptDebugRecord>;
}

const DEFAULT_PERSIST_PATH = resolveRuntimeCachePath(
  "simulator-debug-store-v1.json",
);

export function buildClassificationReasonSnapshot(
  classification: IntentClassificationResult,
): StoredTurnClassificationReason {
  return {
    confidence: classification.confidence,
    matchedKeywords: [...classification.matchedKeywords],
    matchedPhrases: [...classification.matchedPhrases],
    isAmbiguous: classification.isAmbiguous,
    negationDetected: classification.negationDetected,
    ...(classification.secondaryIntent
      ? { secondaryIntent: classification.secondaryIntent }
      : {}),
  };
}

export class LocalSimulatorDebugStore {
  private readonly persistPath: string | null;
  private loaded = false;
  private lastMtimeMs = -1;
  private data: PersistedDebugStorePayload = {
    schemaVersion: 1,
    records: {},
  };

  constructor(options?: { persistPath?: string | null }) {
    this.persistPath =
      options?.persistPath === undefined
        ? DEFAULT_PERSIST_PATH
        : options.persistPath;
  }

  private ensureLoaded(): void {
    if (!this.persistPath) {
      this.loaded = true;
      return;
    }
    try {
      if (fs.existsSync(this.persistPath)) {
        const stat = fs.statSync(this.persistPath);
        if (!this.loaded || stat.mtimeMs !== this.lastMtimeMs) {
          const raw = fs.readFileSync(this.persistPath, "utf8");
          const parsed = JSON.parse(raw) as Partial<PersistedDebugStorePayload>;
          if (parsed && parsed.schemaVersion === 1 && parsed.records) {
            this.data = {
              schemaVersion: 1,
              records: parsed.records,
            };
          }
          this.lastMtimeMs = stat.mtimeMs;
        }
      }
    } catch {
      // Gunakan memori kosong bila berkas cache belum tersedia
    }
    this.loaded = true;
  }

  private persist(): void {
    if (!this.persistPath) return;
    try {
      fs.mkdirSync(path.dirname(this.persistPath), { recursive: true });
      // Jaga ukuran cache tetap ringkas (maks 120 sesi terbaru)
      const keys = Object.keys(this.data.records);
      if (keys.length > 120) {
        const sorted = keys.sort(
          (a, b) =>
            Date.parse(this.data.records[b]!.updatedAt) -
            Date.parse(this.data.records[a]!.updatedAt),
        );
        const nextRecords: Record<string, StoredAttemptDebugRecord> = {};
        for (const key of sorted.slice(0, 120)) {
          nextRecords[key] = this.data.records[key]!;
        }
        this.data.records = nextRecords;
      }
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

  upsertSessionSnapshot(params: {
    attemptId: string;
    userId: string;
    userDisplayName: string;
    scenarioId: ScenarioId;
    mode: SimMode;
    engineSessionState?: SimulatorSessionState;
    eduHud?: ServerTrackedEduHudState;
    nowIso?: string;
  }): StoredAttemptDebugRecord {
    this.ensureLoaded();
    const nowIso = params.nowIso ?? new Date().toISOString();
    const existing = this.data.records[params.attemptId];
    const next: StoredAttemptDebugRecord = {
      attemptId: params.attemptId,
      userId: params.userId,
      userDisplayName: params.userDisplayName,
      scenarioId: params.scenarioId,
      mode: params.mode,
      startedAt: existing?.startedAt ?? nowIso,
      updatedAt: nowIso,
      engineSessionState:
        params.engineSessionState ?? existing?.engineSessionState,
      eduHud: params.eduHud ?? existing?.eduHud,
      turns: existing?.turns ? [...existing.turns] : [],
      voiceTurns: existing?.voiceTurns ? [...existing.voiceTurns] : [],
      callLogs: existing?.callLogs ? [...existing.callLogs] : [],
      coachNoteEvents: existing?.coachNoteEvents
        ? [...existing.coachNoteEvents]
        : [],
    };
    this.data.records[params.attemptId] = next;
    this.persist();
    return next;
  }

  appendTurnTrace(params: {
    attemptId: string;
    userId: string;
    userDisplayName: string;
    scenarioId: ScenarioId;
    mode: SimMode;
    engineSessionState?: SimulatorSessionState;
    eduHud?: ServerTrackedEduHudState;
    trace: TurnDebugTrace;
    classification: IntentClassificationResult;
    panicDelta: number;
    nowIso?: string;
  }): StoredAttemptDebugRecord {
    this.ensureLoaded();
    const nowIso = params.nowIso ?? new Date().toISOString();
    const existing = this.data.records[params.attemptId];
    const turns = existing?.turns ? [...existing.turns] : [];
    turns.push({
      trace: params.trace,
      panicDelta: params.panicDelta,
      classificationReason: buildClassificationReasonSnapshot(
        params.classification,
      ),
      recordedAt: nowIso,
    });

    const next: StoredAttemptDebugRecord = {
      attemptId: params.attemptId,
      userId: params.userId,
      userDisplayName: params.userDisplayName,
      scenarioId: params.scenarioId,
      mode: params.mode,
      startedAt: existing?.startedAt ?? nowIso,
      updatedAt: nowIso,
      engineSessionState:
        params.engineSessionState ?? existing?.engineSessionState,
      eduHud: params.eduHud ?? existing?.eduHud,
      turns,
      voiceTurns: existing?.voiceTurns ? [...existing.voiceTurns] : [],
      callLogs: existing?.callLogs ? [...existing.callLogs] : [],
      coachNoteEvents: existing?.coachNoteEvents
        ? [...existing.coachNoteEvents]
        : [],
    };
    this.data.records[params.attemptId] = next;
    this.persist();
    return next;
  }

  recordVoiceTurnTelemetry(params: {
    attemptId: string;
    callId: string;
    turnIndex: number;
    text: string;
    voiceSource: VoiceSourceKind;
    fallbackReason?: string | null;
    voiceProvider?: string | null;
    voiceName?: string | null;
    scenarioId?: ScenarioId;
    mode?: SimMode;
    nowIso?: string;
  }): StoredCallTurnTelemetry {
    this.ensureLoaded();
    const nowIso = params.nowIso ?? new Date().toISOString();
    let rec = this.data.records[params.attemptId];
    if (!rec) {
      rec = {
        attemptId: params.attemptId,
        userId: "anon-student",
        userDisplayName: "Siswa",
        scenarioId: params.scenarioId ?? "SC-01",
        mode: params.mode ?? "edu",
        startedAt: nowIso,
        updatedAt: nowIso,
        turns: [],
        voiceTurns: [],
        callLogs: [],
        coachNoteEvents: [],
      };
    }
    const voiceTurns = rec.voiceTurns ? [...rec.voiceTurns] : [];
    const entry: StoredCallTurnTelemetry = {
      callId: params.callId,
      turnIndex: params.turnIndex,
      speaker: "scammer",
      text: params.text,
      voiceSource: params.voiceSource,
      fallbackReason:
        params.voiceSource === "tts" ? null : (params.fallbackReason ?? "UNKNOWN"),
      voiceProvider: params.voiceProvider ?? null,
      voiceName: params.voiceName ?? null,
      recordedAt: nowIso,
    };
    const existingIdx = voiceTurns.findIndex(
      (vt) => vt.callId === params.callId && vt.turnIndex === params.turnIndex,
    );
    if (existingIdx >= 0) {
      voiceTurns[existingIdx] = entry;
    } else {
      voiceTurns.push(entry);
    }
    this.data.records[params.attemptId] = {
      ...rec,
      updatedAt: nowIso,
      voiceTurns,
    };
    this.persist();
    return entry;
  }

  upsertCallLogRecord(params: {
    attemptId: string;
    callLog: StoredCallLogRecord;
    scenarioId?: ScenarioId;
    mode?: SimMode;
    nowIso?: string;
  }): StoredCallLogRecord {
    this.ensureLoaded();
    const nowIso = params.nowIso ?? new Date().toISOString();
    let rec = this.data.records[params.attemptId];
    if (!rec) {
      rec = {
        attemptId: params.attemptId,
        userId: "anon-student",
        userDisplayName: "Siswa",
        scenarioId: params.scenarioId ?? "SC-01",
        mode: params.mode ?? "edu",
        startedAt: nowIso,
        updatedAt: nowIso,
        turns: [],
        voiceTurns: [],
        callLogs: [],
        coachNoteEvents: [],
      };
    }
    const voiceTurns = rec.voiceTurns ?? [];
    const enrichedEntries: StoredCallTurnTelemetry[] = params.callLog.entries.map(
      (item) => {
        if (item.speaker !== "scammer") return item;
        const serverTurn = voiceTurns.find(
          (vt) =>
            vt.callId === params.callLog.callId &&
            vt.turnIndex === item.turnIndex,
        );
        const resolvedSource =
          item.voiceSource ?? serverTurn?.voiceSource ?? "tts";
        const resolvedReason =
          resolvedSource === "tts"
            ? null
            : (item.fallbackReason ??
              serverTurn?.fallbackReason ??
              "CLIENT_FALLBACK");
        return {
          ...item,
          voiceSource: resolvedSource,
          fallbackReason: resolvedReason,
          voiceProvider: item.voiceProvider ?? serverTurn?.voiceProvider ?? null,
          voiceName: item.voiceName ?? serverTurn?.voiceName ?? null,
        };
      },
    );

    const normalizedLog: StoredCallLogRecord = {
      ...params.callLog,
      entries: enrichedEntries,
    };

    const callLogs = rec.callLogs ? [...rec.callLogs] : [];
    const idx = callLogs.findIndex((c) => c.callId === normalizedLog.callId);
    if (idx >= 0) {
      callLogs[idx] = normalizedLog;
    } else {
      callLogs.push(normalizedLog);
    }

    this.data.records[params.attemptId] = {
      ...rec,
      updatedAt: nowIso,
      callLogs,
    };
    this.persist();
    return normalizedLog;
  }

  recordCoachNotesShown(params: {
    attemptId: string;
    notes: ReadonlyArray<{
      noteId: string;
      turnNumber: number;
      text: string;
      shownAt?: string;
    }>;
    nowIso?: string;
  }): void {
    this.ensureLoaded();
    const rec = this.data.records[params.attemptId];
    if (!rec || rec.mode === "exam" || params.notes.length === 0) return;
    const nowIso = params.nowIso ?? new Date().toISOString();
    const events = rec.coachNoteEvents ? [...rec.coachNoteEvents] : [];
    let changed = false;
    for (const note of params.notes) {
      if (!events.some((ev) => ev.noteId === note.noteId)) {
        events.push({
          noteId: note.noteId,
          turnNumber: note.turnNumber,
          text: note.text,
          shownAt: note.shownAt ?? nowIso,
          openedByStudent: false,
          openedAt: null,
        });
        changed = true;
      }
    }
    if (changed) {
      this.data.records[params.attemptId] = {
        ...rec,
        updatedAt: nowIso,
        coachNoteEvents: events,
      };
      this.persist();
    }
  }

  markCoachNotesOpened(params: {
    attemptId: string;
    noteIds?: readonly string[];
    nowIso?: string;
  }): void {
    this.ensureLoaded();
    const rec = this.data.records[params.attemptId];
    if (!rec || !rec.coachNoteEvents || rec.coachNoteEvents.length === 0) return;
    const nowIso = params.nowIso ?? new Date().toISOString();
    const idFilter =
      params.noteIds && params.noteIds.length > 0
        ? new Set(params.noteIds)
        : null;
    let changed = false;
    const nextEvents = rec.coachNoteEvents.map((ev) => {
      if (idFilter && !idFilter.has(ev.noteId)) return ev;
      if (ev.openedByStudent) return ev;
      changed = true;
      return {
        ...ev,
        openedByStudent: true,
        openedAt: nowIso,
      };
    });
    if (changed) {
      this.data.records[params.attemptId] = {
        ...rec,
        updatedAt: nowIso,
        coachNoteEvents: nextEvents,
      };
      this.persist();
    }
  }

  /** Digunakan khusus oleh handler server percakapan untuk membaca state otoritatif milik pengguna yang sama. */
  getServerSessionRecord(attemptId: string): StoredAttemptDebugRecord | null {
    this.ensureLoaded();
    return this.data.records[attemptId] ?? null;
  }

  /** Hanya boleh dipanggil oleh halaman/endpoint guru setelah lolos assertTeacherSimulatorDebugAccess. */
  getAttemptDebugForTeacherOrThrow(
    user: SessionUser | null | undefined,
    attemptId: string,
    rawFlag = process.env.SIMULATOR_DEBUG,
  ): StoredAttemptDebugRecord | null {
    assertTeacherSimulatorDebugAccess(user, rawFlag);
    this.ensureLoaded();
    return this.data.records[attemptId] ?? null;
  }

  listRecentAttemptsForTeacherOrThrow(
    user: SessionUser | null | undefined,
    rawFlag = process.env.SIMULATOR_DEBUG,
  ): Array<Omit<StoredAttemptDebugRecord, "engineSessionState">> {
    assertTeacherSimulatorDebugAccess(user, rawFlag);
    this.ensureLoaded();
    return Object.values(this.data.records)
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
      .map(({ engineSessionState: _ignored, ...rest }) => rest);
  }
}

const globalDebugStoreHolder = globalThis as typeof globalThis & {
  __defaultSimulatorDebugStore?: LocalSimulatorDebugStore;
};

export const defaultSimulatorDebugStore: LocalSimulatorDebugStore =
  globalDebugStoreHolder.__defaultSimulatorDebugStore ??
  (globalDebugStoreHolder.__defaultSimulatorDebugStore =
    new LocalSimulatorDebugStore());
