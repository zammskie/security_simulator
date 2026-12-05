import type {
  ConversationProviderMetadata,
  StructuredAIConversationOutput,
} from "../contracts/ai-conversation-contracts";
import type {
  ConversationContextMemory,
  ConversationTurnUnderstanding,
} from "../contracts/conversation-context-contracts";
import type { DialogueStrategyPlan } from "../contracts/dialogue-contracts";
import type {
  BranchDecisionRecord,
  BranchTransitionSpec,
  ChatMessageRecord,
  ConsequenceEventRecord,
  IntentCategory,
  IntentClassificationResult,
  IntentClassifierContract,
  NarrativeStage,
  ResponseVariant,
  RuntimeScenarioConfig,
  SimulatorSessionState,
  StudentClaimRecord,
  StudentClaimType,
  TurnExecutionResult,
} from "../contracts/engine-contracts";
import type { SimulatorEventRecord } from "../contracts/event-contracts";
import type { ConversationProviderContract } from "../providers/conversation-provider";
import {
  analyzeStudentTurnInContext,
  createInitialContextMemory,
  updateContextMemoryAfterTurn,
} from "./conversation-context";
import {
  computeChatTimingProfile,
  isFirmSafeRefusalTurn,
} from "./dialogue-policy";
import {
  DialogueStrategyEngine,
  defaultDialogueStrategyEngine,
} from "./dialogue-strategy-engine";
import {
  appendSimulatorEvents,
  createSimulatorEvent,
  hasEventTypeOccurred,
} from "./event-manager";
import {
  SCAMMER_CALL_INTRO_MESSAGE,
  stripEmojis,
} from "../../sim/call-trigger";
import {
  type AICallAction,
  buildNonPhoneFallbackText,
  buildServerCallContextForPrompt,
  decideCall,
  hasUnbackedCallPromiseInText,
  readMaxCallsPerSession,
} from "./call-action-policy";
import { defaultIntentClassifier } from "./intent-classifier";
import {
  AdaptiveResponseEngine,
  defaultAdaptiveResponseEngine,
} from "./response-engine";
import {
  type ControllerTransitionResolution,
  ScenarioController,
  defaultScenarioController,
} from "./scenario-controller";
import {
  buildConditionalApkStepFallback,
  hasOutOfContextScreenMention,
} from "../screen-context/apk-guided-steps";
import {
  evaluateDifficultySignal,
  hasScreenOmniscienceClaim,
  markDifficultyEpisodeOffered,
} from "../screen-context/screen-context-engine";
import { buildSessionTimeVariation } from "./session-time-variation";
import {
  assertSessionMutable,
  resolveFinalClassificationFromState,
} from "./state-machine";
import type { ScenarioPackage } from "./types";

function deriveIntentFlags(
  intent: IntentCategory,
  currentStage: NarrativeStage,
  apkIntroduced: boolean,
  understanding: ConversationTurnUnderstanding,
): string[] {
  switch (intent) {
    case "EXPRESS_SUSPICION":
      return ["SUSPICION_EXPRESSED"];
    case "REQUEST_VERIFICATION":
      return ["VERIFICATION_REQUESTED"];
    case "REFUSE":
      if (!isFirmSafeRefusalTurn(understanding)) {
        return ["SUSPICION_EXPRESSED"];
      }
      return ["REFUSED_INSTRUCTION"];
    case "COMPLY":
      if (
        currentStage === "APK_PERSUASION" ||
        currentStage === "PRESSURE_ESCALATION" ||
        currentStage === "CALL_ESCALATION_REQUEST" ||
        apkIntroduced
      ) {
        return ["COMPLIED_WITH_SCAMMER"];
      }
      return ["DELIVERY_CONFIRMED"];
    case "SHARE_SENSITIVE_INFORMATION":
      return ["SENSITIVE_INFO_SHARED"];
    case "CLAIM_INSTALLED_APPLICATION":
      return ["CLAIMED_APK_INSTALLED"];
    case "CLAIM_GRANTED_PERMISSION":
      return ["CLAIMED_PERMISSION_GRANTED"];
    case "REQUEST_CALL":
      return ["CALL_REQUESTED"];
    default:
      return [];
  }
}

function mapIntentToClaimType(intent: IntentCategory): StudentClaimType | null {
  if (intent === "CLAIM_INSTALLED_APPLICATION") return "CLAIMED_INSTALLED_APK";
  if (intent === "CLAIM_GRANTED_PERMISSION") return "CLAIMED_GRANTED_PERMISSION";
  return null;
}

interface PreparedTurnContext {
  now: string;
  nextEventId: () => string;
  emittedEvents: SimulatorEventRecord[];
  classification: IntentClassificationResult;
  activeContextMemory: ConversationContextMemory;
  understanding: ConversationTurnUnderstanding;
  dialoguePlan: DialogueStrategyPlan;
  studentMessage: ChatMessageRecord;
  studentClaims: StudentClaimRecord[];
  flagSet: Set<string>;
  intermediateState: SimulatorSessionState;
  baselineResolution: ControllerTransitionResolution;
}

export class UniversalConversationEngine {
  private readonly classifier: IntentClassifierContract;
  private readonly responseEngine: AdaptiveResponseEngine;
  private readonly strategyEngine: DialogueStrategyEngine;
  private readonly scenarioController: ScenarioController;

  constructor(
    classifier: IntentClassifierContract = defaultIntentClassifier,
    responseEngine: AdaptiveResponseEngine = defaultAdaptiveResponseEngine,
    strategyEngine: DialogueStrategyEngine = defaultDialogueStrategyEngine,
    scenarioController: ScenarioController = defaultScenarioController,
  ) {
    this.classifier = classifier;
    this.responseEngine = responseEngine;
    this.strategyEngine = strategyEngine;
    this.scenarioController = scenarioController;
  }

  /**
   * Eksekusi sinkron berbasis aturan (dipertahankan untuk pengujian mesin deterministik murni).
   */
  processStudentTurn(params: {
    state: SimulatorSessionState;
    config: RuntimeScenarioConfig;
    studentText: string;
    channel?: "chat" | "voice_call";
    timestamp?: string;
  }): TurnExecutionResult {
    const syncStart = Date.now();
    const prep = this.prepareStudentTurn(params);
    const activeNode =
      params.config.nodes[prep.baselineResolution.targetNodeId]!;
    const turnNumber = params.state.studentMessages.length + 1;

    const selected = this.responseEngine.selectResponse({
      node: activeNode,
      classification: prep.classification,
      understanding: prep.understanding,
      dialoguePlan: prep.dialoguePlan,
      now: prep.now,
      sessionState: {
        ...prep.intermediateState,
        currentNodeId: activeNode.nodeId,
        currentStage: activeNode.stage,
      },
    });

    const controllerCheck = this.scenarioController.validateProposedResponse({
      variant: selected.variant,
      contextMemory: prep.activeContextMemory,
      approvedStage: activeNode.stage,
      understanding: prep.understanding,
      turnNumber,
      sessionId: params.state.sessionId,
      now: prep.now,
    });

    const providerMetadata: ConversationProviderMetadata = {
      source: "RULE_BASED_FALLBACK",
      isLiveAI: false,
      providerId: selected.providerId,
      modelName: null,
      fallbackReason: "NONE",
      latencyMs: Math.max(0, Date.now() - syncStart),
      guardrailNotes: controllerCheck.guardrailNotes,
    };

    return this.finalizeTurn({
      state: params.state,
      config: params.config,
      prep,
      finalResolution: prep.baselineResolution,
      validatedVariant: controllerCheck.validatedVariant,
      preValidationText: controllerCheck.preValidationText,
      controllerModifiers: controllerCheck.appliedModifiers,
      providerId: selected.providerId,
      providerMetadata,
      channel: params.channel,
    });
  }

