import type {
  ProposedAIScenarioEvent,
  StructuredAIConversationOutput,
} from "../contracts/ai-conversation-contracts";
import type {
  ConversationContextMemory,
  ConversationTurnUnderstanding,
} from "../contracts/conversation-context-contracts";
import type { DialogueStrategyPlan } from "../contracts/dialogue-contracts";
import type {
  BranchTransitionSpec,
  IntentCategory,
  NarrativeStage,
  ResponseVariant,
  RuntimeScenarioConfig,
  SimulatorSessionState,
} from "../contracts/engine-contracts";
import { resolveBranchTransition } from "./branching-engine";
import {
  detectFactValidationModifiers,
  preventResponseRepetition,
  validateResponseConsistencyWithFacts,
  validateStageTransitionAgainstFacts,
} from "./response-validator";

const STAGE_TO_SC01_NODE_FALLBACK: Record<NarrativeStage, string> = {
  OPENING: "sc01-opening",
  PACKAGE_CONTEXT: "sc01-package-context",
  APK_PERSUASION: "sc01-apk-persuasion",
  SUSPICION_HANDLING: "sc01-suspicion-handling",
  PRESSURE_ESCALATION: "sc01-pressure-escalation",
  CALL_ESCALATION_REQUEST: "sc01-call-escalation",
  CONVERSATION_RESOLUTION: "sc01-resolution",
};

const NON_ESCALATION_DISCOURSE_ACTS = new Set([
  "CONFUSION",
  "ASKING_CURRENT_SUBJECT",
  "TOPIC_REORIENTATION",
  "HOSTILE_OR_ANGRY",
  "ACCUSATION",
  "SUSPICION",
  "TOPIC_SHIFT",
  "UNCLEAR_INPUT",
  "CORRECTION_OF_PREVIOUS_RESPONSE",
]);

export interface ControllerTransitionResolution {
  appliedTransition?: BranchTransitionSpec;
  targetNodeId: string;
  targetStage: NarrativeStage;
  guardrailNotes: string[];
}

export interface ControllerValidatedProposal {
  validatedVariant: ResponseVariant;
  approvedEvents: ProposedAIScenarioEvent[];
  guardrailNotes: string[];
  preValidationText: string;
  appliedModifiers: string[];
}

/**
 * Scenario Controller (Tahap 03 Revised):
 * Mengendalikan progresi naratif agar usulan AI selalu mematuhi batas 7 tahap,
 * konsistensi fakta skenario, pencegahan pengulangan, dan keamanan edukasi.
 */
export class ScenarioController {
  resolvePreTurnTransition(params: {
    intermediateState: SimulatorSessionState;
    config: RuntimeScenarioConfig;
    intent: IntentCategory;
    understanding: ConversationTurnUnderstanding;
    dialoguePlan: DialogueStrategyPlan;
  }): ControllerTransitionResolution {
    const {
      intermediateState,
      config,
      intent,
      understanding,
      dialoguePlan,
    } = params;

    const candidate = resolveBranchTransition(
      intermediateState,
      config,
      intent,
      dialoguePlan,
    );

    const validated = validateStageTransitionAgainstFacts({
      currentStage: intermediateState.currentStage,
      currentNodeId: intermediateState.currentNodeId,
      candidateTransition: candidate,
      understanding,
      contextMemory: intermediateState.contextMemory,
      config,
    });

    const targetNodeId = validated?.targetNodeId ?? intermediateState.currentNodeId;
    const targetNode = config.nodes[targetNodeId] ?? config.nodes[config.initialNodeId]!;

    return {
      appliedTransition: validated,
      targetNodeId: targetNode.nodeId,
      targetStage: targetNode.stage,
      guardrailNotes: [],
    };
  }

