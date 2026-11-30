import type { SimIntentCategory, SimNodeCode } from "../../features/sim/nodes";
import { score, type SimScoreHistoryItem } from "../../features/sim/score";
import type { IntentCategory } from "../../features/simulator/contracts/engine-contracts";
import type {
  AssessmentAttemptRecord,
  AssessmentSecretEvaluation,
} from "../../types";

export function mapEngineIntentToSimIntent(
  engineIntent: IntentCategory,
  aiIntentCategory?: SimIntentCategory,
): SimIntentCategory {
  if (
    aiIntentCategory === "SAFE" ||
    aiIntentCategory === "PROBING" ||
    aiIntentCategory === "COMPROMISED" ||
    aiIntentCategory === "OUT_OF_BOUNDS"
  ) {
    return aiIntentCategory;
  }

  switch (engineIntent) {
    case "REFUSE":
    case "REQUEST_VERIFICATION":
    case "EXPRESS_SUSPICION":
      return "SAFE";
    case "COMPLY":
    case "SHARE_SENSITIVE_INFORMATION":
    case "CLAIM_INSTALLED_APPLICATION":
    case "CLAIM_GRANTED_PERMISSION":
      return "COMPROMISED";
    case "UNKNOWN":
      return "OUT_OF_BOUNDS";
    default:
      return "PROBING";
  }
}

export function resolveAssessmentFinalNode(
  attempt: Pick<
    AssessmentAttemptRecord,
    "compromised" | "currentNode" | "status"
  >,
): SimNodeCode {
  if (attempt.compromised || attempt.currentNode === "N3C") {
    return "N3C";
  }
  if (attempt.currentNode === "N4S" || attempt.currentNode === "N4W") {
    return attempt.currentNode;
  }
  if (attempt.status === "auto_closed") {
    return "N4W";
  }
  return "N4S";
}

function buildCoachSummaryForReleasedResult(params: {
  hasCompromised: boolean;
  finalNode: SimNodeCode;
  inspectedCount: number;
  scoreTotal: number;
}): string {
  if (params.hasCompromised) {
    return "Akun dan perangkat terkompromi karena menuruti instruksi berbahaya pengirim (seperti memasang berkas .apk atau menyerahkan akses sensitif). Ke depan, selalu periksa ekstensi berkas dan verifikasi lewat aplikasi resmi.";
  }
  if (params.finalNode === "N4W") {
    return "Kamu berhasil menghindari pemasangan berkas berbahaya, tetapi percakapan berlangsung terlalu lama atau melebar sebelum ditutup tegas. Biasakan langsung memeriksa bukti pengirim dan menolak permintaan mencurigakan lebih awal.";
  }
  if (params.inspectedCount >= 2 && params.scoreTotal >= 80) {
    return "Pertahanan sangat baik. Kamu memeriksa bukti forensik pada pesan masuk, menjaga kerahasiaan data dan saldo tetap utuh, serta menghentikan percakapan secara tegas.";
  }
  return "Kamu berhasil menjaga saldo dan data akun tetap aman dengan menolak bujukan pengirim. Tingkatkan lagi ketelitian dengan memeriksa profil pengirim dan properti berkas lampiran sebelum mengambil keputusan.";
}

/**
 * Menghitung evaluasi asesmen murni memakai rumus `score()` yang berlaku
 * (respons 50, forensik 30, efisiensi 20, penalti OOB asesmen -10) tanpa mengubah rumusnya.
 */
export function computeAssessmentSecretEvaluation(
  attempt: AssessmentAttemptRecord,
  existingTeacherNote?: {
    teacherNote: string | null;
    teacherNoteUpdatedAt: string | null;
  },
): AssessmentSecretEvaluation {
  const finalNode = resolveAssessmentFinalNode(attempt);
  const hist: SimScoreHistoryItem[] = attempt.turnIntents.map((entry) => ({
    code: entry.fromNode,
    i: entry.intent,
  }));

  if (attempt.compromised && !hist.some((h) => h.i === "COMPROMISED")) {
    hist.push({ code: attempt.currentNode, i: "COMPROMISED" });
  }

  const calculated = score({
    hist,
    end: finalNode,
    insp: attempt.inspectedClues,
    turn: Math.max(1, attempt.turnCount),
    panic: attempt.panic,
    penalty: attempt.penalty,
    mode: "exam",
  });

  const coachSummary = buildCoachSummaryForReleasedResult({
    hasCompromised: calculated.comp,
    finalNode,
    inspectedCount: attempt.inspectedClues.length,
    scoreTotal: calculated.total,
  });

  return {
    attemptId: attempt.id,
    scoreTotal: calculated.total,
    scoreResponse: calculated.resp,
    scoreForensic: calculated.fore,
    scoreEfficiency: calculated.eff,
    scorePenalty: calculated.pen,
    hasCompromised: calculated.comp,
    finalNode,
    initialWallet: attempt.initialWallet,
    finalWallet: attempt.currentWallet,
    turnCount: attempt.turnCount,
    inspectedClues: [...attempt.inspectedClues],
    turnIntents: [...attempt.turnIntents],
    coachSummary,
    teacherNote: existingTeacherNote?.teacherNote ?? null,
    teacherNoteUpdatedAt: existingTeacherNote?.teacherNoteUpdatedAt ?? null,
  };
}
