import type {
  AIFallbackReason,
  ProposedAIScenarioEvent,
  StructuredAIConversationOutput,
} from "../contracts/ai-conversation-contracts";
import type {
  ConversationProviderContract,
  ConversationProviderInput,
  ConversationProviderResponse,
} from "./conversation-provider";
import {
  RuleBasedResponseProvider,
  defaultRuleBasedResponseProvider,
} from "./rule-based-response-provider";

/**
 * Implementasi penyedia percakapan deterministik berbasis aturan yang berfungsi sebagai
 * cadangan aman (safe fallback) ketika kredensial AI belum tersedia atau layanan AI gagal.
 */
export class RuleBasedConversationProvider implements ConversationProviderContract {
  readonly providerId = "RULE_BASED_FALLBACK_V2";
  readonly isLiveAI = false;

  private readonly inner: RuleBasedResponseProvider;

  constructor(inner: RuleBasedResponseProvider = defaultRuleBasedResponseProvider) {
    this.inner = inner;
  }

  async generateResponse(
    input: ConversationProviderInput,
    fallbackReason: AIFallbackReason = "NONE",
    guardrailNotes: string[] = [],
  ): Promise<ConversationProviderResponse> {
    const start = Date.now();
    const {
      activeNode,
      classification,
      sessionState,
      understanding,
      dialoguePlan,
    } = input;

    const selected = this.inner.selectResponse({
      node: activeNode,
      classification,
      sessionState,
      understanding,
      dialoguePlan,
      now: input.now,
    });

    const proposedEvents: ProposedAIScenarioEvent[] = [];
    if (selected.variant.presentsAttachment) {
      proposedEvents.push("SCAMMER_ATTACHMENT_PRESENTED");
    }
    if (selected.variant.urgesInstallation) {
      proposedEvents.push("SCAMMER_INSTALLATION_URGED");
    }
    if (activeNode.stage === "CALL_ESCALATION_REQUEST") {
      proposedEvents.push("VOICE_CALL_ESCALATION_REQUESTED");
    }
    if (activeNode.stage === "CONVERSATION_RESOLUTION" || activeNode.isTerminal) {
      proposedEvents.push("CONVERSATION_RESOLVED");
    }

    const canOfferOnce =
      activeNode.stage === "CALL_ESCALATION_REQUEST" &&
      (sessionState.voiceCallOfferedCount ?? 0) === 0 &&
      !sessionState.voiceCallStarted;

    const structured: StructuredAIConversationOutput = {
      message: selected.variant.text,
      followUpMessage: selected.variant.followUpText,
      detectedIntent: classification.intent,
      studentAttitude: understanding.apparentAttitude,
      dialogueStrategy: selected.variant.strategyTag ?? dialoguePlan.strategy,
      currentTopic: understanding.detectedTopic,
      proposedStage: activeNode.stage,
      introducedFacts: selected.variant.introducedFacts ?? [],
      proposedEvents,
      call_action: canOfferOnce ? "OFFER_CALL" : "NONE",
    };

    return {
      providerId: this.providerId,
      structured,
      variant: selected.variant,
      usedFallback: true,
      metadata: {
        source: "RULE_BASED_FALLBACK",
        isLiveAI: false,
        providerId: this.providerId,
        modelName: null,
        fallbackReason,
        latencyMs: Math.max(0, Date.now() - start),
        guardrailNotes,
      },
    };
  }
}

export const defaultRuleBasedConversationProvider =
  new RuleBasedConversationProvider();
