import type { EndingClassification, ScenarioId } from "../engine/types";
import type { SimulatedPermissionType } from "../modules/types";
import type {
  IntentCategory,
  NarrativeStage,
  StudentClaimType,
} from "./engine-contracts";

/**
 * Daftar lengkap tipe event terpusat pada Universal Simulator Engine (Tahap 03).
 * Memisahkan secara tegas event permintaan/presentasi penipu dari event aksi simulasi siswa.
 */
export type SimulatorEventType =
  // Lifecycle & Conversation Events
  | "SESSION_STARTED"
  | "STUDENT_MESSAGE_SUBMITTED"
  | "SCAMMER_MESSAGE_GENERATED"
  | "INTENT_CLASSIFIED"
  | "CONVERSATION_NODE_CHANGED"
  | "NARRATIVE_STAGE_CHANGED"
  | "STUDENT_CLAIM_RECORDED"
  | "BRANCH_SELECTED"
  | "VOICE_CALL_ESCALATION_REQUESTED"
  | "SESSION_ABANDONED"
  | "CONVERSATION_RESOLVED"
  // Scammer Presentation & Persuasion Events (Bukan Aksi Siswa)
  | "SCAMMER_ATTACHMENT_PRESENTED"
  | "SCAMMER_INSTALLATION_URGED"
  // Explicit Student Simulated Action Events (Hanya dari Interaksi Modul Simulasi)
  | "STUDENT_ATTACHMENT_OPENED"
  | "STUDENT_SIMULATED_INSTALLATION_CONFIRMED"
  | "SIMULATED_PERMISSION_GRANTED"
  | "SIMULATED_PERMISSION_REVOKED"
  // Future-Compatible Module Events (Stage 04+)
  | "EVIDENCE_INSPECTED"
  | "PERMISSION_GRANTED"
  | "PERMISSION_REVOKED"
  | "CONSEQUENCE_TRIGGERED"
  | "ENDING_SELECTED"
  | "DEBRIEFING_COMPLETED";

export interface SimulatorEventPayloads {
  SESSION_STARTED: {
    initialNodeId: string;
    initialStage: NarrativeStage;
  };
  STUDENT_MESSAGE_SUBMITTED: {
    messageId: string;
    text: string;
    normalizedText: string;
    nodeId: string;
    stage: NarrativeStage;
  };
  SCAMMER_MESSAGE_GENERATED: {
    messageId: string;
    text: string;
    nodeId: string;
    stage: NarrativeStage;
    variantId: string;
    providerId: string;
  };
  INTENT_CLASSIFIED: {
    messageId: string;
    intent: IntentCategory;
    secondaryIntent?: IntentCategory;
    confidence: number;
    matchedKeywords: string[];
    matchedPhrases: string[];
    isAmbiguous: boolean;
  };
  CONVERSATION_NODE_CHANGED: {
    fromNodeId: string;
    toNodeId: string;
    transitionId: string;
    reason: string;
  };
  NARRATIVE_STAGE_CHANGED: {
    fromStage: NarrativeStage;
    toStage: NarrativeStage;
    nodeId: string;
  };
  STUDENT_CLAIM_RECORDED: {
    claimId: string;
    claimType: StudentClaimType;
    messageId: string;
    rawStatement: string;
    /** Menegaskan bahwa klaim di chat tidak otomatis menjadi aksi perangkat nyata. */
    verifiedByDeviceModule: false;
  };
  BRANCH_SELECTED: {
    transitionId: string;
    sourceNodeId: string;
    targetNodeId: string;
    priority: number;
    triggerIntent: IntentCategory;
  };
  VOICE_CALL_ESCALATION_REQUESTED: {
    fromNodeId: string;
    stage: NarrativeStage;
    reason: string;
    callerDisplayName: string;
  };
  SESSION_ABANDONED: {
    lastNodeId: string;
    lastStage: NarrativeStage;
    turnCount: number;
  };
  CONVERSATION_RESOLVED: {
    finalNodeId: string;
    finalStage: NarrativeStage;
    resolutionSummary: string;
  };
  // Scammer Presentation & Persuasion Payloads
  SCAMMER_ATTACHMENT_PRESENTED: {
    filename: string;
    sizeLabel: string;
    nodeId: string;
    stage: NarrativeStage;
  };
  SCAMMER_INSTALLATION_URGED: {
    targetArtifact: string;
    persuasionReason: string;
    nodeId: string;
    stage: NarrativeStage;
  };
  // Explicit Student Simulated Action Payloads
  STUDENT_ATTACHMENT_OPENED: {
    filename: string;
    nodeId: string;
    source: "SIMULATED_INTERFACE";
  };
  STUDENT_SIMULATED_INSTALLATION_CONFIRMED: {
    filename: string;
    nodeId: string;
    source: "SIMULATED_DEVICE_MODULE";
  };
  SIMULATED_PERMISSION_GRANTED: {
    permission: SimulatedPermissionType;
    everGranted: true;
    source: "SIMULATED_DEVICE_MODULE";
  };
  SIMULATED_PERMISSION_REVOKED: {
    permission: SimulatedPermissionType;
    historicalGrantPreserved: true;
    source: "SIMULATED_DEVICE_MODULE";
  };
  // Future-Compatible Module Payloads
  EVIDENCE_INSPECTED: {
    evidenceId: string;
    evidenceLabel: string;
  };
  PERMISSION_GRANTED: {
    permission: SimulatedPermissionType;
    everGranted: true;
    source: "SIMULATED_DEVICE_MODULE";
  };
  PERMISSION_REVOKED: {
    permission: SimulatedPermissionType;
    historicalGrantPreserved: true;
    source: "SIMULATED_DEVICE_MODULE";
  };
  CONSEQUENCE_TRIGGERED: {
    consequenceId: string;
    severity: EndingClassification;
    description: string;
  };
  ENDING_SELECTED: {
    endingClassification: EndingClassification;
    summary: string;
  };
  DEBRIEFING_COMPLETED: {
    completedAt: string;
  };
}

export interface SimulatorEventRecord<
  T extends SimulatorEventType = SimulatorEventType,
> {
  id: string;
  timestamp: string;
  scenarioId: ScenarioId;
  sessionId: string;
  type: T;
  label: string;
  data: SimulatorEventPayloads[T];
}