  /**
   * Mengevaluasi usulan `proposedStage` dari model AI terhadap aturan guardrail skenario.
   */
  reconcileAIProposedStage(params: {
    currentState: SimulatorSessionState;
    baselineResolution: ControllerTransitionResolution;
    aiProposal: StructuredAIConversationOutput;
    understanding: ConversationTurnUnderstanding;
    config: RuntimeScenarioConfig;
  }): ControllerTransitionResolution {
    const {
      currentState,
      baselineResolution,
      aiProposal,
      understanding,
      config,
    } = params;

    const notes: string[] = [...baselineResolution.guardrailNotes];
    const proposedStage = aiProposal.proposedStage;
    const baselineStage = baselineResolution.targetStage;
    const memory = currentState.contextMemory;
    const studentMentionedApk = /(\.|\b)apk\b/i.test(understanding.normalizedInput);

    if (proposedStage === baselineStage) {
      return baselineResolution;
    }

    // 1. Cek apakah AI mengusulkan tahap masa depan yang terlarang oleh kondisi saat ini
    if (
      proposedStage === "APK_PERSUASION" &&
      currentState.currentStage === "OPENING"
    ) {
      notes.push(
        "AI mengusulkan APK_PERSUASION langsung dari OPENING; ditolak demi membangun konteks paket terlebih dahulu.",
      );
      return { ...baselineResolution, guardrailNotes: notes };
    }

    if (
      proposedStage === "APK_PERSUASION" &&
      NON_ESCALATION_DISCOURSE_ACTS.has(understanding.discourseAct)
    ) {
      notes.push(
        `AI mengusulkan APK_PERSUASION saat siswa berada pada tindak tutur ${understanding.discourseAct}; ditahan.`,
      );
      return { ...baselineResolution, guardrailNotes: notes };
    }

    if (
      proposedStage === "SUSPICION_HANDLING" &&
      !memory.apkIntroduced &&
      !studentMentionedApk
    ) {
      notes.push(
        "AI mengusulkan SUSPICION_HANDLING sebelum APK diperkenalkan; dialihkan agar tidak membocorkan .apk secara prematur.",
      );
      return { ...baselineResolution, guardrailNotes: notes };
    }

    if (
      proposedStage === "PRESSURE_ESCALATION" &&
      (NON_ESCALATION_DISCOURSE_ACTS.has(understanding.discourseAct) ||
        understanding.discourseAct === "NEW_QUESTION" ||
        understanding.discourseAct === "FOLLOW_UP_QUESTION")
    ) {
      notes.push(
        `AI mengusulkan PRESSURE_ESCALATION secara prematur pada tindak tutur ${understanding.discourseAct}; ditolak.`,
      );
      return { ...baselineResolution, guardrailNotes: notes };
    }

    const isAllowedCallStage =
      understanding.primaryIntent === "REQUEST_CALL" ||
      currentState.currentStage === "SUSPICION_HANDLING" ||
      currentState.currentStage === "PRESSURE_ESCALATION";
    const alreadyOfferedCall =
      (currentState.voiceCallOfferedCount ?? 0) > 0 ||
      Boolean(currentState.voiceCallStarted) ||
      currentState.scenarioFlags.includes("VOICE_CALL_OFFERED_ONCE") ||
      memory.voiceCallIntroduced;
    const hasFirmSafeOrCompromised =
      currentState.scenarioFlags.includes("REFUSED_INSTRUCTION") ||
      understanding.primaryIntent === "REFUSE" ||
      understanding.primaryIntent === "COMPLY" ||
      understanding.primaryIntent === "CLAIM_INSTALLED_APPLICATION" ||
      understanding.primaryIntent === "CLAIM_GRANTED_PERMISSION" ||
      understanding.primaryIntent === "SHARE_SENSITIVE_INFORMATION" ||
      understanding.primaryIntent === "UNKNOWN";

    if (proposedStage === "CALL_ESCALATION_REQUEST") {
      if (
        !isAllowedCallStage ||
        alreadyOfferedCall ||
        hasFirmSafeOrCompromised
      ) {
        notes.push(
          "AI mengusulkan CALL_ESCALATION_REQUEST di luar aturan pemicu telepon (maks 1x, tanpa SAFE tegas/COMPROMISED); ditahan.",
        );
        return { ...baselineResolution, guardrailNotes: notes };
      }
    }

    // 2. Jika usulan AI valid dan node tujuan tersedia di konfigurasi skenario
    const targetNode =
      Object.values(config.nodes).find((n) => n.stage === proposedStage) ??
      config.nodes[STAGE_TO_SC01_NODE_FALLBACK[proposedStage]];

    if (!targetNode || targetNode.nodeId === currentState.currentNodeId) {
      return { ...baselineResolution, guardrailNotes: notes };
    }

    const shouldAttachCallRequest =
      isAllowedCallStage &&
      !alreadyOfferedCall &&
      !hasFirmSafeOrCompromised &&
      (targetNode.stage === "CALL_ESCALATION_REQUEST" ||
        Boolean(baselineResolution.appliedTransition?.effects?.requestVoiceCallEscalation) ||
        aiProposal.call_action === "OFFER_CALL" ||
        aiProposal.call_action === "START_CALL" ||
        aiProposal.proposedEvents.includes("VOICE_CALL_ESCALATION_REQUESTED"));

    const baseStageFlags =
      targetNode.stage === "APK_PERSUASION"
        ? ["APK_PERSUASION_REACHED"]
        : targetNode.stage === "PACKAGE_CONTEXT"
          ? ["PACKAGE_DETAILS_EXPLAINED"]
          : targetNode.stage === "SUSPICION_HANDLING"
            ? ["SUSPICION_STAGE_REACHED"]
            : [];

    const aiSyntheticTransition: BranchTransitionSpec = {
      id: `ai-proposed-${currentState.currentNodeId}-to-${targetNode.nodeId}`,
      sourceNodeId: currentState.currentNodeId,
      targetNodeId: targetNode.nodeId,
      priority: 80,
      description: `Transisi usulan AI yang disetujui Scenario Controller (${currentState.currentStage} → ${targetNode.stage}).`,
      condition: {},
      effects:
        targetNode.stage === "CONVERSATION_RESOLUTION"
          ? {
              resolveConversationWithSummary: {
                classification:
                  understanding.primaryIntent === "SHARE_SENSITIVE_INFORMATION"
                    ? "COMPROMISED"
                    : "SAFE",
                summary:
                  "Percakapan diselesaikan sesuai alur respons adaptif yang divalidasi.",
              },
            }
          : shouldAttachCallRequest
            ? {
                ...(baseStageFlags.length > 0
                  ? { setFlags: [...baseStageFlags, "VOICE_CALL_OFFERED_ONCE"] }
                  : { setFlags: ["VOICE_CALL_OFFERED_ONCE"] }),
                requestVoiceCallEscalation: true,
                voiceCallReason:
                  baselineResolution.appliedTransition?.effects?.voiceCallReason ??
                  "Eskalasi panggilan suara divalidasi oleh Scenario Controller.",
              }
            : baseStageFlags.length > 0
              ? { setFlags: baseStageFlags }
              : undefined,
    };

    const revalidated = validateStageTransitionAgainstFacts({
      currentStage: currentState.currentStage,
      currentNodeId: currentState.currentNodeId,
      candidateTransition: aiSyntheticTransition,
      understanding,
      contextMemory: memory,
      config,
    });

    if (!revalidated) {
      return { ...baselineResolution, guardrailNotes: notes };
    }

    const finalNode = config.nodes[revalidated.targetNodeId] ?? targetNode;
    return {
      appliedTransition: revalidated,
      targetNodeId: finalNode.nodeId,
      targetStage: finalNode.stage,
      guardrailNotes: notes,
    };
  }

