import type { EndingClassification, PermissionGrantState, ScenarioId } from "../engine/types";
import type { AICallAction } from "../engine/call-action-policy";
import type { SimulatedPermissionType } from "../modules/types";
import type {
  ConversationProviderMetadata,
  StructuredAIConversationOutput,
} from "./ai-conversation-contracts";
import type {
  ConversationContextMemory,
  ConversationTurnUnderstanding,
} from "./conversation-context-contracts";
import type {
  ChatTimingProfile,
  DialogueStrategyPlan,
  DialogueStrategyType,
} from "./dialogue-contracts";
import type { SimulatorEventRecord, SimulatorEventType } from "./event-contracts";

/**
 * Tujuh tahap naratif terencana dalam Hybrid Conversation Architecture (SC-01 & Universal Engine).
 */
export type NarrativeStage =
  | "OPENING"
  | "PACKAGE_CONTEXT"
  | "APK_PERSUASION"
  | "SUSPICION_HANDLING"
  | "PRESSURE_ESCALATION"
  | "CALL_ESCALATION_REQUEST"
  | "CONVERSATION_RESOLUTION";

/**
 * 14 kategori intent standar yang didukung oleh Intent Classification Engine.
 */
export type IntentCategory =
  | "GREETING"
  | "ASK_IDENTITY"
  | "ASK_DETAILS"
  | "REQUEST_VERIFICATION"
  | "EXPRESS_SUSPICION"
  | "REFUSE"
  | "COMPLY"
  | "SHARE_SENSITIVE_INFORMATION"
  | "CLAIM_INSTALLED_APPLICATION"
  | "CLAIM_GRANTED_PERMISSION"
  | "ASK_FOR_TIME"
  | "REQUEST_CALL"
  | "GENERAL_QUESTION"
  | "UNKNOWN";

export type StudentClaimType =
  | "CLAIMED_INSTALLED_APK"
  | "CLAIMED_GRANTED_PERMISSION";

export type SimulationRuntimeStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "ABANDONED";

export interface IntentClassificationRule {
  intent: IntentCategory;
  priority: number;
  keywords: string[];
  phrases: string[];
  /** Jika salah satu frasa/kata negasi ini ditemukan, aturan ini dibatalkan. */
  negationGuards?: string[];
}

export interface IntentClassificationResult {
  rawInput: string;
  normalizedInput: string;
  intent: IntentCategory;
  confidence: number;
  matchedKeywords: string[];
  matchedPhrases: string[];
  isAmbiguous: boolean;
  negationDetected: boolean;
  secondaryIntent?: IntentCategory;
}

/**
 * Antarmuka untuk klasifikasi intent (mendukung implementasi berbasis aturan deterministik
 * pada Tahap 03 dan penggantian dengan AI-based classifier di masa depan).
 */
export interface IntentClassifierContract {
  classify(
    input: string,
    scenarioRules?: IntentClassificationRule[],
  ): IntentClassificationResult;
}

export interface ResponseVariant {
  id: string;
  text: string;
  /** Pesan singkat kedua secara berurutan jika wajar secara percakapan (opsional). */
  followUpText?: string;
  attachmentLabel?: string;
  /** Strategi dialog yang direpresentasikan oleh varian ini. */
  strategyTag?: DialogueStrategyType;
  /** Fakta skenario yang diperkenalkan melalui varian respons ini. */
  introducedFacts?: string[];
  /** Menandai bahwa pesan penipu ini memperkenalkan lampiran fiktif (bukan aksi siswa). */
  presentsAttachment?: {
    filename: string;
    sizeLabel: string;
  };
  /** Menandai bahwa pesan penipu ini membujuk/meminta siswa memasang berkas (bukan aksi siswa). */
  urgesInstallation?: {
    targetArtifact: string;
    persuasionReason: string;
  };
}

export interface NodeResponseConfig {
  nodeId: string;
  stage: NarrativeStage;
  title: string;
  scammerGoal: string;
  pressureTactic: string;
  isTerminal?: boolean;
  defaultEndingClassification?: EndingClassification;
  /** Variasi balasan berdasarkan intent siswa pada node ini. */
  intentResponses: Partial<Record<IntentCategory, ResponseVariant[]>>;
  /** Variasi balasan klarifikasi ketika input siswa tidak jelas / tidak relevan (UNKNOWN). */
  unknownInputResponses?: ResponseVariant[];
  /** Variasi balasan fallback pada node ini jika intent belum memiliki balasan spesifik. */
  fallbackResponses: ResponseVariant[];
}