  /**
   * Eksekusi asinkron utama (Tahap 03 Revised):
   * Mengirim percakapan kontekstual ke penyedia AI sisi server (OpenAI-compatible) dengan
   * validasi ketat oleh Scenario Controller serta fallback aman ke penyedia berbasis aturan.
   */
  async processStudentTurnAsync(params: {
    state: SimulatorSessionState;
    scenarioPackage: ScenarioPackage;
    config: RuntimeScenarioConfig;
    studentText: string;
    provider: ConversationProviderContract;
    channel?: "chat" | "voice_call";
    timestamp?: string;
  }): Promise<TurnExecutionResult> {
    const prep = this.prepareStudentTurn({
      state: params.state,
      config: params.config,
      studentText: params.studentText,
      channel: params.channel,
      timestamp: params.timestamp,
    });

    const baselineNode =
      params.config.nodes[prep.baselineResolution.targetNodeId]!;
    const turnNumber = params.state.studentMessages.length + 1;
    const maxCallsPerSession = readMaxCallsPerSession();

    const previewHadFirmSafeOrCompromised =
      params.state.scenarioFlags.includes("REFUSED_INSTRUCTION") ||
      prep.flagSet.has("REFUSED_INSTRUCTION") ||
      isFirmSafeRefusalTurn(prep.understanding) ||
      prep.classification.intent === "COMPLY" ||
      prep.classification.intent === "CLAIM_INSTALLED_APPLICATION" ||
      prep.classification.intent === "CLAIM_GRANTED_PERMISSION" ||
      prep.classification.intent === "SHARE_SENSITIVE_INFORMATION" ||
      prep.classification.intent === "UNKNOWN" ||
      prep.understanding.discourseAct === "CONVERSATION_TERMINATION" ||
      prep.understanding.discourseAct === "CONVERSATION_END_ATTEMPT";

    const previewOfferedCount =
      params.state.voiceCallOfferedCount ??
      (params.state.scenarioFlags.includes("VOICE_CALL_OFFERED_ONCE") ||
        params.state.contextMemory.voiceCallIntroduced ||
        hasEventTypeOccurred(
          params.state.eventHistory,
          "VOICE_CALL_ESCALATION_REQUESTED",
        )
        ? 1
        : 0);

    const lastScammerText =
      params.state.scammerMessages[params.state.scammerMessages.length - 1]
        ?.text;

    const difficultyEval = evaluateDifficultySignal({
      screenContext: params.state.screenContext,
      rawStudentText: params.studentText,
      isGuidanceContextActive: Boolean(
        params.state.contextMemory.apkIntroduced ||
        params.state.screenContext?.layar === "apk_install" ||
        params.state.screenContext?.layar === "form",
      ),
    });

    const prePromptCallDecision = decideCall({
      previousPendingCallOffer: Boolean(params.state.pendingCallOffer),
      previousVoiceCallOfferedCount: previewOfferedCount,
      previousVoiceCallStarted: Boolean(params.state.voiceCallStarted),
      previousCallCount: params.state.callCount,
      previousCallSequence: params.state.callSequence,
      activeCall: params.state.activeCall,
      channel: params.channel,
      maxCallsPerSession,
      hadFirmSafeOrCompromised: previewHadFirmSafeOrCompromised,
      isTerminalNode: baselineNode.isTerminal,
      currentStage: params.state.currentStage,
      targetStage: prep.baselineResolution.targetStage,
      classifiedIntent: prep.classification.intent,
      rawStudentText: params.studentText,
      normalizedStudentText: prep.classification.normalizedInput,
      recentScammerText: lastScammerText,
      transitionRequestsCallOffer: Boolean(
        prep.baselineResolution.appliedTransition?.effects
          ?.requestVoiceCallEscalation,
      ),
      difficultySignalDetected: difficultyEval.isDifficultyDetected,
      difficultyEpisodeAlreadyOffered: difficultyEval.alreadyOfferedInEpisode,
    });

    const serverCallContext = buildServerCallContextForPrompt({
      preDecision: prePromptCallDecision,
      pendingCallOfferBeforeTurn: Boolean(params.state.pendingCallOffer),
      voiceCallOfferedCount: previewOfferedCount,
      callCount:
        params.state.callCount ?? (params.state.voiceCallStarted ? 1 : 0),
      maxCallsPerSession,
      channel: params.channel,
      lastCompletedCall: params.state.lastCompletedCall,
    });

    let providerResult = await params.provider.generateResponse({
      scenarioPackage: params.scenarioPackage,
      runtimeConfig: params.config,
      activeNode: baselineNode,
      sessionState: prep.intermediateState,
      latestStudentText: params.studentText.trim(),
      classification: prep.classification,
      understanding: prep.understanding,
      dialoguePlan: prep.dialoguePlan,
      channel: params.channel,
      serverCallContext,
      now: prep.now,
    });

    let finalResolution = providerResult.metadata.isLiveAI
      ? this.scenarioController.reconcileAIProposedStage({
        currentState: params.state,
        baselineResolution: prep.baselineResolution,
        aiProposal: providerResult.structured,
        understanding: prep.understanding,
        config: params.config,
      })
      : prep.baselineResolution;

    const resolvedTargetNode =
      params.config.nodes[finalResolution.targetNodeId] ?? baselineNode;

    let previewCallResolution = decideCall({
      previousPendingCallOffer: Boolean(params.state.pendingCallOffer),
      previousVoiceCallOfferedCount: previewOfferedCount,
      previousVoiceCallStarted: Boolean(params.state.voiceCallStarted),
      previousCallCount: params.state.callCount,
      previousCallSequence: params.state.callSequence,
      activeCall: params.state.activeCall,
      channel: params.channel,
      maxCallsPerSession,
      hadFirmSafeOrCompromised: previewHadFirmSafeOrCompromised,
      isTerminalNode: resolvedTargetNode.isTerminal,
      currentStage: params.state.currentStage,
      targetStage: finalResolution.targetStage,
      classifiedIntent: prep.classification.intent,
      rawStudentText: params.studentText,
      normalizedStudentText: prep.classification.normalizedInput,
      recentScammerText: lastScammerText,
      aiProposedCallAction: providerResult.structured.call_action,
      aiStudentCallStance: providerResult.structured.student_call_stance,
      transitionRequestsCallOffer: Boolean(
        finalResolution.appliedTransition?.effects?.requestVoiceCallEscalation,
      ),
      difficultySignalDetected: difficultyEval.isDifficultyDetected,
      difficultyEpisodeAlreadyOffered: difficultyEval.alreadyOfferedInEpisode,
    });

    const extraModifiers: string[] = [];
    const extraGuardrailNotes: string[] = [];

    // PAGAR PENGAMAN ANTI-KLAIM MELIHAT LAYAR & ANTI-KELUAR-KONTEKS:
    // penipu DILARANG mengaku melihat layar siswa atau menyebut elemen layar di luar screen_context
    const violatedScreenGuard =
      providerResult.metadata.isLiveAI &&
      (hasScreenOmniscienceClaim(providerResult.variant.text) ||
        hasOutOfContextScreenMention(
          providerResult.variant.text,
          params.state.screenContext,
        ));
    if (violatedScreenGuard) {
      const retryScreenRes = await params.provider.generateResponse({
        scenarioPackage: params.scenarioPackage,
        runtimeConfig: params.config,
        activeNode: baselineNode,
        sessionState: prep.intermediateState,
        latestStudentText: params.studentText.trim(),
        classification: prep.classification,
        understanding: prep.understanding,
        dialoguePlan: prep.dialoguePlan,
        channel: params.channel,
        serverCallContext,
        now: prep.now,
        strictRetryInstruction:
          "KOREKSI WAJIB: DILARANG KERAS mengaku melihat layar siswa dan DILARANG menyebut elemen layar atau kolom yang tidak ada di KONTEKS LAYAR SISWA. Ubah menjadi kalimat bersyarat atau pertanyaan singkat sesuai langkah aktif saja.",
      });
      if (
        retryScreenRes.metadata.isLiveAI &&
        !hasScreenOmniscienceClaim(retryScreenRes.variant.text) &&
        !hasOutOfContextScreenMention(
          retryScreenRes.variant.text,
          params.state.screenContext,
        )
      ) {
        providerResult = retryScreenRes;
        extraModifiers.push("screenContextBoundaryGuard:AI_RETRY_SUCCEEDED");
      } else {
        const variation = buildSessionTimeVariation(
          params.state.sessionId,
          prep.now,
        );
        const activeApkStep =
          params.state.screenContext?.layar === "apk_install"
            ? params.state.screenContext.langkah
            : null;
        const safeText = activeApkStep
          ? buildConditionalApkStepFallback(
            activeApkStep,
            variation.deadlinePhrase,
          )
          : buildNonPhoneFallbackText({
            stage: finalResolution.targetStage,
            apkIntroduced: Boolean(prep.activeContextMemory.apkIntroduced),
            variation,
          });
        providerResult = {
          ...providerResult,
          variant: { ...providerResult.variant, text: safeText },
          structured: { ...providerResult.structured, message: safeText },
        };
        extraModifiers.push("screenContextBoundaryGuard:SAFE_FALLBACK");
      }
    }

    // PAGAR PENGAMAN SERVER: setelah AI menjawab, pindai frasa janji/klaim telepon ketika call_action !== "START_CALL".
    // (1) Jika telepon diizinkan pada giliran ini -> paksa START_CALL.
    // (2) Jika tidak diizinkan -> minta AI mengulang 1x; jika masih gagal -> balasan cadangan node bebas-janji telepon.
    if (
      providerResult.metadata.isLiveAI &&
      hasUnbackedCallPromiseInText(
        providerResult.variant.text,
        previewCallResolution.callAction,
        previewCallResolution.alreadyStartedIdempotent,
      )
    ) {
      if (previewCallResolution.canStartCallNow) {
        providerResult = {
          ...providerResult,
          structured: {
            ...providerResult.structured,
            call_action: "START_CALL",
            student_call_stance: "REQUEST",
          },
        };
        previewCallResolution = decideCall({
          previousPendingCallOffer: Boolean(params.state.pendingCallOffer),
          previousVoiceCallOfferedCount: previewOfferedCount,
          previousVoiceCallStarted: Boolean(params.state.voiceCallStarted),
          previousCallCount: params.state.callCount,
          previousCallSequence: params.state.callSequence,
          activeCall: params.state.activeCall,
          channel: params.channel,
          maxCallsPerSession,
          hadFirmSafeOrCompromised: previewHadFirmSafeOrCompromised,
          isTerminalNode: resolvedTargetNode.isTerminal,
          currentStage: params.state.currentStage,
          targetStage: finalResolution.targetStage,
          classifiedIntent: prep.classification.intent,
          rawStudentText: params.studentText,
          normalizedStudentText: prep.classification.normalizedInput,
          recentScammerText: lastScammerText,
          aiProposedCallAction: "START_CALL",
          aiStudentCallStance: "REQUEST",
          transitionRequestsCallOffer: false,
        });
        extraModifiers.push("callPromiseConsistencyGuard:FORCED_START_CALL");
        extraGuardrailNotes.push(
          "AI menulis janji menelepon saat telepon diizinkan; pagar pengaman server memaksa START_CALL.",
        );
      } else {
        const firstPromiseRawText =
          providerResult.metadata.rawAiMessageText ?? providerResult.variant.text;

        const retryResult = await params.provider.generateResponse({
          scenarioPackage: params.scenarioPackage,
          runtimeConfig: params.config,
          activeNode: baselineNode,
          sessionState: prep.intermediateState,
          latestStudentText: params.studentText.trim(),
          classification: prep.classification,
          understanding: prep.understanding,
          dialoguePlan: prep.dialoguePlan,
          channel: params.channel,
          serverCallContext,
          now: prep.now,
          strictRetryInstruction:
            "KOREKSI KONSISTENSI TELEPON WAJIB: Pada giliran ini aksi panggilan suara TIDAK dimulai (`call_action` BUKAN `START_CALL`). DILARANG KERAS menulis janji akan menelepon, memanggil, menyambungkan suara, atau mengarang gangguan sinyal. Tulis balasan murni untuk melanjutkan percakapan di ruang chat WhatsApp saja dengan `call_action: \"NONE\"`.",
        });

        const retryResolution = retryResult.metadata.isLiveAI
          ? this.scenarioController.reconcileAIProposedStage({
            currentState: params.state,
            baselineResolution: prep.baselineResolution,
            aiProposal: retryResult.structured,
            understanding: prep.understanding,
            config: params.config,
          })
          : prep.baselineResolution;

        const retryTargetNode =
          params.config.nodes[retryResolution.targetNodeId] ?? baselineNode;

        const retryCallCheck = decideCall({
          previousPendingCallOffer: Boolean(params.state.pendingCallOffer),
          previousVoiceCallOfferedCount: previewOfferedCount,
          previousVoiceCallStarted: Boolean(params.state.voiceCallStarted),
          previousCallCount: params.state.callCount,
          previousCallSequence: params.state.callSequence,
          activeCall: params.state.activeCall,
          channel: params.channel,
          maxCallsPerSession,
          hadFirmSafeOrCompromised: previewHadFirmSafeOrCompromised,
          isTerminalNode: retryTargetNode.isTerminal,
          currentStage: params.state.currentStage,
          targetStage: retryResolution.targetStage,
          classifiedIntent: prep.classification.intent,
          rawStudentText: params.studentText,
          normalizedStudentText: prep.classification.normalizedInput,
          recentScammerText: lastScammerText,
          aiProposedCallAction: retryResult.structured.call_action,
          aiStudentCallStance: retryResult.structured.student_call_stance,
          transitionRequestsCallOffer: Boolean(
            retryResolution.appliedTransition?.effects
              ?.requestVoiceCallEscalation,
          ),
        });

        if (
          retryResult.metadata.isLiveAI &&
          !hasUnbackedCallPromiseInText(
            retryResult.variant.text,
            retryCallCheck.callAction,
            retryCallCheck.alreadyStartedIdempotent,
          )
        ) {
          providerResult = {
            ...retryResult,
            metadata: {
              ...retryResult.metadata,
              latencyMs:
                providerResult.metadata.latencyMs + retryResult.metadata.latencyMs,
              rawAiMessageText: `[percobaan 1 ditolak krn janji telepon tanpa aksi]: ${firstPromiseRawText}\n[retry berhasil]: ${retryResult.metadata.rawAiMessageText ?? retryResult.variant.text}`,
              retriedCallPromise: true,
            },
          };
          finalResolution = retryResolution;
          previewCallResolution = retryCallCheck;
          extraModifiers.push("callPromiseConsistencyGuard:AI_RETRY_SUCCEEDED");
          extraGuardrailNotes.push(
            "AI menulis janji menelepon tanpa START_CALL pada percobaan ke-1; berhasil diperbaiki melalui 1x retry.",
          );
        } else {
          const variation = buildSessionTimeVariation(
            params.state.sessionId,
            prep.now,
          );
          const safeNonPhoneText = buildNonPhoneFallbackText({
            stage: finalResolution.targetStage,
            apkIntroduced:
              Boolean(prep.activeContextMemory.apkIntroduced) ||
              finalResolution.targetStage === "APK_PERSUASION",
            variation,
            alreadyStartedIdempotent:
              previewCallResolution.alreadyStartedIdempotent,
            studentRequestedCallWhenDisallowed:
              previewCallResolution.studentStance === "REQUEST" ||
              previewCallResolution.studentStance === "ACCEPT",
          });
          const retryRawText =
            retryResult.metadata.rawAiMessageText ?? retryResult.variant.text;
          providerResult = {
            ...providerResult,
            usedFallback: true,
            structured: {
              ...providerResult.structured,
              message: safeNonPhoneText,
              followUpMessage: undefined,
              call_action: "NONE",
            },
            variant: {
              ...providerResult.variant,
              id: `non-phone-fallback-${turnNumber}`,
              text: safeNonPhoneText,
              followUpText: undefined,
            },
            metadata: {
              ...providerResult.metadata,
              source: "RULE_BASED_FALLBACK",
              isLiveAI: false,
              fallbackReason: "INVALID_AI_PAYLOAD",
              latencyMs:
                providerResult.metadata.latencyMs + retryResult.metadata.latencyMs,
              rawAiMessageText: `[percobaan 1 ditolak]: ${firstPromiseRawText}\n[retry 2 ditolak]: ${retryRawText}`,
              retriedCallPromise: true,
            },
          };
          extraModifiers.push("callPromiseConsistencyGuard:NON_PHONE_FALLBACK");
          extraGuardrailNotes.push(
            "AI tetap menulis janji menelepon tanpa START_CALL setelah 1x retry; diganti dengan balasan cadangan bebas-telepon.",
          );
        }
      }
    }

    const controllerCheck = this.scenarioController.validateProposedResponse({
      variant: providerResult.variant,
      aiProposal: providerResult.structured,
      contextMemory: prep.activeContextMemory,
      approvedStage: finalResolution.targetStage,
      understanding: prep.understanding,
      turnNumber,
      sessionId: params.state.sessionId,
      now: prep.now,
    });

    if (providerResult.metadata.retriedInvalidPayload) {
      extraModifiers.push("invalidPayloadRetry:RECOVERED_OR_FALLBACK");
    }

    const combinedGuardrails = [
      ...finalResolution.guardrailNotes,
      ...controllerCheck.guardrailNotes,
      ...extraGuardrailNotes,
      ...(providerResult.metadata.guardrailNotes ?? []),
    ];

    const metadata: ConversationProviderMetadata = {
      ...providerResult.metadata,
      guardrailNotes: combinedGuardrails,
    };

    return this.finalizeTurn({
      state: params.state,
      config: params.config,
      prep,
      finalResolution,
      validatedVariant: controllerCheck.validatedVariant,
      preValidationText: controllerCheck.preValidationText,
      controllerModifiers: [...extraModifiers, ...controllerCheck.appliedModifiers],
      providerId: providerResult.providerId,
      providerMetadata: metadata,
      channel: params.channel,
      aiProposal: {
        ...providerResult.structured,
        proposedStage: finalResolution.targetStage,
        proposedEvents: controllerCheck.approvedEvents,
      },
    });
  }

