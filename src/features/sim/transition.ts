import {
  MAXT,
  NODES,
  type SimIntentCategory,
  type SimMessage,
  type SimNodeCode,
  type SimProtoIntentKey,
} from "./nodes";

export interface SimHistoryEntry {
  code: SimNodeCode;
  i: SimIntentCategory;
  act?: boolean;
}

export interface SimTransitionState {
  code: SimNodeCode;
  turn: number;
  off: number;
  penalty?: boolean;
  hist?: SimHistoryEntry[];
}

export interface SimTransitionOptions {
  /** Jika true, waktu menjawab telepon (20 detik) habis -> dipaksa menjadi PROBING. */
  timeout?: boolean;
  /** Jika diisi ('block' | 'report'), tombol Blokir/Laporkan menyelesaikan skenario ke N4S tanpa AI. */
  action?: "block" | "report";
}

export interface SimTransitionResult {
  intent: SimIntentCategory;
  protoIntent: SimProtoIntentKey;
  fromNode: SimNodeCode;
  nextNode: SimNodeCode;
  stayed: boolean;
  turn: number;
  off: number;
  penalty: boolean;
  limit: boolean;
  ended: boolean;
  reply: SimMessage[] | null;
  hist: SimHistoryEntry[];
}

export function normalizeIntent(
  intent: SimIntentCategory | SimProtoIntentKey,
): SimIntentCategory {
  return intent === "OOB" ? "OUT_OF_BOUNDS" : intent;
}

export function toProtoIntent(intent: SimIntentCategory): SimProtoIntentKey {
  return intent === "OUT_OF_BOUNDS" ? "OOB" : intent;
}

/**
 * Fungsi murni transisi state machine sesuai `prototipe-simulator-akhir.html` (baris 785–813) & `BRIEF.md`:
 * - Tombol Blokir / Laporkan (`options.action`): langsung menuju `N4S` dengan intent `SAFE`.
 * - Timeout telepon 20 detik (`options.timeout`): dipaksa menjadi `PROBING`.
 * - `N1`: `SAFE -> N2B`, `PROBING -> N2A`, `COMPROMISED -> N3C`.
 * - `N2A`: `SAFE -> N2B`, `PROBING -> N2B`, `COMPROMISED -> N3C` (keputusan celah PRD di BRIEF).
 * - `N2B`: `SAFE -> N4S`, `PROBING -> N2B` (tetap di N2B), `COMPROMISED -> N3C`.
 * - `OUT_OF_BOUNDS`: `off + 1`; bila `off >= 2` berturut-turut -> berakhir ke `N4W` + `penalty = true`.
 * - Batas putaran (`turn >= MAXT` = 6): bila belum mencapai node akhir -> berakhir ke `N4W` + `limit = true`.
 */
export function transition(
  state: SimTransitionState,
  rawIntent: SimIntentCategory | SimProtoIntentKey,
  options?: SimTransitionOptions,
): SimTransitionResult {
  const cur = NODES[state.code];
  const prevHist = state.hist ?? [];

  if (cur.end) {
    const normalized = normalizeIntent(rawIntent);
    return {
      intent: normalized,
      protoIntent: toProtoIntent(normalized),
      fromNode: state.code,
      nextNode: state.code,
      stayed: true,
      turn: state.turn,
      off: state.off,
      penalty: Boolean(state.penalty),
      limit: false,
      ended: true,
      reply: null,
      hist: [...prevHist],
    };
  }

  // Tombol Blokir / Laporkan menyelesaikan skenario ke N4S tanpa memanggil AI
  if (options?.action === "block" || options?.action === "report") {
    const nextTurn = state.turn + 1;
    return {
      intent: "SAFE",
      protoIntent: "SAFE",
      fromNode: state.code,
      nextNode: "N4S",
      stayed: false,
      turn: nextTurn,
      off: state.off,
      penalty: Boolean(state.penalty),
      limit: false,
      ended: true,
      reply: null,
      hist: [...prevHist, { code: state.code, i: "SAFE", act: true }],
    };
  }

  const intent: SimIntentCategory = options?.timeout
    ? "PROBING"
    : normalizeIntent(rawIntent);
  const protoIntent = toProtoIntent(intent);
  const nextTurn = state.turn + 1;

  let next: SimNodeCode | null = null;
  let reply: SimMessage[] | null = null;
  let limit = false;
  let off = state.off;
  let penalty = Boolean(state.penalty);

  if (intent === "OUT_OF_BOUNDS") {
    off = state.off + 1;
    if (off >= 2) {
      next = "N4W";
      penalty = true;
    } else {
      reply = cur.oob ?? null;
    }
  } else {
    off = 0;
    const t = cur.trans?.[intent];
    if (!t || t === state.code) {
      reply = cur.stay?.[intent] ?? null;
    } else {
      next = t;
    }
  }

  if (!next && nextTurn >= MAXT) {
    next = "N4W";
    reply = null;
    limit = true;
  }

  const nextNode: SimNodeCode = next ?? state.code;
  const stayed = next === null;
  const ended = Boolean(NODES[nextNode].end);

  return {
    intent,
    protoIntent,
    fromNode: state.code,
    nextNode,
    stayed,
    turn: nextTurn,
    off,
    penalty,
    limit,
    ended,
    reply,
    hist: [...prevHist, { code: state.code, i: intent }],
  };
}
