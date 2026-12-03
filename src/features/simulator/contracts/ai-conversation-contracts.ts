import type {
  ConversationTopic,
  DominantStudentAttitude,
} from "./conversation-context-contracts";
import type { DialogueStrategyType } from "./dialogue-contracts";
import type { AICallAction } from "../engine/call-action-policy";
import type { IntentCategory, NarrativeStage } from "./engine-contracts";

/**
 * Menunjukkan sumber aktual balasan penipu agar aplikasi tidak pernah mengklaim
 * balasan fallback berbasis aturan sebagai respons dari model AI sungguhan.
 */
export type ConversationProviderSource = "AI_MODEL" | "RULE_BASED_FALLBACK";

export type AIFallbackReason =
  | "NONE"
  | "MISSING_CREDENTIALS"
  | "API_ERROR"
  | "TIMEOUT"
  | "INVALID_AI_PAYLOAD"
  | "NETWORK_ERROR";

/**
 * Event skenario yang BOLEH diusulkan oleh AI (terbatas pada aksi naratif/penipu).
 * AI DILARANG menghasilkan event instalasi APK atau pemberian izin perangkat siswa.
 */
export type ProposedAIScenarioEvent =
  | "SCAMMER_ATTACHMENT_PRESENTED"
  | "SCAMMER_INSTALLATION_URGED"
  | "VOICE_CALL_ESCALATION_REQUESTED"
  | "CONVERSATION_RESOLVED";

/**
 * Sikap siswa terkait panggilan telepon (opsional pada keluaran AI, bukan intent baru dan tidak memengaruhi skor).
 */
export type StudentCallStance = "ACCEPT" | "REQUEST" | "DECLINE" | "NONE";

/**
 * Skema respons terstruktur dari penyedia AI (Section 6).
 * Seluruh usulan wajib divalidasi oleh Scenario Controller sebelum mengubah state sesi.
 */
export interface StructuredAIConversationOutput {
  message: string;
  followUpMessage?: string;
  detectedIntent: IntentCategory;
  studentAttitude: DominantStudentAttitude;
  dialogueStrategy: DialogueStrategyType;
  currentTopic: ConversationTopic | string;
  proposedStage: NarrativeStage;
  introducedFacts: string[];
  proposedEvents: ProposedAIScenarioEvent[];
  call_action?: AICallAction;
  student_call_stance?: StudentCallStance;
  simIntentCategory?: "SAFE" | "PROBING" | "COMPROMISED" | "OUT_OF_BOUNDS";
  panicDelta?: number;
}

export interface ConversationProviderMetadata {
  source: ConversationProviderSource;
  isLiveAI: boolean;
  providerId: string;
  modelName: string | null;
  fallbackReason: AIFallbackReason;
  latencyMs: number;
  guardrailNotes?: string[];
  /** Teks balasan mentah langsung dari model AI sebelum disentuh validator/filter mana pun. */
  rawAiMessageText?: string | null;
  /** Menandai bahwa percobaan pertama gagal validasi JSON dan penyedia melakukan retry 1x. */
  retriedInvalidPayload?: boolean;
  /** Menandai bahwa percobaan pertama menulis janji telepon tanpa START_CALL dan penyedia melakukan retry 1x. */
  retriedCallPromise?: boolean;
}

/**
 * Rekaman diagnostik per giliran khusus mode pengembangan (tidak dikirim/ditampilkan di produksi).
 */
export interface TurnDebugTrace {
  turnNumber: number;
  channel: "chat" | "voice_call";
  studentText: string;
  replySource: "ai" | "fallback";
  modelName: string | null;
  rawAiText: string | null;
  preValidationText: string;
  finalDisplayedText: string;
  wasTextModified: boolean;
  appliedModifiers: string[];
  classifiedIntent: IntentCategory;
  callAction: AICallAction;
  nodeBefore: string;
  nodeAfter: string;
  latencyMs: number;
  fallbackReason: AIFallbackReason;
  retriedInvalidPayload?: boolean;
}

export interface ServerAIConfigurationSummary {
  configured: boolean;
  provider: string;
  baseUrlConfigured: boolean;
  modelName: string | null;
}
