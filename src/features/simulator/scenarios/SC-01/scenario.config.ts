import type { RuntimeScenarioConfig } from "../../contracts/engine-contracts";
import { sc01ConversationNodes, sc01OpeningMessage } from "./conversation";
import { sc01CustomIntentRules } from "./intent-rules";
import { sc01FallbackTransitions, sc01TransitionRules } from "./transition-rules";

/**
 * Konfigurasi Runtime Lengkap SC-01 (Penipuan Pengiriman Paket)
 * untuk dijalankan oleh Universal Simulator Engine.
 */
export const sc01RuntimeConfig: RuntimeScenarioConfig = {
  scenarioId: "SC-01",
  initialNodeId: "sc01-opening",
  openingMessage: sc01OpeningMessage,
  maxTurnsBeforeResolution: 50,
  resolutionNodeId: "sc01-resolution",
  nodes: sc01ConversationNodes,
  customIntentRules: sc01CustomIntentRules,
  transitions: sc01TransitionRules,
  fallbackTransitions: sc01FallbackTransitions,
};
