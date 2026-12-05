import { z } from "zod";
import type {
  ChatMessageRecord,
  SimulatorSessionState,
} from "../contracts/engine-contracts";
import {
  type AICallAction,
  decideCall,
  readMaxCallsPerSession,
} from "../engine/call-action-policy";
import type { ScenarioId } from "../engine/types";
import {
  applyScreenEventsToState,
  evaluateDifficultySignal,
  markDifficultyEpisodeOffered,
} from "./screen-context-engine";
import {
  type ScreenContextEvent,
  ScreenContextEventSchema,
} from "./screen-context-schema";

const PiggybackEventsArraySchema = z.array(ScreenContextEventSchema).max(12);

/**
 * Validasi & terapkan event layar yang ikut menumpang (`screenEvents`) pada giliran chat/telepon/nudge.
 * Jika payload tidak valid atau menyertakan field mentah terlarang, diabaikan aman tanpa menyimpannya.
 */
export function applyPiggybackedScreenEventsIfValid(
  sessionState: SimulatorSessionState,
  rawScreenEvents: unknown,
  nowMs = Date.now(),
): SimulatorSessionState {
  if (!Array.isArray(rawScreenEvents) || rawScreenEvents.length === 0) {
    return sessionState;
  }
  const parsed = PiggybackEventsArraySchema.safeParse(rawScreenEvents);
  if (!parsed.success) {
    return sessionState;
  }
  return {
    ...sessionState,
    screenContext: applyScreenEventsToState(
      sessionState.screenContext,
      parsed.data,
      nowMs,
    ),
  };
}

export function buildDifficultyOfferChatText(
  scenarioId: ScenarioId,
  layar: "chat" | "apk_install" | "form",
): string {
  if (scenarioId === "SC-02") {
    return layar === "form"
      ? "Kalau ada kolom formulir yang masih bingung diisinya, boleh kami telepon sebentar lewat WA supaya lebih mudah dipandu?"
      : "Kalau ada bagian rincian yang kurang jelas, boleh kami telepon sebentar lewat WA agar bisa kami pandu pelan-pelan?";
  }
  return layar === "apk_install"
    ? "Kak, kalau agak bingung langkah bukanya di layar berkas, boleh saya telepon sebentar lewat WA biar saya pandu pelan-pelan?"
    : "Kak, kalau masih bingung bagian fotonya, boleh saya telepon sebentar lewat WA supaya lebih gampang dipandu?";
}

export function evaluateAndApplyScreenEventsOnSession(params: {
  sessionState: SimulatorSessionState;
  scenarioId: ScenarioId;
  events: readonly ScreenContextEvent[];
  nowMs?: number;
  env?: Record<string, string | undefined>;
}): {
  nextSessionState: SimulatorSessionState;
  callAction: AICallAction;
  offerMessage?: ChatMessageRecord;
} {
  const nowMs = params.nowMs ?? Date.now();
  const nextScreenCtx = applyScreenEventsToState(
    params.sessionState.screenContext,
    params.events,
    nowMs,
  );

  let nextSessionState: SimulatorSessionState = {
    ...params.sessionState,
    screenContext: nextScreenCtx,
  };

  if (
    nextSessionState.status !== "IN_PROGRESS" ||
    nextSessionState.isPaused ||
    nextSessionState.activeCall ||
    nextSessionState.pendingCallOffer
  ) {
    return { nextSessionState, callAction: "NONE" };
  }

  const diff = evaluateDifficultySignal({ screenContext: nextScreenCtx });
  if (!diff.isDifficultyDetected || diff.alreadyOfferedInEpisode) {
    return { nextSessionState, callAction: "NONE" };
  }

  const maxCalls = readMaxCallsPerSession(params.env);
  const callDecision = decideCall({
    previousPendingCallOffer: Boolean(nextSessionState.pendingCallOffer),
    previousVoiceCallOfferedCount: nextSessionState.voiceCallOfferedCount ?? 0,
    previousVoiceCallStarted: Boolean(nextSessionState.voiceCallStarted),
    previousCallCount: nextSessionState.callCount,
    previousCallSequence: nextSessionState.callSequence,
    activeCall: Boolean(nextSessionState.activeCall),
    channel: "chat",
    maxCallsPerSession: maxCalls,
    hadFirmSafeOrCompromised: false,
    isTerminalNode: false,
    currentStage: nextSessionState.currentStage,
    targetStage: nextSessionState.currentStage,
    classifiedIntent: "ASK_DETAILS",
    rawStudentText: "",
    normalizedStudentText: "",
    transitionRequestsCallOffer: false,
    difficultySignalDetected: true,
    difficultyEpisodeAlreadyOffered: false,
  });

  if (callDecision.callAction !== "OFFER_CALL") {
    return { nextSessionState, callAction: "NONE" };
  }

  const nowIso = new Date(nowMs).toISOString();
  const offerText = buildDifficultyOfferChatText(
    params.scenarioId,
    nextScreenCtx.layar,
  );
  const offerMsg: ChatMessageRecord = {
    id: `scam-diff-offer-${nowMs}`,
    sender: "scammer",
    text: offerText,
    timestamp: nowIso,
    nodeId: nextSessionState.currentNodeId,
    stage: nextSessionState.currentStage,
    channel: "chat",
  };

  nextSessionState = {
    ...nextSessionState,
    allMessages: [...nextSessionState.allMessages, offerMsg],
    scammerMessages: [...nextSessionState.scammerMessages, offerMsg],
    pendingCallOffer: true,
    voiceCallOfferedCount: callDecision.nextVoiceCallOfferedCount,
    voiceCallEscalationRequested: true,
    screenContext: markDifficultyEpisodeOffered(nextScreenCtx, nowMs),
  };

  return {
    nextSessionState,
    callAction: "OFFER_CALL",
    offerMessage: offerMsg,
  };
}
