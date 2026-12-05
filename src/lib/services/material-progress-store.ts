import fs from "node:fs";
import path from "node:path";
import { resolveRuntimeCachePath } from "../runtime-cache-path";
import { MATERIAL_READS } from "../../data/history";
import { getMaterialCardDeck } from "../../data/materials/cards";
import {
  getVisibleMaterialStepCount,
  isValidVisibleStepId,
} from "../../data/materials/visible-steps";
import type { MaterialReadingStatus } from "../../types";

export const MATERIAL_SECTION_POINTS = 10;
export const MATERIAL_COMPLETION_BONUS_POINTS = 20;
export const MATERIAL_COMPLETE_RECORD_ID = "__material_complete__";

export interface SectionProgressRecord {
  userId: string;
  materialId: string;
  sectionId: string;
  completedAt: string;
  pointsAwarded: number;
  quizFirstTryCorrect?: boolean;
  redFlagsFound?: number;
}

export interface MaterialCheckpointRecord {
  userId: string;
  materialId: string;
  lastCardIndex: number;
  cardDwellMs: Record<string, number>;
  updatedAt: string;
}

const MATERIAL_STORE_SCHEMA_VERSION = 2;

interface PersistedMaterialStoreData {
  schemaVersion?: number;
  seededUsers: Record<string, boolean>;
  sectionRecords: Record<string, SectionProgressRecord>;
  checkpoints: Record<string, MaterialCheckpointRecord>;
}

export interface ComputedMaterialProgressSummary {
  materialId: string;
  status: MaterialReadingStatus;
  readAt?: string;
  completedSectionIds: string[];
  completedSectionCount: number;
  totalSectionCount: number;
  lastCardIndex: number;
  totalCardCount: number;
  pointsEarned: number;
  lastOpenedAt?: string;
}

export interface SectionCompletionResult {
  ok: boolean;
  pointsJustAwarded: number;
  sectionPointsAwarded: number;
  bonusPointsAwarded: number;
  alreadyCompleted: boolean;
  materialJustCompleted: boolean;
  summary: ComputedMaterialProgressSummary;
  totalMaterialPoints: number;
}

function makeSectionKey(userId: string, materialId: string, sectionId: string): string {
  return `${userId}::${materialId}::${sectionId}`;
}

function makeCheckpointKey(userId: string, materialId: string): string {
  return `${userId}::${materialId}`;
}

function clampDwellMs(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(300_000, Math.round(raw)));
}

/**
 * Penyimpanan progres materi sisi server lokal (idempoten, anti-manipulasi klien).
 * Angka poin dihitung 100% di server berdasarkan aturan tetap (+10 per bagian, +20 bonus selesai materi).
 */
export class LocalMaterialProgressStore {
  private readonly persistPath: string | null;
  private data: PersistedMaterialStoreData = {
    schemaVersion: MATERIAL_STORE_SCHEMA_VERSION,
    seededUsers: {},
    sectionRecords: {},
    checkpoints: {},
  };
  private loaded = false;
  private lastMtimeMs = -1;

  constructor(options?: { persistPath?: string | null; seedFromMockReads?: boolean }) {
    const defaultPath = resolveRuntimeCachePath("material-progress-local.json");
    this.persistPath =
      options && "persistPath" in options ? (options.persistPath ?? null) : defaultPath;
    this.seedFromMockReads = options?.seedFromMockReads ?? false;
  }

  private readonly seedFromMockReads: boolean;

  private ensureLoaded(): void {
    if (!this.persistPath) {
      this.loaded = true;
      return;
    }

    try {
      if (fs.existsSync(this.persistPath)) {
        const mtime = fs.statSync(this.persistPath).mtimeMs;
        if (this.loaded && mtime === this.lastMtimeMs) return;
        const raw = fs.readFileSync(this.persistPath, "utf8");
        const parsed = JSON.parse(raw) as Partial<PersistedMaterialStoreData>;
        if (
          parsed &&
          typeof parsed === "object" &&
          parsed.schemaVersion === MATERIAL_STORE_SCHEMA_VERSION
        ) {
          this.data = {
            schemaVersion: MATERIAL_STORE_SCHEMA_VERSION,
            seededUsers: parsed.seededUsers ?? {},
            sectionRecords: parsed.sectionRecords ?? {},
            checkpoints: parsed.checkpoints ?? {},
          };
        } else {
          this.data = {
            schemaVersion: MATERIAL_STORE_SCHEMA_VERSION,
            seededUsers: {},
            sectionRecords: {},
            checkpoints: {},
          };
        }
        this.lastMtimeMs = mtime;
      } else if (this.loaded && this.lastMtimeMs !== -1) {
        this.data = {
          schemaVersion: MATERIAL_STORE_SCHEMA_VERSION,
          seededUsers: {},
          sectionRecords: {},
          checkpoints: {},
        };
        this.lastMtimeMs = -1;
      }
    } catch {
      // Gunakan state kosong jika file cache belum ada atau korup
    }
    this.loaded = true;
  }

