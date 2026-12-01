import type { ScenarioId } from "../engine/types";

const LEGACY_STORAGE_PREFIX = "sim-active-session-v2:";
const ACTIVE_STORAGE_PREFIX = "sim-active-session-v3:";

/** Batas usia snapshot lokal saat tab ditinggalkan tanpa aktivitas (20 menit). */
export const MAX_ACTIVE_SESSION_IDLE_MS = 20 * 60 * 1000;

export function getActiveSessionStorageKey(
  scenarioId: ScenarioId,
  userId = "anon-student",
): string {
  const safeUser = userId.trim() || "anon-student";
  return `${ACTIVE_STORAGE_PREFIX}${safeUser}:${scenarioId}`;
}

/**
 * Menghapus snapshot sesi aktif lokal (termasuk kunci versi lama v2 yang belum
 * terikat ke userId) agar pembukaan simulasi baru tidak pernah memulihkan sesi usang.
 */
export function clearSavedEduSimulatorSessions(scenarioId?: ScenarioId): void {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const key = window.sessionStorage.key(i);
      if (!key) continue;
      if (key.startsWith(LEGACY_STORAGE_PREFIX)) {
        if (!scenarioId || key.endsWith(`:${scenarioId}`)) {
          keysToRemove.push(key);
        }
      } else if (key.startsWith(ACTIVE_STORAGE_PREFIX)) {
        if (!scenarioId || key.endsWith(`:${scenarioId}`)) {
          keysToRemove.push(key);
        }
      }
    }
    for (const k of keysToRemove) {
      window.sessionStorage.removeItem(k);
    }
  } catch {
    // Abaikan bila sessionStorage tidak tersedia
  }
}

export function purgeLegacyUnscopedSimulatorStorage(): void {
  if (typeof window === "undefined") return;
  try {
    const legacyKeys: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const key = window.sessionStorage.key(i);
      if (key && key.startsWith(LEGACY_STORAGE_PREFIX)) {
        legacyKeys.push(key);
      }
    }
    for (const k of legacyKeys) {
      window.sessionStorage.removeItem(k);
    }
  } catch {
    // Abaikan bila sessionStorage tidak tersedia
  }
}