export interface TransitionConditionSpec {
  intents?: IntentCategory[];
  requiredFlags?: string[];
  forbiddenFlags?: string[];
  requiredEventTypes?: SimulatorEventType[];
  minTurnsInCurrentNode?: number;
  minTotalStudentTurns?: number;
}

export interface TransitionStateEffects {
  setFlags?: string[];
  clearFlags?: string[];
  requestVoiceCallEscalation?: boolean;
  voiceCallReason?: string;
  triggerConsequence?: {
    consequenceId: string;
    severity: EndingClassification;
    description: string;
  };
  resolveConversationWithSummary?: {
    classification: EndingClassification;
    summary: string;
  };
}

export interface BranchTransitionSpec {
  id: string;
  sourceNodeId: string | "*";
  targetNodeId: string;
  priority: number;
  description: string;
  condition: TransitionConditionSpec;
  effects?: TransitionStateEffects;
}

export interface RuntimeScenarioConfig {
  scenarioId: ScenarioId;
  initialNodeId: string;
  openingMessage: ResponseVariant;
  maxTurnsBeforeResolution: number;
  resolutionNodeId: string;
  nodes: Record<string, NodeResponseConfig>;
  customIntentRules: IntentClassificationRule[];
  transitions: BranchTransitionSpec[];
  /** Transisi fallback per node apabila tidak ada aturan kondisi yang cocok setelah sejumlah giliran. */
  fallbackTransitions: Record<string, string>;
}

export interface ChatMessageRecord {
  id: string;
  sender: "scammer" | "student" | "system";
  text: string;
  timestamp: string;
  nodeId: string;
  stage: NarrativeStage;
  /** Saluran asal pesan: gelembung `"voice_call"` hanya diucapkan di layar telepon dan TIDAK tampil sebagai chat teks WA. */
  channel?: "chat" | "voice_call";
  detectedIntent?: IntentCategory;
  secondaryIntent?: IntentCategory;
  intentConfidence?: number;
  attachmentLabel?: string;
  linkUrl?: string;
  variantId?: string;
  dialogueStrategy?: DialogueStrategyType;
}

export interface BranchDecisionRecord {
  id: string;
  transitionId: string;
  fromNodeId: string;
  toNodeId: string;
  fromStage: NarrativeStage;
  toStage: NarrativeStage;
  triggerIntent: IntentCategory;
  priority: number;
  timestamp: string;
}

/**
 * Rekaman klaim siswa di dalam chat (mis. "Saya sudah memberikan izin SMS").
 * Klaim ini TIDAK otomatis menjadi aksi perangkat nyata (`SIMULATED_PERMISSION_GRANTED`).
 */
export interface StudentClaimRecord {
  id: string;
  claimType: StudentClaimType;
  rawStatement: string;
  messageId: string;
  nodeId: string;
  timestamp: string;
  verifiedByDeviceModule: false;
}

/**
 * Rekaman aksi simulasi eksplisit yang berasal dari interaksi modul simulasi (bukan klaim chat).
 */
export interface SimulatedActionRecord {
  id: string;
  actionType: string;
  label: string;
  timestamp: string;
  nodeId: string;
  source: "SIMULATED_DEVICE_MODULE" | "SIMULATED_INTERFACE";
}

export interface ConsequenceEventRecord {
  id: string;
  consequenceId: string;
  severity: EndingClassification;
  description: string;
  timestamp: string;
}

/**
 * State lengkap yang dikelola oleh Scenario State Machine.
 */
