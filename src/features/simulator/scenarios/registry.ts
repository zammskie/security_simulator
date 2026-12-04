import type { RuntimeScenarioConfig } from "../contracts/engine-contracts";
import type { ScenarioId, ScenarioPackage } from "../engine/types";
import { sc01RuntimeConfig, scenarioSC01 } from "./SC-01";
import { sc02RuntimeConfig, scenarioSC02 } from "./SC-02";
import { scenarioSC03 } from "./SC-03";
import { scenarioSC04 } from "./SC-04";
import { scenarioSC05 } from "./SC-05";
import { scenarioSC06 } from "./SC-06";
import { scenarioSC07 } from "./SC-07";
import { scenarioSC08 } from "./SC-08";

/**
 * Registri terpusat Delapan Paket Skenario (`ONE ENGINE, EIGHT SCENARIOS`).
 */
export const SCENARIO_REGISTRY: readonly ScenarioPackage[] = [
  scenarioSC01,
  scenarioSC02,
  scenarioSC03,
  scenarioSC04,
  scenarioSC05,
  scenarioSC06,
  scenarioSC07,
  scenarioSC08,
];

const BY_ID: Record<ScenarioId, ScenarioPackage> = {
  "SC-01": scenarioSC01,
  "SC-02": scenarioSC02,
  "SC-03": scenarioSC03,
  "SC-04": scenarioSC04,
  "SC-05": scenarioSC05,
  "SC-06": scenarioSC06,
  "SC-07": scenarioSC07,
  "SC-08": scenarioSC08,
};

/**
 * Registri konfigurasi runtime untuk skenario yang sudah diimplementasikan.
 * SC-03 s.d. SC-08 tetap PLANNED hingga paket percakapannya disetujui dan diuji.
 */
const RUNTIME_CONFIG_BY_ID: Partial<Record<ScenarioId, RuntimeScenarioConfig>> = {
  "SC-01": sc01RuntimeConfig,
  "SC-02": sc02RuntimeConfig,
};

export function listRegisteredScenarios(): readonly ScenarioPackage[] {
  return SCENARIO_REGISTRY;
}

export function getScenarioById(scenarioId: ScenarioId): ScenarioPackage | null {
  return BY_ID[scenarioId] ?? null;
}

export function getRuntimeScenarioConfig(
  scenarioId: ScenarioId,
): RuntimeScenarioConfig | null {
  return RUNTIME_CONFIG_BY_ID[scenarioId] ?? null;
}

export function isScenarioPlayable(scenarioId: ScenarioId): boolean {
  const pkg = BY_ID[scenarioId];
  if (!pkg || pkg.status === "PLANNED") return false;
  return Boolean(RUNTIME_CONFIG_BY_ID[scenarioId]);
}

/**
 * Mencari paket skenario berdasarkan `scenarioId` (`SC-01` / `sc-01`) atau `slug`.
 */
export function resolveScenarioPackage(identifier: string): ScenarioPackage | null {
  const normalized = identifier.trim();
  const upper = normalized.toUpperCase() as ScenarioId;
  if (upper in BY_ID) {
    return BY_ID[upper];
  }
  const lower = normalized.toLowerCase();
  return (
    SCENARIO_REGISTRY.find(
      (pkg) => pkg.slug.toLowerCase() === lower || pkg.scenarioId.toLowerCase() === lower,
    ) ?? null
  );
}
