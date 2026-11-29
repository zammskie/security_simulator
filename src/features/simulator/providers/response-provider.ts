import type {
  ConversationTurnUnderstanding,
} from "../contracts/conversation-context-contracts";
import type { DialogueStrategyPlan } from "../contracts/dialogue-contracts";
import type {
  IntentClassificationResult,
  NodeResponseConfig,
  ResponseVariant,
  SimulatorSessionState,
} from "../contracts/engine-contracts";

export interface ResponseProviderInput {
  node: NodeResponseConfig;
  classification: IntentClassificationResult;
  sessionState: SimulatorSessionState;
  understanding?: ConversationTurnUnderstanding;
  dialoguePlan?: DialogueStrategyPlan;
  now?: string;
}

export interface ResponseProviderOutput {
  providerId: string;
  variant: ResponseVariant;
  usedFallback: boolean;
}

/**
 * Kontrak penyedia respons penipu untuk Adaptive Response Engine.
 * Pada Tahap 03 diimplementasikan oleh `RuleBasedResponseProvider`.
 */
export interface ResponseProviderContract {
  readonly providerId: string;
  selectResponse(input: ResponseProviderInput): ResponseProviderOutput;
}

/**
 * Titik ekstensi masa depan untuk penyedia respons berbasis AI (`AIResponseProvider`).
 * Tidak diaktifkan pada Tahap 03 (sesuai batas cakupan tanpa integrasi API AI nyata).
 */
export interface AIResponseProviderOptions {
  endpointUrl: string;
  maxTokens?: number;
  temperature?: number;
}