  private persistToDisk(): void {
    if (!this.persistPath) return;
    try {
      fs.mkdirSync(path.dirname(this.persistPath), { recursive: true });
      fs.writeFileSync(this.persistPath, JSON.stringify(this.data, null, 2), "utf8");
      this.lastMtimeMs = fs.statSync(this.persistPath).mtimeMs;
    } catch {
      // Abaikan jika direktori read-only
    }
  }

  private ensureUserSeeded(userId: string, extraCompletedIds: string[] = []): void {
    this.ensureLoaded();
    if (this.seedFromMockReads && !this.data.seededUsers[userId]) {
      this.data.seededUsers[userId] = true;
      const initialReads = MATERIAL_READS.filter((r) => r.studentId === userId);
      for (const read of initialReads) {
        this.seedCompletedMaterialSilently(userId, read.materialId, read.readAt);
      }
      this.persistToDisk();
    }

    for (const extraId of extraCompletedIds) {
      this.seedCompletedMaterialSilently(userId, extraId, new Date().toISOString());
    }
  }

  private seedCompletedMaterialSilently(
    userId: string,
    materialId: string,
    completedAt: string,
  ): void {
    const deck = getMaterialCardDeck(materialId);
    if (!deck) return;
    for (const sec of deck.bagian) {
      const key = makeSectionKey(userId, deck.id, sec.id);
      if (!this.data.sectionRecords[key]) {
        this.data.sectionRecords[key] = {
          userId,
          materialId: deck.id,
          sectionId: sec.id,
          completedAt,
          pointsAwarded: MATERIAL_SECTION_POINTS,
        };
      }
    }
    const bonusKey = makeSectionKey(userId, deck.id, MATERIAL_COMPLETE_RECORD_ID);
    if (!this.data.sectionRecords[bonusKey]) {
      this.data.sectionRecords[bonusKey] = {
        userId,
        materialId: deck.id,
        sectionId: MATERIAL_COMPLETE_RECORD_ID,
        completedAt,
        pointsAwarded: MATERIAL_COMPLETION_BONUS_POINTS,
      };
    }
  }

  getMaterialSummary(
    userId: string,
    materialId: string,
    extraCompletedIds: string[] = [],
  ): ComputedMaterialProgressSummary {
    this.ensureUserSeeded(userId, extraCompletedIds);
    const deck = getMaterialCardDeck(materialId);
    if (!deck) {
      return {
        materialId,
        status: "belum",
        completedSectionIds: [],
        completedSectionCount: 0,
        totalSectionCount: 1,
        lastCardIndex: 0,
        totalCardCount: 1,
        pointsEarned: 0,
      };
    }

    const totalSectionCount = deck.bagian.length;
    const totalCardCount = getVisibleMaterialStepCount(deck.id);

    const completedSectionIds: string[] = [];
    let pointsEarned = 0;

    for (const sec of deck.bagian) {
      const rec = this.data.sectionRecords[makeSectionKey(userId, deck.id, sec.id)];
      if (rec) {
        completedSectionIds.push(sec.id);
      }
    }

    const prefix = `${userId}::${deck.id}::`;
    let latestActivityMs = 0;
    let lastOpenedAt: string | undefined;
    for (const [k, rec] of Object.entries(this.data.sectionRecords)) {
      if (k.startsWith(prefix)) {
        pointsEarned += rec.pointsAwarded;
        const ms = Date.parse(rec.completedAt);
        if (Number.isFinite(ms) && ms >= latestActivityMs) {
          latestActivityMs = ms;
          lastOpenedAt = rec.completedAt;
        }
      }
    }

    const completeRec =
      this.data.sectionRecords[
        makeSectionKey(userId, deck.id, MATERIAL_COMPLETE_RECORD_ID)
      ];
    const cp = this.data.checkpoints[makeCheckpointKey(userId, deck.id)];
    if (cp?.updatedAt) {
      const cpMs = Date.parse(cp.updatedAt);
      if (Number.isFinite(cpMs) && cpMs >= latestActivityMs) {
        latestActivityMs = cpMs;
        lastOpenedAt = cp.updatedAt;
      }
    }
    const lastCardIndex = cp
      ? Math.max(0, Math.min(totalCardCount - 1, cp.lastCardIndex))
      : 0;

    let status: MaterialReadingStatus = "belum";
    if (completeRec || completedSectionIds.length >= totalSectionCount) {
      status = "selesai";
    } else if (completedSectionIds.length > 0 || (cp && cp.lastCardIndex > 0)) {
      status = "sedang";
    }

    return {
      materialId: deck.id,
      status,
      readAt: completeRec?.completedAt,
      completedSectionIds,
      completedSectionCount: completedSectionIds.length,
      totalSectionCount,
      lastCardIndex,
      totalCardCount,
      pointsEarned,
      lastOpenedAt,
    };
  }

