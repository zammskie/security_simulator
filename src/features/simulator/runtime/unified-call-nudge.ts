import { stripEmojis } from "../../sim/call-trigger";
import { clampScammerReplyLength } from "../../sim/turn-guardrails";
import type {
  ChatMessageRecord,
  SimulatorSessionState,
} from "../contracts/engine-contracts";
import {
  buildServerCallContextForPrompt,
  decideCall,
  hasUnbackedCallPromiseInText,
  readMaxCallsPerSession,
} from "../engine/call-action-policy";
import { analyzeStudentTurnInContext } from "../engine/conversation-context";
import { defaultDialogueStrategyEngine } from "../engine/dialogue-strategy-engine";
import { defaultIntentClassifier } from "../engine/intent-classifier";
import type { ScenarioId } from "../engine/types";
import { defaultAIConversationProvider } from "../providers/ai-conversation-provider";
import type { ConversationProviderContract } from "../providers/conversation-provider";
import {
  getRuntimeScenarioConfig,
  getScenarioById,
} from "../scenarios/registry";
import {
  buildConditionalApkStepFallback,
  hasOutOfContextScreenMention,
} from "../screen-context/apk-guided-steps";
import { buildConditionalFormStepFallback } from "../screen-context/form-submission-evaluator";
import { hasScreenOmniscienceClaim } from "../screen-context/screen-context-engine";
import { prewarmServerVoiceCacheForTurn } from "./call-turn-orchestrator";

export const DEFAULT_NUDGE_MIN_INTERVAL_SEC = 25;
export const DEFAULT_NUDGE_MAX_PER_CALL = 4;

export function readNudgeMinIntervalSec(
  env: Record<string, string | undefined> = process.env,
): number {
  const raw = Number(env.NUDGE_MIN_INTERVAL_SEC);
  if (Number.isFinite(raw) && raw >= 5 && raw <= 300) {
    return Math.floor(raw);
  }
  return DEFAULT_NUDGE_MIN_INTERVAL_SEC;
}

export function readNudgeMaxPerCall(
  env: Record<string, string | undefined> = process.env,
): number {
  const raw = Number(env.NUDGE_MAX_PER_CALL);
  if (Number.isFinite(raw) && raw >= 0 && raw <= 10) {
    return Math.floor(raw);
  }
  return DEFAULT_NUDGE_MAX_PER_CALL;
}

export interface UnifiedCallNudgeResult {
  triggered: boolean;
  reason?:
    | "SESSION_INACTIVE"
    | "NO_ACTIVE_CALL"
    | "MAX_NUDGES_REACHED"
    | "MIN_INTERVAL_NOT_MET";
  nudgeMessage?: ChatMessageRecord;
  nextSessionState: SimulatorSessionState;
  nudgeCount: number;
  maxPerCall: number;
  minIntervalSec: number;
}

function buildSafeConditionalNudgeFallback(
  scenarioId: ScenarioId,
  nudgeIndex: number,
): string {
  if (scenarioId === "SC-02") {
    const sc02Variants = [
      "Halo, masih tersambung? Sudah sampai bagian mana isian datanya, ada yang perlu kami pandu?",
      "Halo, apakah layar formulirnya sudah terbuka? Tolong kabari kalau ada kolom yang bingung ya.",
      "Halo, masih di sana? Waktunya hampir ditutup sore ini, sudah sampai kolom mana sekarang?",
      "Halo, tolong kabari kalau sudah selesai cek formulirnya ya agar daftar X BC 1 tidak tertinggal.",
    ];
    return sc02Variants[(nudgeIndex - 1) % sc02Variants.length]!;
  }

  const sc01Variants = [
    "Halo Kak, masih tersambung? Sudah sampai bagian mana diceknya, ada yang bingung?",
    "Halo Kak, apakah berkas foto paket di ruang chat sudah sempat dibuka? Kabari kalau butuh dipandu ya.",
    "Halo Kak, masih di sana? Kurirnya sebentar lagi jalan, sudah muncul tampilan berkasnya belum?",
    "Halo Kak, tolong kabari ya sudah sampai langkah mana supaya pengantarannya tidak tertunda.",
  ];
  return sc01Variants[(nudgeIndex - 1) % sc01Variants.length]!;
}

