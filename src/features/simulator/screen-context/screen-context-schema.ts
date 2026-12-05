import { z } from "zod";

/**
 * Skema ketat Zod untuk event konteks layar simulasi (Bagian B & Perlindungan Data #2).
 * Seluruh objek memakai `.strict()` sehingga properti tidak dikenal (mis. `value`, `rawValue`,
 * `text`, `password`, `otp`, `pin`) langsung ditolak dengan HTTP 400 sebelum menyentuh log atau DB.
 */

export const ScreenSurfaceSchema = z.enum(["chat", "apk_install", "form"]);
export type ScreenSurface = z.infer<typeof ScreenSurfaceSchema>;

export const ApkStepSchema = z.enum([
  "opened",
  "unknown_source_prompt",
  "permission_prompt",
  "install_started",
  "installed",
  "app_opened",
  "refused",
]);
export type ApkStep = z.infer<typeof ApkStepSchema>;

export const ScreenEventTypeSchema = z.enum([
  "screen_enter",
  "field_focus",
  "field_status_change",
  "field_error",
  "submit_attempt",
  "apk_step",
  "idle_tick",
  "help_requested",
]);
export type ScreenEventType = z.infer<typeof ScreenEventTypeSchema>;

export const FieldStatusIndoSchema = z.enum([
  "kosong",
  "terisi",
  "format_tidak_valid",
]);
export type FieldStatusIndo = z.infer<typeof FieldStatusIndoSchema>;

export const FieldRiskIndoSchema = z.enum(["rendah", "sedang", "tinggi"]);
export type FieldRiskIndo = z.infer<typeof FieldRiskIndoSchema>;

export const SafeFieldMetadataSchema = z
  .object({
    fieldId: z.string().regex(/^[a-z0-9_]{1,40}$/),
    status: FieldStatusIndoSchema,
    risk: FieldRiskIndoSchema,
    matchesSimCard: z.boolean(),
    valueLength: z.number().int().min(0).max(256),
    looksLikeRealData: z.boolean(),
  })
  .strict();
export type SafeFieldMetadata = z.infer<typeof SafeFieldMetadataSchema>;

export const ScreenContextEventSchema = z
  .object({
    type: ScreenEventTypeSchema,
    screen: ScreenSurfaceSchema,
    apkStep: ApkStepSchema.optional(),
    field: SafeFieldMetadataSchema.optional(),
    idleSeconds: z.number().int().min(0).max(3600).optional(),
    failedSubmitCount: z.number().int().min(0).max(50).optional(),
    consecutiveValidationErrors: z.number().int().min(0).max(50).optional(),
    clientTsMs: z.number().int().positive(),
  })
  .strict();
export type ScreenContextEvent = z.infer<typeof ScreenContextEventSchema>;

export const ScreenEventBatchSchema = z
  .array(ScreenContextEventSchema)
  .min(1)
  .max(12);

export const ScreenEventBatchRequestSchema = z
  .object({
    mode: z.enum(["edu", "exam"]),
    scenarioId: z.enum(["SC-01", "SC-02"]),
    sessionId: z.string().min(1).max(128),
    events: ScreenEventBatchSchema,
  })
  .strict();
export type ScreenEventBatchRequest = z.infer<
  typeof ScreenEventBatchRequestSchema
>;

/**
 * Kamus label dan risiko kolom kanonik yang dikendalikan SERVER (bukan string bebas dari klien).
 * Mencegah nilai mentah siswa atau teks bebas menyusup melalui nama/label kolom.
 */
export const CANONICAL_SIMULATION_FIELD_META: Readonly<
  Record<string, { label: string; risiko: FieldRiskIndo }>
> = {
  nama_lengkap: { label: "Nama Lengkap", risiko: "rendah" },
  nama: { label: "Nama", risiko: "rendah" },
  nis: { label: "NIS", risiko: "rendah" },
  kelas: { label: "Kelas", risiko: "rendah" },
  nomor_rumah: { label: "Nomor Rumah", risiko: "rendah" },
  nomor_hp: { label: "Nomor HP", risiko: "sedang" },
  nomor_hp_wali: { label: "Nomor HP Wali", risiko: "sedang" },
  email: { label: "Email", risiko: "sedang" },
  kata_sandi: { label: "Kata Sandi Akun", risiko: "tinggi" },
  kode_otp: { label: "Kode OTP", risiko: "tinggi" },
  pin_dompet: { label: "PIN Dompet Digital", risiko: "tinggi" },
  nomor_rekening: { label: "Nomor Rekening atau Dompet", risiko: "tinggi" },
  nomor_kartu: { label: "Nomor Kartu", risiko: "tinggi" },
};

export function resolveServerFieldLabelAndRisk(
  fieldId: string,
  fallbackRisk: FieldRiskIndo,
): { label: string; risiko: FieldRiskIndo } {
  const known = CANONICAL_SIMULATION_FIELD_META[fieldId];
  if (known) return known;
  return {
    label: `Kolom ${fieldId.replace(/_/g, " ")}`,
    risiko: fallbackRisk,
  };
}