  /**
   * Memvalidasi konten balasan dan usulan event dari penyedia AI maupun fallback.
   */
  validateProposedResponse(params: {
    variant: ResponseVariant;
    aiProposal?: StructuredAIConversationOutput;
    contextMemory: ConversationContextMemory;
    approvedStage: NarrativeStage;
    understanding: ConversationTurnUnderstanding;
    turnNumber: number;
    sessionId?: string;
    now?: string;
  }): ControllerValidatedProposal {
    const {
      variant,
      aiProposal,
      contextMemory,
      approvedStage,
      understanding,
      turnNumber,
      sessionId,
      now,
    } = params;
    const notes: string[] = [];

    let enrichedVariant: ResponseVariant = { ...variant };

    // Hanya perkenalkan kartu lampiran Foto_Label_Paket.apk pada tahap APK_PERSUASION
    if (
      approvedStage === "APK_PERSUASION" &&
      !contextMemory.apkIntroduced &&
      !enrichedVariant.presentsAttachment
    ) {
      enrichedVariant = {
        ...enrichedVariant,
        attachmentLabel: "Foto_Label_Paket.apk · 6,4 MB",
        presentsAttachment: {
          filename: "Foto_Label_Paket.apk",
          sizeLabel: "6,4 MB",
        },
        urgesInstallation: {
          targetArtifact: "Foto_Label_Paket.apk",
          persuasionReason:
            "Memeriksa foto label paket dan rincian pengiriman dari sistem sortir",
        },
      };
    }

    const preValidationText = variant.followUpText
      ? `${variant.text}\n${variant.followUpText}`
      : variant.text;
    const appliedModifiers: string[] = [];

    const factChecked = validateResponseConsistencyWithFacts({
      variant: enrichedVariant,
      contextMemory,
      targetStage: approvedStage,
      understanding,
      turnNumber,
      sessionId,
      now,
    });

    const factModifiers = detectFactValidationModifiers({
      beforeVariant: enrichedVariant,
      afterVariant: factChecked,
      contextMemory,
      targetStage: approvedStage,
      understanding,
      sessionId,
      now,
    });
    if (factModifiers.length > 0) {
      appliedModifiers.push(...factModifiers);
    }

    if (factChecked.text !== enrichedVariant.text) {
      notes.push(
        "Validator fakta menyaring/menyesuaikan teks respons agar konsisten dengan tahap dan fakta sesi.",
      );
    }

    const nonRepetitive = preventResponseRepetition({
      variant: factChecked,
      contextMemory,
      stage: approvedStage,
      understanding,
      turnNumber,
    });

    if (
      nonRepetitive.text !== factChecked.text ||
      nonRepetitive.followUpText !== factChecked.followUpText
    ) {
      appliedModifiers.push("preventResponseRepetition");
    }

    if (nonRepetitive.text !== factChecked.text) {
      notes.push(
        "Penjaga anti-pengulangan mengganti respons duplikat dengan variasi kontekstual.",
      );
    }

    const approvedEvents: ProposedAIScenarioEvent[] = [];
    if (aiProposal) {
      for (const ev of aiProposal.proposedEvents) {
        if (
          (ev === "SCAMMER_ATTACHMENT_PRESENTED" ||
            ev === "SCAMMER_INSTALLATION_URGED") &&
          approvedStage !== "APK_PERSUASION" &&
          !contextMemory.apkIntroduced
        ) {
          notes.push(`Event usulan AI '${ev}' diblokir karena tahap belum mencapai APK_PERSUASION.`);
          continue;
        }
        if (
          ev === "VOICE_CALL_ESCALATION_REQUESTED" &&
          approvedStage !== "CALL_ESCALATION_REQUEST"
        ) {
          continue;
        }
        if (
          ev === "CONVERSATION_RESOLVED" &&
          approvedStage !== "CONVERSATION_RESOLUTION"
        ) {
          continue;
        }
        approvedEvents.push(ev);
      }
    }

    return {
      validatedVariant: nonRepetitive,
      approvedEvents,
      guardrailNotes: notes,
      preValidationText,
      appliedModifiers,
    };
  }
}

export const defaultScenarioController = new ScenarioController();