  getTotalMaterialPoints(userId: string, extraCompletedIds: string[] = []): number {
    this.ensureUserSeeded(userId, extraCompletedIds);
    const prefix = `${userId}::`;
    let total = 0;
    for (const [key, rec] of Object.entries(this.data.sectionRecords)) {
      if (key.startsWith(prefix)) {
        total += rec.pointsAwarded;
      }
    }
    return total;
  }

  /**
   * Menyimpan posisi kartu terakhir & durasi baca per kartu (untuk skripsi 2.3).
   * Mengabaikan segala properti poin dari payload klien.
   */
  saveCheckpointFromClient(
    userId: string,
    rawPayload: Record<string, unknown>,
    nowIso = new Date().toISOString(),
  ): ComputedMaterialProgressSummary | null {
    this.ensureUserSeeded(userId);
    const materialId =
      typeof rawPayload.materialId === "string" ? rawPayload.materialId.trim() : "";
    const deck = getMaterialCardDeck(materialId);
    if (!deck) return null;

    const visibleCount = getVisibleMaterialStepCount(deck.id);
    const rawIdx =
      typeof rawPayload.lastCardIndex === "number" &&
      Number.isFinite(rawPayload.lastCardIndex)
        ? Math.round(rawPayload.lastCardIndex)
        : 0;
    const clampedIdx = Math.max(0, Math.min(visibleCount - 1, rawIdx));

    const cpKey = makeCheckpointKey(userId, deck.id);
    const existing = this.data.checkpoints[cpKey] ?? {
      userId,
      materialId: deck.id,
      lastCardIndex: 0,
      cardDwellMs: {},
      updatedAt: nowIso,
    };

    const cardId =
      typeof rawPayload.cardId === "string" ? rawPayload.cardId.trim() : "";
    const dwellDelta = clampDwellMs(rawPayload.dwellMs);
    const nextDwell = { ...existing.cardDwellMs };
    if (cardId && dwellDelta > 0 && isValidVisibleStepId(deck.id, cardId)) {
      nextDwell[cardId] = (nextDwell[cardId] ?? 0) + dwellDelta;
    }

    this.data.checkpoints[cpKey] = {
      userId,
      materialId: deck.id,
      lastCardIndex: clampedIdx,
      cardDwellMs: nextDwell,
      updatedAt: nowIso,
    };
    this.persistToDisk();

    return this.getMaterialSummary(userId, deck.id);
  }

