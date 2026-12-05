import type { Channel, Difficulty } from "@/types";
import type {
  DebriefingConfig,
  EndingClassification,
  PermissionGrantState,
  ScenarioEvidenceConfig,
  SimulationModuleConfiguration,
  VoiceCallConfiguration,
} from "../modules/types";

export type {
  DebriefingConfig,
  EndingClassification,
  PermissionGrantState,
  ScenarioEvidenceConfig,
  SimulationModuleConfiguration,
  VoiceCallConfiguration,
};

export type ScenarioId =
  | "SC-01"
  | "SC-02"
  | "SC-03"
  | "SC-04"
  | "SC-05"
  | "SC-06"
  | "SC-07"
  | "SC-08";

export type ScenarioDevelopmentStatus =
  | "PLANNED"
  | "BLUEPRINT_READY"
  | "IMPLEMENTED"
  | "TESTED"
  | "AVAILABLE";

export type ThreatCategory =
  | "MALWARE_APK"
  | "AUTHORITY_IMPERSONATION"
  | "ACCOUNT_OTP_THEFT"
  | "MARKETPLACE_FRAUD"
  | "TASK_SCAM"
  | "INVESTMENT_SCAM"
  | "QRIS_MANIPULATION"
  | "REMOTE_ACCESS_SCAM";

export type ScenarioIconKey =
  | "package"
  | "graduation_cap"
  | "headset"
  | "shopping_bag"
  | "clipboard_list"
  | "trending_up"
  | "qr_code"
  | "monitor_smartphone";

export type StudentIntentType =
  | "ASK_CLARIFICATION"
  | "EXPRESS_SUSPICION"
  | "REFUSE_REQUEST"
  | "VERIFY_OFFICIAL_CHANNEL"
  | "COMPLY_WITH_REQUEST"
  | "SHARE_SENSITIVE_DATA"
  | "INSTALL_FICTIONAL_APK"
  | "GRANT_SENSITIVE_PERMISSION"
  | "REVOKE_SENSITIVE_PERMISSION"
  | "BLOCK_OR_REPORT";

export interface ScammerPersonaConfig {
  displayName: string;
  contactLabel: string;
  claimedIdentity: string;
  initialChannel: Channel;
}

export interface ScenarioFactsConfig {
  backgroundSituation: string;
  studentRole: string;
  importantWarnings: string[];
  simulationInstructions: string[];
}

export interface ConversationNodeDefinition {
  nodeId: string;
  order: number;
  title: string;
  scammerGoal: string;
  pressureTactic: string;
  /** Menandai apakah dialog rinci node ini sudah disetujui atau masih kerangka cetak biru. */
  isApprovedBlueprint: boolean;
}

export interface IntentMappingRule {
  intent: StudentIntentType;
  description: string;
  examplePatterns: string[];
}

export interface TransitionRuleDefinition {
  id: string;
  fromNodeId: string | "*";
  onIntent: StudentIntentType;
  toNodeId: string;
  triggersVoiceCallEscalation?: boolean;
  ruleSummary: string;
}

export interface ConsequenceRuleDefinition {
  id: string;
  triggerCondition: string;
  consequenceDescription: string;
  severity: EndingClassification;
}

export interface EndingDefinition {
  id: string;
  classification: EndingClassification;
  title: string;
  conditionSummary: string;
  coachNote: string;
}

export interface ScenarioTestCase {
  id: string;
  title: string;
  simulatedActions: string[];
  expectedEnding: EndingClassification;
}

export type PreChatBriefingIconKey = "wallet" | "shield" | "phone";

export interface PreChatBriefingItemConfig {
  icon: PreChatBriefingIconKey;
  /** Template teks; token `{initialWallet}` otomatis diisi dari `initialWalletBalance`. */
  textTemplate: string;
}

export interface PreChatBriefingConfig {
  initialWalletBalance: number;
  title: string;
  items: readonly [
    PreChatBriefingItemConfig,
    PreChatBriefingItemConfig,
    PreChatBriefingItemConfig,
  ];
  goalText: string;
  eduModeFootnote: string;
  examModeFootnote: string;
  startButtonLabel: string;
  backButtonLabel: string;
  /** Identitas netral di daftar skenario saat Mode Asesmen atau sebelum mode dipilih. */
  neutralCardTitle: string;
  neutralCardDescription: string;
  levelBadgeLabel: string;
}

/**
 * Kontrak Paket Skenario untuk Universal Simulator Engine (`ONE ENGINE, EIGHT SCENARIOS`).
 */
export interface ScenarioPackage {
  scenarioId: ScenarioId;
  slug: string;
  title: string;
  description: string;
  category: ThreatCategory;
  difficulty: Difficulty;
  status: ScenarioDevelopmentStatus;
  estimatedMinutes: number;
  iconKey: ScenarioIconKey;
  preChatBriefing?: PreChatBriefingConfig;
  /** Konfigurasi formulir data dalam-aplikasi berbasis data (opsional; dipakai SC-02 dan skenario formulir berikutnya). */
  formConfiguration?: import("../scenarios/form-config-types").ScenarioFormConfig;
  learningObjectives: string[];
  scammerPersona: ScammerPersonaConfig;
  scenarioFacts: ScenarioFactsConfig;
  conversationNodes: ConversationNodeDefinition[];
  intentMappings: IntentMappingRule[];
  transitionRules: TransitionRuleDefinition[];
  evidenceItems: ScenarioEvidenceConfig[];
  voiceCallConfiguration: VoiceCallConfiguration;
  simulationConfiguration: SimulationModuleConfiguration;
  consequenceRules: ConsequenceRuleDefinition[];
  endingDefinitions: EndingDefinition[];
  debriefingContent: DebriefingConfig;
  testCases: ScenarioTestCase[];
  relatedMaterialIds: string[];
}

/**
 * Kontrak runtime Universal Simulator Engine (diimplementasikan penuh pada Tahap 03).
 */
export interface SimulationSessionState {
  sessionId: string;
  scenarioId: ScenarioId;
  activeNodeId: string;
  voiceCallEscalated: boolean;
  inspectedEvidenceIds: string[];
  permissions: PermissionGrantState[];
  resolvedEnding?: EndingClassification;
}

export interface UniversalSimulatorEngineContract {
  loadScenario(scenarioId: ScenarioId): ScenarioPackage;
  evaluatePermissionEnding(permissions: PermissionGrantState[]): EndingClassification;
}