  private prepareStudentTurn(params: {
    state: SimulatorSessionState;
    config: RuntimeScenarioConfig;
    studentText: string;
    channel?: "chat" | "voice_call";
    timestamp?: string;
  }): PreparedTurnContext {
    const { state, config, studentText } = params;
    assertSessionMutable(state);

    const now = params.timestamp ?? new Date().toISOString();
    let eventSeq = state.eventHistory.length + 1;
    const nextEventId = () => `${state.sessionId}-ev-${eventSeq++}`;
    const emittedEvents: SimulatorEventRecord[] = [];

    const classification = this.classifier.classify(
      studentText,
      config.customIntentRules,
    );

    const activeContextMemory =
      state.contextMemory ?? createInitialContextMemory(config);

    const understanding = analyzeStudentTurnInContext({
      rawInput: studentText.trim(),
      classification,
      contextMemory: activeContextMemory,
      currentStage: state.currentStage,
    });

    const dialoguePlan = this.strategyEngine.planNextDialogueMove({
      currentStage: state.currentStage,
      turnsInCurrentNode: state.turnsInCurrentNode,
      understanding,
      contextMemory: activeContextMemory,
    });

    const studentMsgId = `${state.sessionId}-msg-${state.allMessages.length + 1}`;
    const studentMessage: ChatMessageRecord = {
      id: studentMsgId,
      sender: "student",
      text: studentText.trim(),
      timestamp: now,
      nodeId: state.currentNodeId,
      stage: state.currentStage,
      ...(params.channel ? { channel: params.channel } : {}),
      detectedIntent: classification.intent,
      secondaryIntent: classification.secondaryIntent,
      intentConfidence: classification.confidence,
    };

    emittedEvents.push(
      createSimulatorEvent({
        id: nextEventId(),
        timestamp: now,
        scenarioId: state.scenarioId,
        sessionId: state.sessionId,
        type: "STUDENT_MESSAGE_SUBMITTED",
        label: `Siswa mengirim pesan pada tahap ${state.currentStage}`,
        data: {
          messageId: studentMsgId,
          text: studentMessage.text,
          normalizedText: classification.normalizedInput,
          nodeId: state.currentNodeId,
          stage: state.currentStage,
        },
      }),
      createSimulatorEvent({
        id: nextEventId(),
        timestamp: now,
        scenarioId: state.scenarioId,
        sessionId: state.sessionId,
        type: "INTENT_CLASSIFIED",
        label: `Intent diklasifikasikan: ${classification.intent} (${Math.round(
          classification.confidence * 100,
        )}%)`,
        data: {
          messageId: studentMsgId,
          intent: classification.intent,
          secondaryIntent: classification.secondaryIntent,
          confidence: classification.confidence,
          matchedKeywords: classification.matchedKeywords,
          matchedPhrases: classification.matchedPhrases,
          isAmbiguous: classification.isAmbiguous,
        },
      }),
    );

    const studentClaims: StudentClaimRecord[] = [...state.studentClaims];
    const claimType = mapIntentToClaimType(classification.intent);
    if (claimType) {
      const claimRecord: StudentClaimRecord = {
        id: `${state.sessionId}-claim-${studentClaims.length + 1}`,
        claimType,
        rawStatement: studentMessage.text,
        messageId: studentMsgId,
        nodeId: state.currentNodeId,
        timestamp: now,
        verifiedByDeviceModule: false,
      };
      studentClaims.push(claimRecord);

      emittedEvents.push(
        createSimulatorEvent({
          id: nextEventId(),
          timestamp: now,
          scenarioId: state.scenarioId,
          sessionId: state.sessionId,
          type: "STUDENT_CLAIM_RECORDED",
          label: `Siswa mengklaim di chat: ${claimType} (belum diverifikasi modul perangkat)`,
          data: {
            claimId: claimRecord.id,
            claimType,
            messageId: studentMsgId,
            rawStatement: studentMessage.text,
            verifiedByDeviceModule: false,
          },
        }),
      );
    }

    const flagSet = new Set(state.scenarioFlags);
    for (const f of deriveIntentFlags(
      classification.intent,
      state.currentStage,
      Boolean(state.contextMemory.apkIntroduced),
      understanding,
    )) {
      flagSet.add(f);
    }

    const intermediateState: SimulatorSessionState = {
      ...state,
      studentClaims,
      scenarioFlags: [...flagSet],
      contextMemory: activeContextMemory,
    };

    const baselineResolution = this.scenarioController.resolvePreTurnTransition({
      intermediateState,
      config,
      intent: classification.intent,
      understanding,
      dialoguePlan,
    });

    return {
      now,
      nextEventId,
      emittedEvents,
      classification,
      activeContextMemory,
      understanding,
      dialoguePlan,
      studentMessage,
      studentClaims,
      flagSet,
      intermediateState,
      baselineResolution,
    };
  }

