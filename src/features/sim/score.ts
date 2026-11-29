import type { SimClueKey, SimIntentCategory, SimNodeCode } from "./nodes";
import type { SimProtoIntentKey } from "./nodes";

export type SimMode = "edu" | "exam";

export interface SimScoreHistoryItem {
  code?: SimNodeCode;
  i: SimIntentCategory | SimProtoIntentKey;
  act?: boolean | number;
}

export interface SimScoreInput {
  hist: ReadonlyArray<SimScoreHistoryItem>;
  end: SimNodeCode;
  /** Petunjuk forensik yang sudah diperiksa: objek `{ profile: 1, ... }` atau array `['profile', ...]`. */
  insp?:
    | Partial<Record<SimClueKey | string, boolean | number>>
    | ReadonlyArray<SimClueKey | string>;
  turn: number;
  panic: number;
  penalty?: boolean | number;
  mode?: SimMode;
}

export interface SimScoreResult {
  comp: boolean;
  resp: number;
  fore: number;
  eff: number;
  pen: number;
  total: number;
}

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

function countInspectedClues(
  insp: SimScoreInput["insp"],
): number {
  if (!insp) return 0;
  if (Array.isArray(insp)) {
    return new Set(insp).size;
  }
  return Object.keys(insp).filter((k) =>
    Boolean((insp as Record<string, boolean | number | undefined>)[k]),
  ).length;
}

/**
 * Porting fungsi `score()` dari `docs/reference/prototipe-simulator-akhir.html` (baris 836–843)
 * dan PRD Bagian 7 (respons 50%, forensik 30%, efisiensi 20%, penalti Mode Asesmen -10):
 * - Satu kali `COMPROMISED` membuat nilai respons (`resp`) = 0.
 * - Tanpa `COMPROMISED`: `resp = Math.max(15, 50 - prob * 8 - (end === 'N4W' ? 10 : 0))`.
 * - Forensik: `fore = Math.round(30 * jumlah_clue / 3)`.
 * - Efisiensi: `eff = clamp(20 - Math.max(0, turn - 2) * 3 - Math.round(panic / 10), 0, 20)`.
 * - Penalti: `pen = (penalty && mode === 'exam') ? 10 : 0`.
 * - Total: `Math.max(0, resp + fore + eff - pen)`.
 */
export function score(sim: SimScoreInput): SimScoreResult {
  const comp = sim.hist.some((h) => h.i === "COMPROMISED");
  const prob = sim.hist.filter((h) => h.i === "PROBING").length;
  const resp = comp
    ? 0
    : Math.max(15, 50 - prob * 8 - (sim.end === "N4W" ? 10 : 0));
  const fore = Math.round((30 * countInspectedClues(sim.insp)) / 3);
  const eff = clamp(
    20 - Math.max(0, sim.turn - 2) * 3 - Math.round(sim.panic / 10),
    0,
    20,
  );
  const pen = Boolean(sim.penalty) && sim.mode === "exam" ? 10 : 0;

  return {
    comp,
    resp,
    fore,
    eff,
    pen,
    total: Math.max(0, resp + fore + eff - pen),
  };
}