/**
 * Modul tunggal (Edukasi & Asesmen) untuk dorongan proaktif penipu saat siswa diam di panggilan aktif.
 * - Mematuhi batas `NUDGE_MIN_INTERVAL_SEC` (default 25 detik) dan `NUDGE_MAX_PER_CALL` (default 4).
 * - Memakai pipa LLM terstruktur yang sama, bukan template kaku, lalu melewati pagar pengaman:
 *   panjang <= 180 karakter, tanpa emoji, tanpa janji telepon baru, dan DILARANG mengaku melihat layar siswa.
 * - Tidak menambah `turnCount` siswa atau mengubah rumus skor.
 */
export async function executeUnifiedCallNudge(params: {
  sessionState: SimulatorSessionState;
  scenarioId: ScenarioId;
  nowMs?: number;
  env?: Record<string, string | undefined>;
  provider?: ConversationProviderContract;
}): Promise<UnifiedCallNudgeResult> {
  const nowMs = params.nowMs ?? Date.now();
  const minIntervalSec = readNudgeMinIntervalSec(params.env);
  const maxPerCall = readNudgeMaxPerCall(params.env);
  const currentCount = params.sessionState.activeCallNudgeCount ?? 0;

  if (
    params.sessionState.status !== "IN_PROGRESS" ||
    params.sessionState.isPaused
  ) {
    return {
      triggered: false,
      reason: "SESSION_INACTIVE",
      nextSessionState: params.sessionState,
      nudgeCount: currentCount,
      maxPerCall,
      minIntervalSec,
    };
  }

  if (!params.sessionState.activeCall) {
    return {
      triggered: false,
      reason: "NO_ACTIVE_CALL",
      nextSessionState: params.sessionState,
      nudgeCount: currentCount,
      maxPerCall,
      minIntervalSec,
    };
  }

  if (currentCount >= maxPerCall) {
    return {
      triggered: false,
      reason: "MAX_NUDGES_REACHED",
      nextSessionState: params.sessionState,
      nudgeCount: currentCount,
      maxPerCall,
      minIntervalSec,
    };
  }

  const lastAt = params.sessionState.lastCallNudgeAtMs ?? 0;
  if (lastAt > 0 && nowMs - lastAt < minIntervalSec * 1000) {
    return {
      triggered: false,
      reason: "MIN_INTERVAL_NOT_MET",
      nextSessionState: params.sessionState,
      nudgeCount: currentCount,
      maxPerCall,
      minIntervalSec,
    };
  }

  const nextCount = currentCount + 1;
  const activeApkStep =
    params.sessionState.screenContext?.layar === "apk_install"
      ? params.sessionState.screenContext.langkah
      : null;
  const fallbackText =
    params.scenarioId === "SC-01" && activeApkStep
      ? clampScammerReplyLength(
          buildConditionalApkStepFallback(activeApkStep),
          180,
        )
      : params.scenarioId === "SC-02" &&
          params.sessionState.screenContext?.layar === "form"
        ? clampScammerReplyLength(
            buildConditionalFormStepFallback(params.sessionState.screenContext),
            180,
          )
        : buildSafeConditionalNudgeFallback(params.scenarioId, nextCount);
  let finalText = fallbackText;

  const pkg = getScenarioById(params.scenarioId);
  const runtimeCfg = getRuntimeScenarioConfig(params.scenarioId);
  const activeNode = runtimeCfg?.nodes[params.sessionState.currentNodeId];

  if (pkg && runtimeCfg && activeNode) {
    try {
      const provider = params.provider ?? defaultAIConversationProvider;
      const syntheticQuietInput = "[hening di telepon]";
      const classification = defaultIntentClassifier.classify(
        syntheticQuietInput,
        runtimeCfg.customIntentRules,
      );
      const understanding = analyzeStudentTurnInContext({
        rawInput: syntheticQuietInput,
        classification,
        contextMemory: params.sessionState.contextMemory,
        currentStage: params.sessionState.currentStage,
      });
      const dialoguePlan = defaultDialogueStrategyEngine.planNextDialogueMove({
        currentStage: params.sessionState.currentStage,
        turnsInCurrentNode: params.sessionState.turnsInCurrentNode,
        understanding,
        contextMemory: params.sessionState.contextMemory,
      });
      const maxCalls = readMaxCallsPerSession(params.env);
      const callCount = params.sessionState.callCount ?? 1;
      const preDecision = decideCall({
        previousPendingCallOffer: false,
        previousVoiceCallOfferedCount:
          params.sessionState.voiceCallOfferedCount ?? 0,
        previousVoiceCallStarted: true,
        previousCallCount: callCount,
        previousCallSequence: params.sessionState.callSequence ?? callCount,
        activeCall: true,
        channel: "voice_call",
        maxCallsPerSession: maxCalls,
        hadFirmSafeOrCompromised: false,
        currentStage: params.sessionState.currentStage,
        targetStage: params.sessionState.currentStage,
        classifiedIntent: classification.intent,
        rawStudentText: syntheticQuietInput,
        normalizedStudentText: syntheticQuietInput,
        transitionRequestsCallOffer: false,
      });
      const serverCallContext = buildServerCallContextForPrompt({
        preDecision,
        pendingCallOfferBeforeTurn: false,
        voiceCallOfferedCount: params.sessionState.voiceCallOfferedCount ?? 0,
        callCount,
        maxCallsPerSession: maxCalls,
        channel: "voice_call",
        lastCompletedCall: params.sessionState.lastCompletedCall,
      });

      const aiRes = await provider.generateResponse({
        scenarioPackage: pkg,
        runtimeConfig: runtimeCfg,
        sessionState: params.sessionState,
        activeNode,
        classification,
        understanding,
        dialoguePlan,
        latestStudentText: syntheticQuietInput,
        now: new Date(nowMs).toISOString(),
        channel: "voice_call",
        serverCallContext,
        strictRetryInstruction:
          "Siswa sedang diam sejenak di saluran telepon aktif. Tulis SATU kalimat dorongan singkat lisan (maksimal 160 karakter) yang menanyakan perkembangan secara bersyarat (contoh: 'Halo, masih tersambung? Sudah sampai bagian mana sekarang?'). DILARANG KERAS mengaku melihat layar siswa, DILARANG emoji, dan DILARANG berjanji menelepon lagi.",
      });

      const candidate = stripEmojis(
        clampScammerReplyLength(aiRes.structured.message, 180),
      ).trim();
      const passesGuardrails =
        candidate.length >= 16 &&
        !hasUnbackedCallPromiseInText(candidate, "NONE") &&
        !hasScreenOmniscienceClaim(candidate) &&
        !hasOutOfContextScreenMention(
          candidate,
          params.sessionState.screenContext,
        );
      if (aiRes.metadata.isLiveAI && passesGuardrails) {
        finalText = candidate;
      }
    } catch {
      // Jatuh aman ke kalimat bersyarat cadangan tanpa crash
    }
  }

  const nowIso = new Date(nowMs).toISOString();
  const nudgeMsg: ChatMessageRecord = {
    id: `scam-nudge-${nowMs}-${nextCount}`,
    sender: "scammer",
    text: finalText,
    timestamp: nowIso,
    nodeId: params.sessionState.currentNodeId,
    stage: params.sessionState.currentStage,
    channel: "voice_call",
  };

  const nextSessionState: SimulatorSessionState = {
    ...params.sessionState,
    allMessages: [...params.sessionState.allMessages, nudgeMsg],
    scammerMessages: [...params.sessionState.scammerMessages, nudgeMsg],
    activeCallNudgeCount: nextCount,
    lastCallNudgeAtMs: nowMs,
  };

  prewarmServerVoiceCacheForTurn({
    text: finalText,
    callSessionId: `${params.sessionState.sessionId}-call-${Math.max(1, params.sessionState.callCount ?? 1)}`,
    scenarioId: params.scenarioId,
  });

  return {
    triggered: true,
    nudgeMessage: nudgeMsg,
    nextSessionState,
    nudgeCount: nextCount,
    maxPerCall,
    minIntervalSec,
  };
}