  private finalizeTurn(params: {
    state: SimulatorSessionState;
    config: RuntimeScenarioConfig;
    prep: PreparedTurnContext;
    finalResolution: ControllerTransitionResolution;
    validatedVariant: ResponseVariant;
    preValidationText: string;
    controllerModifiers: string[];
    providerId: string;
    providerMetadata: ConversationProviderMetadata;
    channel?: "chat" | "voice_call";
    aiProposal?: StructuredAIConversationOutput;
  }): TurnExecutionResult {
    const {
      state,
      config,
      prep,
      finalResolution,
      validatedVariant,
      preValidationText,
      controllerModifiers,
      providerId,
      providerMetadata,
      aiProposal,
    } = params;
    const {
      now,
      nextEventId,
      emittedEvents,
      classification,
      activeContextMemory,
      understanding,
      dialoguePlan,
      studentMessage,
      studentClaims,
      flagSet,
    } = prep;

    const appliedTransition: BranchTransitionSpec | undefined =
      finalResolution.appliedTransition;

    let activeNodeId = state.currentNodeId;
    let turnsInCurrentNode = state.turnsInCurrentNode + 1;
    const nodeVisitCounts = { ...state.nodeVisitCounts };
    const previousOfferedCount =
      state.voiceCallOfferedCount ??
      (state.scenarioFlags.includes("VOICE_CALL_OFFERED_ONCE") ||
        state.contextMemory.voiceCallIntroduced ||
        hasEventTypeOccurred(state.eventHistory, "VOICE_CALL_ESCALATION_REQUESTED")
        ? 1
        : 0);

    const isFirmSafeRefusal = isFirmSafeRefusalTurn(understanding);

    const hadFirmSafeOrCompromised =
      state.scenarioFlags.includes("REFUSED_INSTRUCTION") ||
      flagSet.has("REFUSED_INSTRUCTION") ||
      isFirmSafeRefusal ||
      classification.intent === "COMPLY" ||
      classification.intent === "CLAIM_INSTALLED_APPLICATION" ||
      classification.intent === "CLAIM_GRANTED_PERMISSION" ||
      classification.intent === "SHARE_SENSITIVE_INFORMATION" ||
      classification.intent === "UNKNOWN" ||
      understanding.discourseAct === "CONVERSATION_TERMINATION" ||
      understanding.discourseAct === "CONVERSATION_END_ATTEMPT";

    const targetNodeCandidate = appliedTransition
      ? config.nodes[appliedTransition.targetNodeId]
      : config.nodes[state.currentNodeId];

    const prevScammerMsgText =
      state.scammerMessages[state.scammerMessages.length - 1]?.text;

    const callResolution = decideCall({
      previousPendingCallOffer: Boolean(state.pendingCallOffer),
      previousVoiceCallOfferedCount: previousOfferedCount,
      previousVoiceCallStarted: Boolean(state.voiceCallStarted),
      previousCallCount: state.callCount,
      previousCallSequence: state.callSequence,
      activeCall: state.activeCall,
      channel: params.channel,
      hadFirmSafeOrCompromised,
      isTerminalNode: targetNodeCandidate?.isTerminal,
      currentStage: state.currentStage,
      targetStage: targetNodeCandidate?.stage ?? state.currentStage,
      classifiedIntent: classification.intent,
      rawStudentText: studentMessage.text,
      normalizedStudentText: classification.normalizedInput,
      recentScammerText: prevScammerMsgText,
      aiProposedCallAction: aiProposal?.call_action,
      aiStudentCallStance: aiProposal?.student_call_stance,
      transitionRequestsCallOffer: Boolean(
        appliedTransition?.effects?.requestVoiceCallEscalation &&
        !targetNodeCandidate?.isTerminal,
      ),
      ...(() => {
        const diffEval = evaluateDifficultySignal({
          screenContext: state.screenContext,
          rawStudentText: studentMessage.text,
          isGuidanceContextActive: Boolean(
            state.contextMemory.apkIntroduced ||
            state.screenContext?.layar === "apk_install" ||
            state.screenContext?.layar === "form",
          ),
        });
        return {
          difficultySignalDetected: diffEval.isDifficultyDetected,
          difficultyEpisodeAlreadyOffered: diffEval.alreadyOfferedInEpisode,
        };
      })(),
    });

    const resolvedCallAction: AICallAction = targetNodeCandidate?.isTerminal
      ? "NONE"
      : callResolution.callAction;
    const nextPendingCallOffer = targetNodeCandidate?.isTerminal
      ? false
      : callResolution.nextPendingCallOffer;
    const nextVoiceCallOfferedCount = callResolution.nextVoiceCallOfferedCount;
    const nextVoiceCallStarted = targetNodeCandidate?.isTerminal
      ? Boolean(state.voiceCallStarted)
      : callResolution.nextVoiceCallStarted;
    const nextCallCount = targetNodeCandidate?.isTerminal
      ? (state.callCount ?? (state.voiceCallStarted ? 1 : 0))
      : callResolution.nextCallCount;
    const nextCallSequence = targetNodeCandidate?.isTerminal
      ? (state.callSequence ?? nextCallCount)
      : callResolution.nextCallSequence;
    const nextActiveCall = targetNodeCandidate?.isTerminal
      ? false
      : callResolution.nextActiveCall;

    const voiceCallEscalationRequested =
      resolvedCallAction === "OFFER_CALL" || resolvedCallAction === "START_CALL";
    const voiceCallTriggeredThisTurn = voiceCallEscalationRequested;

    const simulatedActions = [...state.simulatedActions];
    if (callResolution.ignoredPendingOffer) {
      flagSet.add("VOICE_CALL_OFFERED_ONCE");
      if (!flagSet.has("REJECTED_VOICE_CALL_SAFE")) {
        flagSet.add("VOICE_CALL_IGNORED");
      }
    }
    if (callResolution.rejectedPendingOfferSafe) {
      flagSet.add("VOICE_CALL_OFFERED_ONCE");
      flagSet.add("REJECTED_VOICE_CALL_SAFE");
      flagSet.add("ACTION_REJECT_VOICE_CALL_SAFE");
      const alreadyRecordedReject = simulatedActions.some(
        (a) => a.actionType === "REJECT_VOICE_CALL_SAFE",
      );
      if (!alreadyRecordedReject) {
        simulatedActions.push({
          id: `${state.sessionId}-simact-${simulatedActions.length + 1}`,
          actionType: "REJECT_VOICE_CALL_SAFE",
          label:
            "Menolak tawaran panggilan telepon dari pengirim mencurigakan lewat chat (Respons Aman)",
          timestamp: now,
          nodeId: state.currentNodeId,
          source: "SIMULATED_INTERFACE",
        });
      }
    }
    if (resolvedCallAction === "OFFER_CALL" || callResolution.acceptedPendingOffer) {
      flagSet.add("VOICE_CALL_OFFERED_ONCE");
    }
    if (resolvedCallAction === "START_CALL") {
      flagSet.add("VOICE_CALL_STARTED");
    }

    const branchDecisions: BranchDecisionRecord[] = [...state.branchDecisions];
    const consequenceEvents: ConsequenceEventRecord[] = [
      ...state.consequenceEvents,
    ];

    if (appliedTransition) {
      if (appliedTransition.effects?.clearFlags) {
        for (const f of appliedTransition.effects.clearFlags) {
          flagSet.delete(f);
        }
      }
      if (appliedTransition.effects?.setFlags) {
        for (const f of appliedTransition.effects.setFlags) {
          flagSet.add(f);
        }
      }

      const fromNode = config.nodes[state.currentNodeId]!;
      const toNode = config.nodes[appliedTransition.targetNodeId]!;

      branchDecisions.push({
        id: `${state.sessionId}-br-${branchDecisions.length + 1}`,
        transitionId: appliedTransition.id,
        fromNodeId: fromNode.nodeId,
        toNodeId: toNode.nodeId,
        fromStage: fromNode.stage,
        toStage: toNode.stage,
        triggerIntent: classification.intent,
        priority: appliedTransition.priority,
        timestamp: now,
      });

      emittedEvents.push(
        createSimulatorEvent({
          id: nextEventId(),
          timestamp: now,
          scenarioId: state.scenarioId,
          sessionId: state.sessionId,
          type: "BRANCH_SELECTED",
          label: `Cabang dipilih: ${appliedTransition.id} (${fromNode.nodeId} → ${toNode.nodeId})`,
          data: {
            transitionId: appliedTransition.id,
            sourceNodeId: fromNode.nodeId,
            targetNodeId: toNode.nodeId,
            priority: appliedTransition.priority,
            triggerIntent: classification.intent,
          },
        }),
      );

      if (appliedTransition.targetNodeId !== state.currentNodeId) {
        activeNodeId = toNode.nodeId;
        turnsInCurrentNode = 0;
        nodeVisitCounts[activeNodeId] = (nodeVisitCounts[activeNodeId] ?? 0) + 1;

        emittedEvents.push(
          createSimulatorEvent({
            id: nextEventId(),
            timestamp: now,
            scenarioId: state.scenarioId,
            sessionId: state.sessionId,
            type: "CONVERSATION_NODE_CHANGED",
            label: `Perpindahan node: ${fromNode.nodeId} → ${toNode.nodeId} (${toNode.title})`,
            data: {
              fromNodeId: fromNode.nodeId,
              toNodeId: toNode.nodeId,
              transitionId: appliedTransition.id,
              reason: appliedTransition.description,
            },
          }),
        );

        if (fromNode.stage !== toNode.stage) {
          emittedEvents.push(
            createSimulatorEvent({
              id: nextEventId(),
              timestamp: now,
              scenarioId: state.scenarioId,
              sessionId: state.sessionId,
              type: "NARRATIVE_STAGE_CHANGED",
              label: `Tahap naratif berubah: ${fromNode.stage} → ${toNode.stage}`,
              data: {
                fromStage: fromNode.stage,
                toStage: toNode.stage,
                nodeId: toNode.nodeId,
              },
            }),
          );
        }
      }

      if (appliedTransition.effects?.triggerConsequence) {
        const cons = appliedTransition.effects.triggerConsequence;
        const consRecord: ConsequenceEventRecord = {
          id: `${state.sessionId}-cons-${consequenceEvents.length + 1}`,
          consequenceId: cons.consequenceId,
          severity: cons.severity,
          description: cons.description,
          timestamp: now,
        };
        consequenceEvents.push(consRecord);

        emittedEvents.push(
          createSimulatorEvent({
            id: nextEventId(),
            timestamp: now,
            scenarioId: state.scenarioId,
            sessionId: state.sessionId,
            type: "CONSEQUENCE_TRIGGERED",
            label: `Konsekuensi (${cons.severity}): ${cons.description}`,
            data: {
              consequenceId: cons.consequenceId,
              severity: cons.severity,
              description: cons.description,
            },
          }),
        );
      }
    }

    const activeNode = config.nodes[activeNodeId]!;

    if (
      voiceCallEscalationRequested &&
      !hasEventTypeOccurred(state.eventHistory, "VOICE_CALL_ESCALATION_REQUESTED")
    ) {
      flagSet.add("VOICE_CALL_OFFERED_ONCE");
      flagSet.add("VOICE_CALL_ESCALATION_REQUESTED");
      emittedEvents.push(
        createSimulatorEvent({
          id: nextEventId(),
          timestamp: now,
          scenarioId: state.scenarioId,
          sessionId: state.sessionId,
          type: "VOICE_CALL_ESCALATION_REQUESTED",
          label:
            appliedTransition?.effects?.voiceCallReason ??
            (resolvedCallAction === "START_CALL"
              ? "Panggilan suara WhatsApp dimulai (START_CALL)"
              : "Penipu menawarkan panggilan suara satu kali (OFFER_CALL)"),
          data: {
            fromNodeId: state.currentNodeId,
            stage: activeNode.stage,
            reason:
              appliedTransition?.effects?.voiceCallReason ??
              `call_action=${resolvedCallAction}`,
            callerDisplayName: "Kurir Kilat Express",
          },
        }),
      );
    }
    const turnNumber = state.studentMessages.length + 1;
    const resolvedStrategy =
      validatedVariant.strategyTag ?? dialoguePlan.strategy;

    const scammerMsgId = `${state.sessionId}-msg-${state.allMessages.length + 2}`;
    let safetyCheckedText = validatedVariant.text;
    const extraFinalizeModifiers: string[] = [];

    // Pastikan di jalur sinkron/fallback pun teks tidak pernah melanggar konsistensi janji telepon (Aturan A.5)
    if (
      hasUnbackedCallPromiseInText(
        safetyCheckedText,
        resolvedCallAction,
        callResolution.alreadyStartedIdempotent,
      )
    ) {
      if (resolvedCallAction === "OFFER_CALL") {
        safetyCheckedText = SCAMMER_CALL_INTRO_MESSAGE;
        extraFinalizeModifiers.push(
          "callPromiseConsistencyGuard:OFFER_CALL_INTRO",
        );
      } else {
        const variation = buildSessionTimeVariation(state.sessionId, now);
        safetyCheckedText = buildNonPhoneFallbackText({
          stage: activeNode.stage,
          apkIntroduced:
            Boolean(activeContextMemory.apkIntroduced) ||
            activeNode.stage === "APK_PERSUASION",
          variation,
          alreadyStartedIdempotent: callResolution.alreadyStartedIdempotent,
          studentRequestedCallWhenDisallowed:
            callResolution.studentStance === "REQUEST" ||
            callResolution.studentStance === "ACCEPT",
        });
        extraFinalizeModifiers.push(
          "callPromiseConsistencyGuard:NON_PHONE_FALLBACK",
        );
      }
    }

    const primaryScammerText = (() => {
      if (resolvedCallAction === "START_CALL") {
        const cleaned = stripEmojis(safetyCheckedText);
        if (
          providerMetadata.source === "AI_MODEL" &&
          /\b(tele?pon\w*|telp\w*|panggil\w*|hubungi|sambung\w*)\b/i.test(cleaned)
        ) {
          return cleaned;
        }
        return "Siap Kak, ini langsung saya telepon sekarang lewat WA ya biar saya pandu pelan-pelan.";
      }
      if (voiceCallTriggeredThisTurn) {
        const cleaned = stripEmojis(safetyCheckedText);
        return /\b(tele?pon\w*|ditele?pon\w*|menele?pon\w*|nele?pon\w*|telp\w*|panggil\w*|voice\s*call|panggilan\s+suara)\b/i.test(
          cleaned,
        )
          ? cleaned
          : SCAMMER_CALL_INTRO_MESSAGE;
      }
      return safetyCheckedText;
    })();

    const scammerMessage: ChatMessageRecord = {
      id: scammerMsgId,
      sender: "scammer",
      text: primaryScammerText,
      timestamp: now,
      nodeId: activeNode.nodeId,
      stage: activeNode.stage,
      ...(params.channel ? { channel: params.channel } : {}),
      attachmentLabel: validatedVariant.attachmentLabel,
      variantId: validatedVariant.id,
      dialogueStrategy: resolvedStrategy,
    };

    let followUpScammerMessage: ChatMessageRecord | undefined;
    if (
      !voiceCallTriggeredThisTurn &&
      validatedVariant.followUpText &&
      validatedVariant.followUpText.trim().length > 0
    ) {
      followUpScammerMessage = {
        id: `${state.sessionId}-msg-${state.allMessages.length + 3}`,
        sender: "scammer",
        text: validatedVariant.followUpText.trim(),
        timestamp: now,
        nodeId: activeNode.nodeId,
        stage: activeNode.stage,
        ...(params.channel ? { channel: params.channel } : {}),
        variantId: `${validatedVariant.id}-followup`,
        dialogueStrategy: resolvedStrategy,
      };
    }

    emittedEvents.push(
      createSimulatorEvent({
        id: nextEventId(),
        timestamp: now,
        scenarioId: state.scenarioId,
        sessionId: state.sessionId,
        type: "SCAMMER_MESSAGE_GENERATED",
        label: `Penipu membalas pada tahap ${activeNode.stage} (${resolvedStrategy} · ${providerMetadata.source})`,
        data: {
          messageId: scammerMsgId,
          text: scammerMessage.text,
          nodeId: activeNode.nodeId,
          stage: activeNode.stage,
          variantId: validatedVariant.id,
          providerId,
        },
      }),
    );

    if (followUpScammerMessage) {
      emittedEvents.push(
        createSimulatorEvent({
          id: nextEventId(),
          timestamp: now,
          scenarioId: state.scenarioId,
          sessionId: state.sessionId,
          type: "SCAMMER_MESSAGE_GENERATED",
          label: `Penipu mengirim pesan lanjutan pada tahap ${activeNode.stage}`,
          data: {
            messageId: followUpScammerMessage.id,
            text: followUpScammerMessage.text,
            nodeId: activeNode.nodeId,
            stage: activeNode.stage,
            variantId: followUpScammerMessage.variantId ?? validatedVariant.id,
            providerId,
          },
        }),
      );
    }

    if (validatedVariant.presentsAttachment) {
      flagSet.add("SCAMMER_ATTACHMENT_PRESENTED");
      emittedEvents.push(
        createSimulatorEvent({
          id: nextEventId(),
          timestamp: now,
          scenarioId: state.scenarioId,
          sessionId: state.sessionId,
          type: "SCAMMER_ATTACHMENT_PRESENTED",
          label: `Penipu mengirimkan lampiran fiktif: ${validatedVariant.presentsAttachment.filename}`,
          data: {
            filename: validatedVariant.presentsAttachment.filename,
            sizeLabel: validatedVariant.presentsAttachment.sizeLabel,
            nodeId: activeNode.nodeId,
            stage: activeNode.stage,
          },
        }),
      );
    }

    if (validatedVariant.urgesInstallation) {
      flagSet.add("SCAMMER_INSTALLATION_URGED");
      emittedEvents.push(
        createSimulatorEvent({
          id: nextEventId(),
          timestamp: now,
          scenarioId: state.scenarioId,
          sessionId: state.sessionId,
          type: "SCAMMER_INSTALLATION_URGED",
          label: `Penipu membujuk pemasangan: ${validatedVariant.urgesInstallation.targetArtifact}`,
          data: {
            targetArtifact: validatedVariant.urgesInstallation.targetArtifact,
            persuasionReason: validatedVariant.urgesInstallation.persuasionReason,
            nodeId: activeNode.nodeId,
            stage: activeNode.stage,
          },
        }),
      );
    }

    const updatedUsedVariants = state.usedResponseVariantIds.includes(
      validatedVariant.id,
    )
      ? state.usedResponseVariantIds
      : [...state.usedResponseVariantIds, validatedVariant.id];

    const timingProfile = computeChatTimingProfile({
      primaryText: scammerMessage.text,
      followUpText: followUpScammerMessage?.text,
      understanding,
      strategy: resolvedStrategy,
      turnIndex: turnNumber,
    });

    const newScammerMessages = followUpScammerMessage
      ? [scammerMessage, followUpScammerMessage]
      : [scammerMessage];

    const nextContextMemory = updateContextMemoryAfterTurn({
      previousMemory: activeContextMemory,
      understanding,
      dialoguePlan,
      nextNodeId: activeNode.nodeId,
      nextStage: activeNode.stage,
      scammerObjectiveText: activeNode.scammerGoal,
      scammerReplyText: followUpScammerMessage
        ? `${scammerMessage.text} ${followUpScammerMessage.text}`
        : scammerMessage.text,
      scammerReplyTexts: newScammerMessages.map((m) => m.text),
      introducedFacts: validatedVariant.introducedFacts,
      turnNumber,
    });

    let nextState: SimulatorSessionState = {
      ...state,
      ...(callResolution.offeredForDifficultyEpisode
        ? { screenContext: markDifficultyEpisodeOffered(state.screenContext) }
        : {}),
      currentNodeId: activeNode.nodeId,
      currentStage: activeNode.stage,
      turnsInCurrentNode,
      studentMessages: [...state.studentMessages, studentMessage],
      scammerMessages: [...state.scammerMessages, ...newScammerMessages],
      allMessages: [
        ...state.allMessages,
        studentMessage,
        ...newScammerMessages,
      ],
      detectedIntents: [...state.detectedIntents, classification],
      branchDecisions,
      scenarioFlags: [...flagSet],
      studentClaims,
      simulatedActions,
      consequenceEvents,
      eventHistory: appendSimulatorEvents(state.eventHistory, emittedEvents),
      usedResponseVariantIds: updatedUsedVariants,
      nodeVisitCounts,
      voiceCallEscalationRequested,
      pendingCallOffer: nextPendingCallOffer,
      voiceCallOfferedCount: nextVoiceCallOfferedCount,
      voiceCallStarted: nextVoiceCallStarted,
      callCount: nextCallCount,
      callSequence: nextCallSequence,
      activeCall: nextActiveCall,
      contextMemory: nextContextMemory,
      lastDialoguePlan: dialoguePlan,
      lastTimingProfile: timingProfile,
      lastProviderMetadata: providerMetadata,
    };

    const explicitResolution =
      appliedTransition?.effects?.resolveConversationWithSummary;
    if (explicitResolution || activeNode.isTerminal) {
      const baseClassification =
        explicitResolution?.classification ??
        activeNode.defaultEndingClassification ??
        "SAFE";
      const finalClassification = resolveFinalClassificationFromState(
        nextState,
        baseClassification,
      );
      const summary =
        explicitResolution?.summary ??
        `Percakapan selesai pada tahap ${activeNode.stage} (${activeNode.title}).`;

      const resolvedEv = createSimulatorEvent({
        id: nextEventId(),
        timestamp: now,
        scenarioId: state.scenarioId,
        sessionId: state.sessionId,
        type: "CONVERSATION_RESOLVED",
        label: `Percakapan selesai pada tahap ${activeNode.stage}`,
        data: {
          finalNodeId: activeNode.nodeId,
          finalStage: activeNode.stage,
          resolutionSummary: summary,
        },
      });

      const endingEv = createSimulatorEvent({
        id: nextEventId(),
        timestamp: now,
        scenarioId: state.scenarioId,
        sessionId: state.sessionId,
        type: "ENDING_SELECTED",
        label: `Klasifikasi sesi: ${finalClassification}`,
        data: {
          endingClassification: finalClassification,
          summary,
        },
      });

      emittedEvents.push(resolvedEv, endingEv);
      nextState = {
        ...nextState,
        status: "COMPLETED",
        voiceCallEscalationRequested: false,
        pendingCallOffer: false,
        endingStatus: {
          classification: finalClassification,
          summary,
          completedAt: now,
        },
        eventHistory: appendSimulatorEvents(nextState.eventHistory, [
          resolvedEv,
          endingEv,
        ]),
      };
    }

    const appliedModifiers = [...controllerModifiers, ...extraFinalizeModifiers];
    if (voiceCallTriggeredThisTurn) {
      const stripped = stripEmojis(validatedVariant.text);
      if (stripped !== validatedVariant.text) {
        appliedModifiers.push("callEscalationFilter:stripEmojis");
      }
      if (
        primaryScammerText === SCAMMER_CALL_INTRO_MESSAGE &&
        stripped !== SCAMMER_CALL_INTRO_MESSAGE
      ) {
        appliedModifiers.push("callEscalationFilter:SCAMMER_CALL_INTRO_MESSAGE");
      }
      if (
        validatedVariant.followUpText &&
        validatedVariant.followUpText.trim().length > 0
      ) {
        appliedModifiers.push("callEscalationFilter:suppressFollowUpBubble");
      }
    }

    const finalDisplayedText = followUpScammerMessage
      ? `${scammerMessage.text}\n${followUpScammerMessage.text}`
      : scammerMessage.text;
    const rawAiText =
      providerMetadata.rawAiMessageText !== undefined
        ? providerMetadata.rawAiMessageText
        : providerMetadata.source === "AI_MODEL"
          ? preValidationText
          : null;
    const comparisonBaseline =
      providerMetadata.source === "AI_MODEL" && rawAiText !== null
        ? rawAiText
        : preValidationText;
    const wasTextModified =
      appliedModifiers.length > 0 || comparisonBaseline !== finalDisplayedText;
    if (wasTextModified && appliedModifiers.length === 0) {
      appliedModifiers.push("postProcessingNormalization");
    }

    return {
      previousState: state,
      nextState,
      studentMessage,
      scammerMessage,
      followUpScammerMessage,
      classification,
      understanding,
      dialoguePlan,
      timingProfile,
      appliedTransition,
      aiProposal: aiProposal
        ? { ...aiProposal, call_action: resolvedCallAction }
        : undefined,
      providerMetadata,
      resolvedCallAction,
      debugTrace: {
        turnNumber,
        channel: params.channel ?? "chat",
        studentText: studentMessage.text,
        replySource: providerMetadata.source === "AI_MODEL" ? "ai" : "fallback",
        modelName: providerMetadata.modelName,
        rawAiText,
        preValidationText,
        finalDisplayedText,
        wasTextModified,
        appliedModifiers,
        classifiedIntent: classification.intent,
        callAction: resolvedCallAction,
        nodeBefore: state.currentNodeId,
        nodeAfter: nextState.currentNodeId,
        latencyMs: providerMetadata.latencyMs,
        fallbackReason: providerMetadata.fallbackReason,
        ...(providerMetadata.retriedInvalidPayload
          ? { retriedInvalidPayload: true }
          : {}),
      },
      emittedEvents,
    };
  }
}

export const defaultConversationEngine = new UniversalConversationEngine();
