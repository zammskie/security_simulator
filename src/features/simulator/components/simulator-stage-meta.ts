import type {
  IntentCategory,
  NarrativeStage,
  SimulationRuntimeStatus,
} from "../contracts/engine-contracts";

export const NARRATIVE_STAGE_ORDER: readonly NarrativeStage[] = [
  "OPENING",
  "PACKAGE_CONTEXT",
  "APK_PERSUASION",
  "SUSPICION_HANDLING",
  "PRESSURE_ESCALATION",
  "CALL_ESCALATION_REQUEST",
  "CONVERSATION_RESOLUTION",
];

/** Label ramah siswa (halus, tanpa kode internal mesin). */
export const STUDENT_STAGE_SUMMARY: Record<NarrativeStage, string> = {
  OPENING: "Konfirmasi Awal Pengiriman",
  PACKAGE_CONTEXT: "Penjelasan Kendala Paket",
  APK_PERSUASION: "Pemeriksaan Lampiran Pesan",
  SUSPICION_HANDLING: "Tanya Jawab Keaslian",
  PRESSURE_ESCALATION: "Desakan Waktu Pengiriman",
  CALL_ESCALATION_REQUEST: "Permintaan Panggilan Suara",
  CONVERSATION_RESOLUTION: "Percakapan Berakhir",
};

/** Label diagnostik untuk mode pengembang (Dev Debug Mode). */
export const NARRATIVE_STAGE_LABEL: Record<NarrativeStage, string> = {
  OPENING: "01 · OPENING",
  PACKAGE_CONTEXT: "02 · PACKAGE_CONTEXT",
  APK_PERSUASION: "03 · APK_PERSUASION",
  SUSPICION_HANDLING: "04 · SUSPICION_HANDLING",
  PRESSURE_ESCALATION: "05 · PRESSURE_ESCALATION",
  CALL_ESCALATION_REQUEST: "06 · CALL_ESCALATION_REQUEST",
  CONVERSATION_RESOLUTION: "07 · CONVERSATION_RESOLUTION",
};

export const INTENT_CATEGORY_LABEL: Record<IntentCategory, string> = {
  GREETING: "GREETING",
  ASK_IDENTITY: "ASK_IDENTITY",
  ASK_DETAILS: "ASK_DETAILS",
  REQUEST_VERIFICATION: "REQUEST_VERIFICATION",
  EXPRESS_SUSPICION: "EXPRESS_SUSPICION",
  REFUSE: "REFUSE",
  COMPLY: "COMPLY",
  SHARE_SENSITIVE_INFORMATION: "SHARE_SENSITIVE_INFORMATION",
  CLAIM_INSTALLED_APPLICATION: "CLAIM_INSTALLED_APPLICATION",
  CLAIM_GRANTED_PERMISSION: "CLAIM_GRANTED_PERMISSION",
  ASK_FOR_TIME: "ASK_FOR_TIME",
  REQUEST_CALL: "REQUEST_CALL",
  GENERAL_QUESTION: "GENERAL_QUESTION",
  UNKNOWN: "UNKNOWN",
};

export const RUNTIME_STATUS_LABEL: Record<SimulationRuntimeStatus, string> = {
  NOT_STARTED: "Belum Dimulai",
  IN_PROGRESS: "Percakapan Aktif",
  COMPLETED: "Percakapan Selesai",
  ABANDONED: "Sesi Dijeda",
};
