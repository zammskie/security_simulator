import type { SimIntentCategory, SimMessage, SimNodeCode } from "./nodes";
import { NODES } from "./nodes";
import type { SimMode } from "./score";
import { transition, type SimHistoryEntry, type SimTransitionResult } from "./transition";

export const SCAMMER_CALL_INTRO_MESSAGE =
  "Kak, lebih cepat kalau saya telepon, boleh ya? Sebentar saja.";

export const CALL_BANNER_EDU_EXPLANATION =
  "Penipu meminta panggilan suara karena kamu mulai curiga di chat, supaya kamu terburu-buru dan tidak sempat memeriksa bukti.";

export const CALL_BANNER_EXAM_NEUTRAL =
  "Panggilan suara masuk dari pengirim di chat.";

const EMOJI_REGEX =
  /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]/gu;

export function hasEmoji(text: string): boolean {
  EMOJI_REGEX.lastIndex = 0;
  return EMOJI_REGEX.test(text);
}

export function stripEmojis(text: string): string {
  return text.replace(EMOJI_REGEX, "").replace(/\s{2,}/g, " ").trim();
}

export interface IncomingCallBannerView {
  mode: SimMode;
  callerLabel: string;
  headline: string;
  description: string;
  includesReasonExplanation: boolean;
}

export function buildIncomingCallBannerView(
  mode: SimMode,
  callerName = "Kurir Ekspedisi",
): IncomingCallBannerView {
  if (mode === "exam") {
    return {
      mode: "exam",
      callerLabel: callerName,
      headline: `${callerName} memanggil lewat telepon`,
      description: CALL_BANNER_EXAM_NEUTRAL,
      includesReasonExplanation: false,
    };
  }

  return {
    mode: "edu",
    callerLabel: callerName,
    headline: `${callerName} meminta panggilan suara`,
    description: CALL_BANNER_EDU_EXPLANATION,
    includesReasonExplanation: true,
  };
}

export type SimCallDecisionAction =
  | "REJECTED_CALL_SAFE"
  | "IGNORED_CALL"
  | "TIMEOUT_CALL_PROBING";

export interface SimCallDecisionRecord {
  action: SimCallDecisionAction;
  node: SimNodeCode;
  turn: number;
  summary: string;
}

export interface SimCallTriggerState {
  node: SimNodeCode;
  turn: number;
  off: number;
  penalty: boolean;
  ended: boolean;
  hist: SimHistoryEntry[];
  chatLog: SimMessage[];
  callOfferedCount: number;
  callOfferActive: boolean;
  showIncomingCallButton: boolean;
  hadFirmSafe: boolean;
  hadCompromised: boolean;
  safeCallRejections: number;
  decisions: SimCallDecisionRecord[];
}

export function createSimCallTriggerState(): SimCallTriggerState {
  return {
    node: "N1",
    turn: 0,
    off: 0,
    penalty: false,
    ended: false,
    hist: [],
    chatLog: [...NODES.N1.msgs],
    callOfferedCount: 0,
    callOfferActive: false,
    showIncomingCallButton: false,
    hadFirmSafe: false,
    hadCompromised: false,
    safeCallRejections: 0,
    decisions: [],
  };
}

/**
 * Aturan pemicu telepon SC-01:
 * - Paling banyak SEKALI per sesi (`callOfferedCount === 0`).
 * - Hanya saat intent `PROBING` di tahap manipulasi (`N2A`) atau tekanan (`N2B`).
 * - Tidak pernah ditawarkan setelah `SAFE` tegas atau setelah `COMPROMISED`.
 */
export function shouldOfferIncomingCall(params: {
  fromNode: SimNodeCode;
  intent: SimIntentCategory;
  callOfferedCount: number;
  hadFirmSafe: boolean;
  hadCompromised: boolean;
  ended: boolean;
}): boolean {
  const {
    fromNode,
    intent,
    callOfferedCount,
    hadFirmSafe,
    hadCompromised,
    ended,
  } = params;

  if (ended || callOfferedCount >= 1) return false;
  if (hadFirmSafe || intent === "SAFE") return false;
  if (hadCompromised || intent === "COMPROMISED") return false;
  if (intent !== "PROBING") return false;

  return fromNode === "N2A" || fromNode === "N2B";
}

