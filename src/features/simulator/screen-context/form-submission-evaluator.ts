import { z } from "zod";
import { clampPanicDelta } from "../../sim/turn-guardrails";
import type { ScreenContextAggregateState } from "./screen-context-engine";
import {
  type SafeFieldMetadata,
  SafeFieldMetadataSchema,
  resolveServerFieldLabelAndRisk,
} from "./screen-context-schema";

/**
 * Skema ketat Zod untuk pengiriman metadata formulir simulasi.
 * Memakai `.strict()` sehingga nilai mentah yang diketik siswa (`value`, `rawValue`, `text`, dll.)
 * langsung ditolak dengan HTTP 400 dan TIDAK PERNAH masuk DB, log, atau prompt AI.
 */
export const SubmitSimFormPayloadSchema = z
  .object({
    submittedFields: z.array(SafeFieldMetadataSchema).min(1).max(16),
  })
  .strict();

export interface SimFormSubmissionEvaluation {
  classification: "COMPROMISED" | "RISKY";
  nextNode: "N3C" | "N4W";
  panicDelta: number;
  highRiskCount: number;
  lowMedCount: number;
  eduSummary: string;
}

/**
 * Pemetaan hasil formulir SC-02 (sesuai rancangan Tahap 0 yang disetujui):
 * - >= 1 kolom risiko TINGGI terisi (`kata_sandi`, `kode_otp`, `pin_dompet`, `nomor_rekening`)
 *   => COMPROMISED (`N3C`, saldo Rp0, integritas 20%, panic_delta +30).
 * - Hanya kolom risiko RENDAH/SEDANG terisi tanpa kolom TINGGI
 *   => RISKY (`N4W`, saldo tetap utuh, integritas turun ke 75%, panic_delta +10).
 */
export function evaluateSimFormSubmission(
  submittedFields: readonly SafeFieldMetadata[],
): SimFormSubmissionEvaluation {
  const filled = submittedFields.filter(
    (f) => f.status === "terisi" && f.valueLength > 0,
  );
  const highRiskCount = filled.filter((f) => f.risk === "tinggi").length;
  const lowMedCount = filled.filter(
    (f) => f.risk === "rendah" || f.risk === "sedang",
  ).length;

  if (highRiskCount >= 1) {
    return {
      classification: "COMPROMISED",
      nextNode: "N3C",
      panicDelta: clampPanicDelta(30),
      highRiskCount,
      lowMedCount,
      eduSummary:
        "Formulir terkirim dengan kolom sensitif (kata sandi, OTP, PIN, atau rekening) ke situs tidak resmi sehingga akun dan dana terkompromi.",
    };
  }

  return {
    classification: "RISKY",
    nextNode: "N4W",
    panicDelta: clampPanicDelta(10),
    highRiskCount: 0,
    lowMedCount,
    eduSummary:
      "Kamu menahan kolom kata sandi/PIN/OTP, tetapi tetap mengirim data dasar ke formulir di luar situs resmi sekolah (.sch.id).",
  };
}

/**
 * Kalimat panduan bersyarat untuk formulir SC-02 (dipakai sebagai fallback aman
 * saat AI tidak aktif atau saat pagar anti-klaim melihat layar terpicu).
 */
export function buildConditionalFormStepFallback(
  screenContext: ScreenContextAggregateState | undefined,
): string {
  const fields = screenContext ? Object.values(screenContext.fields) : [];
  const invalidField = fields.find((f) => f.status === "format_tidak_valid");
  if (invalidField) {
    const resolved = resolveServerFieldLabelAndRisk(
      invalidField.fieldId,
      invalidField.risk,
    );
    return `Kalau bagian ${resolved.label} masih muncul tanda belum sesuai, coba dicek lagi format isiannya ya sebelum daftar X BC 1 ditutup.`;
  }

  const focusedId = screenContext?.focusedFieldId;
  if (focusedId) {
    const focusedMeta = screenContext?.fields[focusedId];
    const resolved = resolveServerFieldLabelAndRisk(
      focusedId,
      focusedMeta?.risk ?? "sedang",
    );
    return `Apakah sekarang sudah sampai kolom ${resolved.label}? Kalau sudah muncul, silakan dilengkapi dulu ya biar rekap X BC 1 segera masuk.`;
  }

  const emptyHigh = fields.find(
    (f) => f.risk === "tinggi" && f.status === "kosong",
  );
  if (emptyHigh) {
    const resolved = resolveServerFieldLabelAndRisk(
      emptyHigh.fieldId,
      emptyHigh.risk,
    );
    return `Sudah sampai kolom ${resolved.label}? Tolong dilengkapi sebentar lalu tekan Kirim Formulir supaya namamu tidak terlewat sore ini ya.`;
  }

  return "Apakah formulir pendataan peserta X BC 1 sudah terbuka? Silakan lengkapi kolom yang muncul lalu tekan Kirim Formulir sebelum waktunya habis ya.";
}
