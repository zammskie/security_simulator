import type {
  ConversationTopic,
  StudentBehaviorPathway,
  StudentObjectionType,
  StudentSubQuestionTopic,
} from "./conversation-context-contracts";

/**
 * 12 strategi dialog internal penipu (Section 3 — Scammer Dialogue Strategy Engine).
 * Strategi ini merupakan mekanisme internal dan tidak pernah ditampilkan sebagai daftar pilihan jawaban ke siswa.
 */
export type DialogueStrategyType =
  | "INITIAL_CONTACT"
  | "CONTEXT_ESTABLISHMENT"
  | "TRUST_BUILDING"
  | "INFORMATION_PRESENTATION"
  | "PERSUASION"
  | "REASSURANCE"
  | "OBJECTION_HANDLING"
  | "DEFLECTION"
  | "URGENCY_AND_PRESSURE"
  | "SUSPICION_HANDLING"
  | "ESCALATION"
  | "CONVERSATION_RESOLUTION";

/**
 * Tujuan komunikasi taktis penipu pada giliran saat ini.
 */
export type ScammerObjectiveType =
  | "CONFIRM_RECIPIENT_CONTACT"
  | "ESTABLISH_DAMAGED_LABEL_STORY"
  | "BUILD_COURIER_CREDIBILITY"
  | "PRESENT_SCENARIO_DETAILS"
  | "INTRODUCE_APK_ATTACHMENT"
  | "PERSUADE_APK_OPENING"
  | "REASSURE_STUDENT_CONCERNS"
  | "ADDRESS_STUDENT_OBJECTION"
  | "DEFLECT_VERIFICATION_OR_CHALLENGE"
  | "APPLY_DELIVERY_URGENCY"
  | "ESCALATE_TO_VOICE_CALL"
  | "RESOLVE_CONVERSATION";

/**
 * Keputusan pergerakan tahap naratif oleh Dialogue Strategy Engine.
 */
export type StageProgressionDecision =
  | "ADVANCE_STAGE"
  | "STAY_IN_CURRENT_STAGE"
  | "BRANCH_TO_SUSPICION"
  | "BRANCH_TO_PRESSURE"
  | "BRANCH_TO_CALL_ESCALATION"
  | "RESOLVE_CONVERSATION";

/**
 * Rencana taktis yang dihasilkan oleh Dialogue Strategy Engine pada setiap giliran.
 */
export interface DialogueStrategyPlan {
  strategy: DialogueStrategyType;
  scammerObjective: ScammerObjectiveType;
  activePathway: StudentBehaviorPathway;
  progressionDecision: StageProgressionDecision;
  targetTopic: ConversationTopic;
  subTopicsToAnswer: StudentSubQuestionTopic[];
  objectionsToAddress: StudentObjectionType[];
  shouldIntroduceAttachment: boolean;
  shouldSplitIntoTwoMessages: boolean;
  rationale: string;
}

/**
 * Profil waktu ketik variabel untuk menciptakan pengalaman chat yang realistis (Section 7).
 * Kisaran waktu ketik utama: ~700–2200 ms bergantung pada panjang balasan dan kompleksitas interaksi.
 */
export interface ChatTimingProfile {
  primaryDelayMs: number;
  followUpDelayMs?: number;
  complexityLevel: "LOW" | "MEDIUM" | "HIGH";
  characterLength: number;
}