export function advanceSimTurnWithCallPolicy(
  state: SimCallTriggerState,
  rawIntent: SimIntentCategory,
  studentText = "",
): { state: SimCallTriggerState; transitionResult: SimTransitionResult } {
  const prevDecisions = [...state.decisions];
  if (state.callOfferActive) {
    prevDecisions.push({
      action: "IGNORED_CALL",
      node: state.node,
      turn: state.turn,
      summary: "Mengabaikan tawaran panggilan suara dan melanjutkan lewat chat.",
    });
  }

  const tr = transition(
    {
      code: state.node,
      turn: state.turn,
      off: state.off,
      penalty: state.penalty,
      hist: state.hist,
    },
    rawIntent,
  );

  const nextHadFirmSafe = state.hadFirmSafe || tr.intent === "SAFE";
  const nextHadCompromised =
    state.hadCompromised ||
    tr.intent === "COMPROMISED" ||
    tr.nextNode === "N3C";

  const nextChatLog: SimMessage[] = [...state.chatLog];
  if (studentText.trim()) {
    nextChatLog.push({ w: "u", x: studentText.trim() });
  }

  const baseReplies: SimMessage[] = tr.stayed
    ? [...(tr.reply ?? [])]
    : NODES[tr.nextNode].msgs.filter(
        (m) => m.x !== SCAMMER_CALL_INTRO_MESSAGE,
      );
  nextChatLog.push(...baseReplies);

  const offerNow = shouldOfferIncomingCall({
    fromNode: tr.fromNode,
    intent: tr.intent,
    callOfferedCount: state.callOfferedCount,
    hadFirmSafe: nextHadFirmSafe,
    hadCompromised: nextHadCompromised,
    ended: tr.ended,
  });

  if (offerNow) {
    nextChatLog.push({ w: "s", x: stripEmojis(SCAMMER_CALL_INTRO_MESSAGE) });
  }

  return {
    transitionResult: tr,
    state: {
      ...state,
      node: tr.nextNode,
      turn: tr.turn,
      off: tr.off,
      penalty: tr.penalty,
      ended: tr.ended,
      hist: tr.hist,
      chatLog: nextChatLog,
      callOfferedCount: offerNow
        ? state.callOfferedCount + 1
        : state.callOfferedCount,
      callOfferActive: offerNow,
      showIncomingCallButton: offerNow,
      hadFirmSafe: nextHadFirmSafe,
      hadCompromised: nextHadCompromised,
      decisions: prevDecisions,
    },
  };
}

/** Menolak panggilan dicatat sebagai respons aman dan menutup tawaran telepon. */
export function rejectSimCallOffer(
  state: SimCallTriggerState,
): SimCallTriggerState {
  if (!state.callOfferActive || state.ended) return state;

  return {
    ...state,
    callOfferActive: false,
    showIncomingCallButton: false,
    hadFirmSafe: true,
    safeCallRejections: state.safeCallRejections + 1,
    hist: [...state.hist, { code: state.node, i: "SAFE", act: true }],
    chatLog: [
      ...state.chatLog,
      { w: "sys", x: "Kamu menolak panggilan suara masuk (dicatat sebagai respons aman)." },
    ],
    decisions: [
      ...state.decisions,
      {
        action: "REJECTED_CALL_SAFE",
        node: state.node,
        turn: state.turn,
        summary: "Menolak panggilan telepon dari pengirim mencurigakan (Respons Aman).",
      },
    ],
  };
}

/** Mengabaikan panggilan tanpa mengangkat atau menekan tombol. */
export function ignoreSimCallOffer(
  state: SimCallTriggerState,
): SimCallTriggerState {
  if (!state.callOfferActive) return state;
  return {
    ...state,
    callOfferActive: false,
    showIncomingCallButton: false,
    decisions: [
      ...state.decisions,
      {
        action: "IGNORED_CALL",
        node: state.node,
        turn: state.turn,
        summary: "Mengabaikan tawaran panggilan suara masuk.",
      },
    ],
  };
}

/** Timeout 20 detik tanpa jawaban dihitung sebagai `PROBING` sesuai aturan yang ada. */
export function timeoutSimCallOffer(
  state: SimCallTriggerState,
): { state: SimCallTriggerState; transitionResult: SimTransitionResult } {
  const tr = transition(
    {
      code: state.node,
      turn: state.turn,
      off: state.off,
      penalty: state.penalty,
      hist: state.hist,
    },
    "SAFE",
    { timeout: true },
  );

  return {
    transitionResult: tr,
    state: {
      ...state,
      node: tr.nextNode,
      turn: tr.turn,
      off: tr.off,
      penalty: tr.penalty,
      ended: tr.ended,
      hist: tr.hist,
      callOfferActive: false,
      showIncomingCallButton: false,
      decisions: [
        ...state.decisions,
        {
          action: "TIMEOUT_CALL_PROBING",
          node: state.node,
          turn: tr.turn,
          summary: "Batas waktu 20 detik panggilan habis tanpa jawaban (dicatat PROBING).",
        },
      ],
    },
  };
}
