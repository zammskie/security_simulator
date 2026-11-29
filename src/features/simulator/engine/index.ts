import type {
  EndingClassification,
  PermissionGrantState,
  ScenarioId,
  ScenarioPackage,
  UniversalSimulatorEngineContract,
} from "./types";
import { getScenarioById } from "../scenarios/registry";

export * from "./types";
export * from "./intent-classifier";
export * from "./event-manager";
export * from "./conversation-context";
export * from "./dialogue-policy";
export * from "./dialogue-strategy-engine";
export * from "./response-validator";
export * from "./scenario-controller";
export * from "./scenario-fact-validator";
export * from "./branching-engine";
export * from "./response-engine";
export * from "./state-machine";
export * from "./conversation-engine";
export * from "./brief-conversation-engine";

/**
 * Evaluator aturan izin `SC-01` yang disetujui:
 * - `PARTIAL_COMPROMISE`: minimal satu izin sensitif pernah diberikan (`everGrantedInSession`),
 *   tetapi tidak seluruh izin kritis diberikan.
 * - `COMPROMISED`: seluruh izin kritis pernah diberikan.
 * - `SAFE`: tidak ada izin sensitif yang pernah diberikan.
 */
export function evaluatePermissionCompromiseState(
  permissions: PermissionGrantState[],
): EndingClassification {
  if (permissions.length === 0) return "SAFE";
  const grantedHistoricalCount = permissions.filter((p) => p.everGrantedInSession).length;
  if (grantedHistoricalCount === 0) return "SAFE";
  if (grantedHistoricalCount < permissions.length) return "PARTIAL_COMPROMISE";
  return "COMPROMISED";
}

export const universalSimulatorEngineFoundation: UniversalSimulatorEngineContract = {
  loadScenario(scenarioId: ScenarioId): ScenarioPackage {
    const pkg = getScenarioById(scenarioId);
    if (!pkg) {
      throw new Error(`Paket skenario ${scenarioId} tidak ditemukan pada registri.`);
    }
    return pkg;
  },
  evaluatePermissionEnding(permissions: PermissionGrantState[]): EndingClassification {
    return evaluatePermissionCompromiseState(permissions);
  },
};
