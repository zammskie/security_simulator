import fs from "node:fs";
import path from "node:path";
import type { TurnDebugTrace } from "../../features/simulator/contracts/ai-conversation-contracts";
import type {
  IntentClassificationResult,
  SimulatorSessionState,
} from "../../features/simulator/contracts/engine-contracts";
import type { ScenarioId } from "../../features/simulator/engine/types";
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

export interface ServerTrackedEduHudState {
  initialWallet: number;
  wallet: number;
  integ: number;
  panic: number;
  pts: number;
  inspectedClues: string[];
  apkCancelledCount: number;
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
}

interface PersistedDebugStorePayload {
  schemaVersion: 1;
  records: Record<string, StoredAttemptDebugRecord>;
}

const DEFAULT_PERSIST_PATH = path.resolve(
  process.cwd(),
  ".next",
  "cache",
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
    };
    this.data.records[params.attemptId] = next;
    this.persist();
    return next;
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

export const defaultSimulatorDebugStore = new LocalSimulatorDebugStore();