  /**
   * Mencatat penyelesaian bagian secara SERVER-SIDE dan IDEMPOTEN.
   * Klien hanya mengirim `materialId` & `sectionId` (dan opsional `nextCardIndex`).
   * Segala field poin/userId yang disuntikkan klien diabaikan sepenuhnya.
   */
  completeSectionFromClient(
    userId: string,
    rawPayload: Record<string, unknown>,
    nowIso = new Date().toISOString(),
  ): SectionCompletionResult | null {
    this.ensureUserSeeded(userId);
    const materialId =
      typeof rawPayload.materialId === "string" ? rawPayload.materialId.trim() : "";
    const sectionId =
      typeof rawPayload.sectionId === "string" ? rawPayload.sectionId.trim() : "";

    const deck = getMaterialCardDeck(materialId);
    if (!deck) return null;

    const validSection = deck.bagian.find((s) => s.id === sectionId);
    if (!validSection) return null;

    // Simpan juga checkpoint kartu berikutnya apabila dikirim
    if (typeof rawPayload.nextCardIndex === "number") {
      this.saveCheckpointFromClient(
        userId,
        {
          materialId: deck.id,
          lastCardIndex: rawPayload.nextCardIndex,
          cardId: rawPayload.cardId,
          dwellMs: rawPayload.dwellMs,
        },
        nowIso,
      );
    }

    const secKey = makeSectionKey(userId, deck.id, validSection.id);
    let sectionPointsAwarded = 0;
    let bonusPointsAwarded = 0;
    const alreadyCompleted = Boolean(this.data.sectionRecords[secKey]);

    if (!alreadyCompleted) {
      this.data.sectionRecords[secKey] = {
        userId,
        materialId: deck.id,
        sectionId: validSection.id,
        completedAt: nowIso,
        pointsAwarded: MATERIAL_SECTION_POINTS,
      };
      sectionPointsAwarded = MATERIAL_SECTION_POINTS;
    }

    // Periksa apakah seluruh bagian materi ini sudah selesai
    const allSectionsDone = deck.bagian.every((sec) =>
      Boolean(this.data.sectionRecords[makeSectionKey(userId, deck.id, sec.id)]),
    );

    const bonusKey = makeSectionKey(userId, deck.id, MATERIAL_COMPLETE_RECORD_ID);
    let materialJustCompleted = false;
    if (allSectionsDone && !this.data.sectionRecords[bonusKey]) {
      this.data.sectionRecords[bonusKey] = {
        userId,
        materialId: deck.id,
        sectionId: MATERIAL_COMPLETE_RECORD_ID,
        completedAt: nowIso,
        pointsAwarded: MATERIAL_COMPLETION_BONUS_POINTS,
      };
      bonusPointsAwarded = MATERIAL_COMPLETION_BONUS_POINTS;
      materialJustCompleted = true;
    }

    if (sectionPointsAwarded > 0 || bonusPointsAwarded > 0) {
      this.persistToDisk();
    }

    const summary = this.getMaterialSummary(userId, deck.id);
    const totalMaterialPoints = this.getTotalMaterialPoints(userId);

    return {
      ok: true,
      pointsJustAwarded: sectionPointsAwarded + bonusPointsAwarded,
      sectionPointsAwarded,
      bonusPointsAwarded,
      alreadyCompleted,
      materialJustCompleted,
      summary,
      totalMaterialPoints,
    };
  }

  /**
   * Mencatat waktu terakhir siswa membuka halaman materi (tanpa mengubah status 'belum' atau poin).
   */
  recordMaterialOpened(
    userId: string,
    materialId: string,
    nowIso = new Date().toISOString(),
  ): void {
    this.ensureUserSeeded(userId);
    const deck = getMaterialCardDeck(materialId);
    if (!deck) return;
    const cpKey = makeCheckpointKey(userId, deck.id);
    const existing = this.data.checkpoints[cpKey];
    if (existing) {
      this.data.checkpoints[cpKey] = {
        ...existing,
        updatedAt: nowIso,
      };
    } else {
      this.data.checkpoints[cpKey] = {
        userId,
        materialId: deck.id,
        lastCardIndex: 0,
        cardDwellMs: {},
        updatedAt: nowIso,
      };
    }
    this.persistToDisk();
  }

  getCheckpoint(userId: string, materialId: string): MaterialCheckpointRecord | null {
    this.ensureUserSeeded(userId);
    const deck = getMaterialCardDeck(materialId);
    const id = deck?.id ?? materialId;
    return this.data.checkpoints[makeCheckpointKey(userId, id)] ?? null;
  }

  resetMaterialForDevPreview(userId: string, materialId: string): void {
    this.ensureUserSeeded(userId);
    const deck = getMaterialCardDeck(materialId);
    if (!deck) return;
    const prefix = `${userId}::${deck.id}::`;
    for (const k of Object.keys(this.data.sectionRecords)) {
      if (k.startsWith(prefix)) {
        delete this.data.sectionRecords[k];
      }
    }
    delete this.data.checkpoints[makeCheckpointKey(userId, deck.id)];
    this.persistToDisk();
  }
}

const globalMaterialStoreHolder = globalThis as typeof globalThis & {
  __defaultMaterialProgressStore?: LocalMaterialProgressStore;
};

export const defaultMaterialProgressStore: LocalMaterialProgressStore =
  globalMaterialStoreHolder.__defaultMaterialProgressStore ??
  (globalMaterialStoreHolder.__defaultMaterialProgressStore =
    new LocalMaterialProgressStore());
