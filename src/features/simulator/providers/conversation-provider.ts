import type {
  ConversationProviderMetadata,
  StructuredAIConversationOutput,
} from "../contracts/ai-conversation-contracts";
import type { ConversationTurnUnderstanding } from "../contracts/conversation-context-contracts";
import type { DialogueStrategyPlan } from "../contracts/dialogue-contracts";
import type {
  IntentClassificationResult,
  NodeResponseConfig,
  ResponseVariant,
  RuntimeScenarioConfig,
  SimulatorSessionState,
} from "../contracts/engine-contracts";
import type { ServerCallContextForPrompt } from "../engine/call-action-policy";
import type { ScenarioPackage } from "../engine/types";

export interface ConversationProviderInput {
  scenarioPackage: ScenarioPackage;
  runtimeConfig: RuntimeScenarioConfig;
  activeNode: NodeResponseConfig;
  sessionState: SimulatorSessionState;
  latestStudentText: string;
  classification: IntentClassificationResult;
  understanding: ConversationTurnUnderstanding;
  dialoguePlan: DialogueStrategyPlan;
  channel?: "chat" | "voice_call";
  /** Konteks status panggilan yang disusun server untuk prompt AI (internal server saja). */
  serverCallContext?: ServerCallContextForPrompt;
  /** Timestamp ISO opsional (untuk sinkronisasi waktu WIB & pengujian deterministik). */
  now?: string;
  /** Instruksi tambahan ketat saat melakukan retry (mis. format JSON rusak atau janji telepon tanpa START_CALL). */
  strictRetryInstruction?: string;
}

export interface ConversationProviderResponse {
  providerId: string;
  structured: StructuredAIConversationOutput;
  variant: ResponseVariant;
  metadata: ConversationProviderMetadata;
  usedFallback: boolean;
}

/**
 * Kontrak abstraksi penyedia percakapan asinkron universal (Tahap 03 Revised).
 * Mendukung implementasi LLM nyata (sisi server) maupun penyedia fallback berbasis aturan
 * secara bergantian tanpa menulis ulang mesin simulator.
 */
export interface ConversationProviderContract {
  readonly providerId: string;
  readonly isLiveAI: boolean;
  generateResponse(
    input: ConversationProviderInput,
  ): Promise<ConversationProviderResponse>;
}
