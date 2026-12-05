import fs from "node:fs";
import path from "node:path";
import { resolveRuntimeCachePath } from "../runtime-cache-path";
import { isScenarioPlayable } from "../../features/simulator/scenarios/registry";
import type { ScenarioId } from "../../types";

export type EduAttemptStatus = "in_progress" | "completed" | "abandoned";
export type EduAttemptOutcome = "aman" | "terjebak";

/**
 * Catatan ringkas satu sesi simulasi Mode Edukasi milik siswa.
 * Hanya ringkasan (tanpa isi chat): dipakai Beranda, Riwayat, dan level Detektif.
 */
export interface EduAttemptRecord {
  id: string;
  userId: string;
  scenarioId: ScenarioId;
  status: EduAttemptStatus;
  startedAt: string;
  updatedAt: string;
  endedAt?: string;
  turnCount: number;
  evidenceInspected: number;
  outcome?: EduAttemptOutcome;
  coachNotes?: string[];
}

interface PersistedEduAttemptData {
  attempts: Record<string, EduAttemptRecord>;
}

/** Percakapan yang tidak disentuh selama 24 jam dianggap ditinggalkan. */
export const EDU_ATTEMPT_STALE_MS = 24 * 3600_000;

const SESSION_ID_PATTERN = /^[A-Za-z0-9._:-]{4,120}$/;
const SCENARIO_ID_PATTERN = /^SC-0[1-8]$/;
const MAX_TURNS = 200;
const MAX_EVIDENCE = 10;

function clampInt(raw: unknown, max: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(max, Math.round(raw)));
}

function validIso(raw: unknown, maxMs: number): string | null {
  if (typeof raw !== "string") return null;
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms) || ms > maxMs) return null;
  return new Date(ms).toISOString();
}

/**
 * Penyimpanan ringkasan simulasi Mode Edukasi sisi server lokal.
 * Tidak menyentuh mesin simulasi, skor, maupun aturan asesmen.
 */
export class LocalEduAttemptStore {
  private readonly persistPath: string | null;
  private data: PersistedEduAttemptData = { attempts: {} };
  private loaded = false;
  private lastMtimeMs = -1;

  constructor(options?: { persistPath?: string | null }) {
    const defaultPath = resolveRuntimeCachePath("edu-attempts-local.json");
    this.persistPath =
      options && "persistPath" in options
        ? (options.persistPath ?? null)
        : defaultPath;
  }

  /** Muat ulang bila berkas berubah (route API dan halaman bisa memakai instance berbeda). */
  private ensureFresh(): void {
    if (!this.persistPath) {
      this.loaded = true;
      return;
    }
    try {
      if (!fs.existsSync(this.persistPath)) {
        this.loaded = true;
        return;
      }
      const mtime = fs.statSync(this.persistPath).mtimeMs;
      if (this.loaded && mtime === this.lastMtimeMs) return;
      const parsed = JSON.parse(
        fs.readFileSync(this.persistPath, "utf8"),
      ) as Partial<PersistedEduAttemptData>;
      if (parsed && typeof parsed === "object") {
        this.data = { attempts: parsed.attempts ?? {} };
      }
      this.lastMtimeMs = mtime;
    } catch {
      // Gunakan state yang ada bila berkas belum ada atau korup
    }
    this.loaded = true;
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
      // Abaikan bila direktori read-only
    }
  }

  /**
   * Menerima laporan ringkas dari klien siswa. Semua nilai divalidasi dan dibatasi.
   * Catatan yang sudah selesai atau ditinggalkan tidak dapat diubah lagi.
   */
  upsertFromClient(
    userId: string,
    raw: unknown,
    nowIso = new Date().toISOString(),
  ): EduAttemptRecord | null {
    this.ensureFresh();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const body = raw as Record<string, unknown>;

    const sessionId =
      typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    const scenarioId =
      typeof body.scenarioId === "string" ? body.scenarioId.trim() : "";
    const status = body.status;
    if (!SESSION_ID_PATTERN.test(sessionId)) return null;
    if (!SCENARIO_ID_PATTERN.test(scenarioId)) return null;
    if (!isScenarioPlayable(scenarioId as ScenarioId)) return null;
    if (
      status !== "in_progress" &&
      status !== "completed" &&
      status !== "abandoned"
    ) {
      return null;
    }

    const nowMs = Date.parse(nowIso);
    const key = `${userId}::${sessionId}`;
    const existing = this.data.attempts[key];
    if (existing && existing.status !== "in_progress") return existing;

    const turnCount = clampInt(body.turnCount, MAX_TURNS);
    const evidenceInspected = clampInt(body.evidenceInspected, MAX_EVIDENCE);
    const startedAt =
      existing?.startedAt ??
      validIso(body.startedAt, nowMs + 5 * 60_000) ??
      nowIso;

    if (!existing && status === "in_progress") {
      for (const other of Object.values(this.data.attempts)) {
        if (
          other.userId === userId &&
          other.scenarioId === scenarioId &&
          other.status === "in_progress"
        ) {
          other.status = "abandoned";
          other.endedAt = nowIso;
          other.updatedAt = nowIso;
        }
      }
    }

    const rawCoachNotes = Array.isArray(body.coachNotes)
      ? body.coachNotes
          .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
          .slice(0, 20)
          .map((v) => v.trim().slice(0, 260))
      : undefined;

    const record: EduAttemptRecord = {
      id: sessionId,
      userId,
      scenarioId: scenarioId as ScenarioId,
      status,
      startedAt,
      updatedAt: nowIso,
      endedAt: status === "in_progress" ? undefined : nowIso,
      turnCount: Math.max(existing?.turnCount ?? 0, turnCount),
      evidenceInspected: Math.max(
        existing?.evidenceInspected ?? 0,
        evidenceInspected,
      ),
      outcome:
        status === "completed"
          ? body.outcome === "terjebak"
            ? "terjebak"
            : "aman"
          : undefined,
      coachNotes:
        rawCoachNotes && rawCoachNotes.length > 0
          ? rawCoachNotes
          : existing?.coachNotes,
    };
    this.data.attempts[key] = record;
    this.persistToDisk();
    return record;
  }

  /** Semua catatan milik siswa, terbaru lebih dulu. Percakapan basi dianggap ditinggalkan. */
  listForUser(
    userId: string,
    nowIso = new Date().toISOString(),
  ): EduAttemptRecord[] {
    this.ensureFresh();
    const nowMs = Date.parse(nowIso);
    return Object.values(this.data.attempts)
      .filter((a) => a.userId === userId)
      .map((a) =>
        a.status === "in_progress" &&
        nowMs - Date.parse(a.updatedAt) > EDU_ATTEMPT_STALE_MS
          ? { ...a, status: "abandoned" as const, endedAt: a.updatedAt }
          : a,
      )
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  }

  getLatestInProgress(
    userId: string,
    nowIso = new Date().toISOString(),
  ): EduAttemptRecord | null {
    return (
      this.listForUser(userId, nowIso).find((a) => a.status === "in_progress") ??
      null
    );
  }
}

const globalEduStoreHolder = globalThis as typeof globalThis & {
  __defaultEduAttemptStore?: LocalEduAttemptStore;
};

export const defaultEduAttemptStore: LocalEduAttemptStore =
  globalEduStoreHolder.__defaultEduAttemptStore ??
  (globalEduStoreHolder.__defaultEduAttemptStore = new LocalEduAttemptStore());