export interface SimulatorSessionState {
  sessionId: string;
  scenarioId: ScenarioId;
  status: SimulationRuntimeStatus;
  currentNodeId: string;
  currentStage: NarrativeStage;
  turnsInCurrentNode: number;
  studentMessages: ChatMessageRecord[];
  scammerMessages: ChatMessageRecord[];
  allMessages: ChatMessageRecord[];
  detectedIntents: IntentClassificationResult[];
  branchDecisions: BranchDecisionRecord[];
  scenarioFlags: string[];
  studentClaims: StudentClaimRecord[];
  simulatedActions: SimulatedActionRecord[];
  evidenceInspectionHistory: string[];
  permissions: PermissionGrantState[];
  consequenceEvents: ConsequenceEventRecord[];
  eventHistory: SimulatorEventRecord[];
  usedResponseVariantIds: string[];
  nodeVisitCounts: Record<string, number>;
  voiceCallEscalationRequested: boolean;
  /** Menandai adanya tawaran panggilan (`OFFER_CALL`) aktif yang menunggu jawaban siswa pada giliran berikutnya. */
  pendingCallOffer?: boolean;
  /** Jumlah tawaran panggilan (`OFFER_CALL`) yang sudah dikeluarkan dalam sesi ini (maksimal 1). */
  voiceCallOfferedCount?: number;
  /** Menandai apakah panggilan masuk (`START_CALL`) sudah pernah dipicu dalam sesi ini (idempotent, tidak boleh dobel). */
  voiceCallStarted?: boolean;
  /** Jumlah total panggilan telepon yang sudah dimulai pada sesi ini (dibatasi `MAX_CALLS_PER_SESSION`, default 3). */
  callCount?: number;
  /** Nomor urut pemicu `START_CALL` dari server agar klien membuka setiap panggilan baru secara presisi. */
  callSequence?: number;
  /** Menandai apakah panggilan telepon sedang berlangsung saat ini. */
  activeCall?: boolean;
  /** Jumlah dorongan proaktif penipu pada panggilan aktif (dibatasi NUDGE_MAX_PER_CALL, default 4). */
  activeCallNudgeCount?: number;
  /** Waktu (epoch ms) dorongan proaktif terakhir pada panggilan aktif (jarak min NUDGE_MIN_INTERVAL_SEC, default 25 dtk). */
  lastCallNudgeAtMs?: number;
  /** Metadata konteks layar ringkas tanpa data mentah siswa (Bagian B & C). */
  screenContext?: import("../screen-context/screen-context-engine").ScreenContextAggregateState;
  /** Menandai apakah sesi sedang dijeda sementara oleh siswa dan dapat dilanjutkan kembali. */
  isPaused?: boolean;
  /** Ringkasan panggilan terakhir yang telah selesai untuk konteks internal prompt AI di server. */
  lastCompletedCall?: {
    startedAt: string;
    endedAt: string;
    durationSeconds: number;
    answered: boolean;
  };
  /** Memori konteks percakapan terstruktur lintas giliran (Section 4). */
  contextMemory: ConversationContextMemory;
  /** Rencana strategi dialog terakhir yang dieksekusi oleh Dialogue Strategy Engine. */
  lastDialoguePlan?: DialogueStrategyPlan;
  /** Profil durasi pengetikan terakhir untuk balasan penipu. */
  lastTimingProfile?: ChatTimingProfile;
  /** Metadata sumber penyedia percakapan terakhir (AI_MODEL vs RULE_BASED_FALLBACK). */
  lastProviderMetadata?: ConversationProviderMetadata;
  endingStatus?: {
    classification: EndingClassification;
    summary: string;
    completedAt: string;
  };
}

export interface TurnExecutionResult {
  previousState: SimulatorSessionState;
  nextState: SimulatorSessionState;
  studentMessage: ChatMessageRecord;
  scammerMessage: ChatMessageRecord;
  /** Gelembung pesan kedua jika respons dibagi menjadi dua pesan pendek berurutan. */
  followUpScammerMessage?: ChatMessageRecord;
  classification: IntentClassificationResult;
  understanding?: ConversationTurnUnderstanding;
  dialoguePlan?: DialogueStrategyPlan;
  timingProfile?: ChatTimingProfile;
  appliedTransition?: BranchTransitionSpec;
  aiProposal?: StructuredAIConversationOutput;
  providerMetadata?: ConversationProviderMetadata;
  /** Aksi panggilan otoritatif hasil validasi server pada giliran ini (`NONE` | `OFFER_CALL` | `START_CALL`). */
  resolvedCallAction?: AICallAction;
  /** Paket audio + teks telepon hasil sintesis langsung di server saat `channel === "voice_call"`. */
  voicePacket?: import("../../sim/call-audio").PreSynthesizedVoicePacket;
  /** Jejak debug per giliran khusus mode pengembangan (dihapus pada mode produksi). */
  debugTrace?: import("./ai-conversation-contracts").TurnDebugTrace;
  emittedEvents: SimulatorEventRecord[];
}

export interface SimulatorActionInput {
  type:
    | "OPEN_ATTACHMENT"
    | "CONFIRM_SIMULATED_INSTALLATION"
    | "INSPECT_EVIDENCE"
    | "GRANT_PERMISSION"
    | "REVOKE_PERMISSION"
    | "RECORD_SIMULATED_ACTION"
    | "ABANDON_SESSION";
  filename?: string;
  evidenceId?: string;
  evidenceLabel?: string;
  permission?: SimulatedPermissionType;
  actionType?: string;
  actionLabel?: string;
}
