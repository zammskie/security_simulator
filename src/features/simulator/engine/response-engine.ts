import type {
  ConversationTurnUnderstanding,
} from "../contracts/conversation-context-contracts";
import type { DialogueStrategyPlan } from "../contracts/dialogue-contracts";
import type {
  IntentCategory,
  IntentClassificationResult,
  NodeResponseConfig,
  ResponseVariant,
  SimulatorSessionState,
} from "../contracts/engine-contracts";
import {
  type ResponseProviderContract,
  defaultRuleBasedResponseProvider,
} from "../providers";

export interface SelectedScammerResponse {
  providerId: string;
  variant: ResponseVariant;
  usedFallback: boolean;
}

/**
 * Adaptive Response Engine.
 * Mendelegasikan pemilihan respons ke `ResponseProviderContract` (secara default `RuleBasedResponseProvider`).
 */
export class AdaptiveResponseEngine {
  private readonly provider: ResponseProviderContract;

  constructor(provider: ResponseProviderContract = defaultRuleBasedResponseProvider) {
    this.provider = provider;
  }

  selectResponse(params: {
    node: NodeResponseConfig;
    classification: IntentClassificationResult;
    sessionState: SimulatorSessionState;
    understanding?: ConversationTurnUnderstanding;
    dialoguePlan?: DialogueStrategyPlan;
    now?: string;
  }): SelectedScammerResponse {
    return this.provider.selectResponse(params);
  }
}

export const defaultAdaptiveResponseEngine = new AdaptiveResponseEngine();

/**
 * Fungsi pembantu kompatibilitas untuk pemilihan respons langsung.
 */
export function selectAdaptiveScammerResponse(params: {
  node: NodeResponseConfig;
  intent: IntentCategory;
  usedVariantIds: readonly string[];
  secondaryIntent?: IntentCategory;
}): SelectedScammerResponse {
  const mockClassification: IntentClassificationResult = {
    rawInput: "",
    normalizedInput: "",
    intent: params.intent,
    confidence: 1,
    matchedKeywords: [],
    matchedPhrases: [],
    isAmbiguous: Boolean(params.secondaryIntent),
    negationDetected: false,
    secondaryIntent: params.secondaryIntent,
  };

  const minimalState = {
    usedResponseVariantIds: [...params.usedVariantIds],
  } as SimulatorSessionState;

  return defaultAdaptiveResponseEngine.selectResponse({
    node: params.node,
    classification: mockClassification,
    sessionState: minimalState,
  });
}
