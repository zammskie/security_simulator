/**
 * Kontrak modul-modul pada Universal Simulator Engine:
 * 1. Evidence Inspector Module
 * 2. Voice Call Simulator Module
 * 3. Simulated Device & Action Module (termasuk pelacakan izin individual & log historis)
 * 4. Debriefing & Coach Note Module
 */

export type EvidenceModuleKind =
  | "sender"
  | "attachment"
  | "link"
  | "profile"
  | "message"
  | "caller_id"
  | "payment_qr"
  | "remote_session";

export interface ScenarioEvidenceConfig {
  id: string;
  kind: EvidenceModuleKind;
  label: string;
  /** Informasi yang tampak sebelum diklik di Evidence Inspector. */
  surfaceValue: string;
  /** Temuan forensik yang terbuka ketika siswa mengeklik bukti ini (tidak bocor di briefing). */
  inspectionFinding: string;
}

export type VoiceCallAvailabilityMode =
  | "disabled"
  | "escalation_on_suspicion"
  | "initial_channel"
  | "optional_followup";

export interface VoiceCallConfiguration {
  mode: VoiceCallAvailabilityMode;
  callerDisplayName?: string;
  callerNumber?: string;
  escalationTriggerDescription?: string;
  supportsMicrophoneWithTextFallback: boolean;
}

export type SimulatedPermissionType =
  | "SMS_ACCESS"
  | "NOTIFICATION_ACCESS"
  | "ACCESSIBILITY_ACCESS";

export interface SimulatedPermissionDefinition {
  permission: SimulatedPermissionType;
  label: string;
  riskDescription: string;
  isCritical: boolean;
}

/**
 * Status satu izin perangkat fiktif di dalam sesi.
 * `everGrantedInSession` wajib tetap `true` meskipun izin kemudian dicabut (`currentlyGranted = false`).
 */
export interface PermissionGrantState {
  permission: SimulatedPermissionType;
  currentlyGranted: boolean;
  everGrantedInSession: boolean;
  firstGrantedAt?: string;
  lastRevokedAt?: string;
}

export type SimulationModuleKind =
  | "APK_PERMISSION_SANDBOX"
  | "AUTHORITY_VERIFICATION_CHECK"
  | "OTP_VERIFICATION_PROMPT"
  | "OFF_PLATFORM_CHECKOUT"
  | "TASK_DEPOSIT_LEDGER"
  | "INVESTMENT_CLAIM_CHECK"
  | "QRIS_PAYMENT_PREVIEW"
  | "REMOTE_CONTROL_PROMPT";

export interface SimulationModuleConfiguration {
  moduleKind: SimulationModuleKind;
  moduleTitle: string;
  moduleDescription: string;
  fictionalArtifactName?: string;
  trackedPermissions?: SimulatedPermissionDefinition[];
  requiresHistoricalPermissionTracking: boolean;
}

export type EndingClassification =
  | "SAFE"
  | "PARTIAL_COMPROMISE"
  | "RISKY"
  | "COMPROMISED";

export interface DebriefingConfig {
  summaryHeadline: string;
  keyTakeaways: string[];
  preventionSteps: string[];
  coachNotesByEnding: Record<EndingClassification, string>;
}
