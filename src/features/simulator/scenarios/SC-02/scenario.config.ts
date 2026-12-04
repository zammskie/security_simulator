import type { RuntimeScenarioConfig } from "../../contracts/engine-contracts";
import { sc02ConversationNodes, sc02OpeningMessage } from "./conversation";
import { sc02CustomIntentRules } from "./intent-rules";
import { sc02FallbackTransitions, sc02TransitionRules } from "./transition-rules";

/**
 * Konfigurasi Runtime Lengkap SC-02 (Penyamaran Guru atau Pihak Sekolah)
 * untuk dijalankan oleh Universal Simulator Engine.
 */
export const sc02RuntimeConfig: RuntimeScenarioConfig = {
  scenarioId: "SC-02",
  initialNodeId: "sc02-opening",
  openingMessage: sc02OpeningMessage,
  maxTurnsBeforeResolution: 50,
  resolutionNodeId: "sc02-resolution",
  nodes: sc02ConversationNodes,
  customIntentRules: sc02CustomIntentRules,
  transitions: sc02TransitionRules,
  fallbackTransitions: sc02FallbackTransitions,
};
