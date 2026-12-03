import type {
  EndingClassification,
  ScenarioDevelopmentStatus,
  ScenarioIconKey,
  ScenarioId,
  ThreatCategory,
} from "../features/simulator/engine/types";
import type {
  EvidenceModuleKind,
  SimulatedPermissionDefinition,
  SimulationModuleKind,
  VoiceCallAvailabilityMode,
} from "../features/simulator/modules/types";

export type {
  EndingClassification,
  ScenarioDevelopmentStatus,
  ScenarioIconKey,
  ScenarioId,
  ThreatCategory,
};

export type PublishStatus = "published" | "draft";

export type Channel = "whatsapp" | "sms" | "instagram" | "telegram" | "voice";

export type Difficulty = "dasar" | "menengah" | "lanjut";

/**
 * Kategori hasil akhir simulasi (mendukung PARTIAL_COMPROMISE sesuai spesifikasi SC-01).
 */
export type Outcome = "aman" | "kompromi_parsial" | "berisiko" | "terkompromi";

export type MaterialCategory =
  | "DASAR_KEAMANAN_DIGITAL"
  | "SOCIAL_ENGINEERING"
  | "PHISHING_DAN_PENIPUAN_DIGITAL"
  | "KEAMANAN_AKUN_DAN_OTP"
  | "KEAMANAN_APLIKASI_DAN_PERANGKAT"
  | "VERIFIKASI_INFORMASI_DIGITAL";

export interface MaterialSection {
  heading: string;
  paragraphs: string[];
  points?: string[];
}

export interface MaterialCaseExample {
  title: string;
  situation: string;
  analysis: string;
}

export interface MaterialTextCard {
  id: string;
  tipe: "teks";
  label?: string;
  isi: string;
}

export interface MaterialListCard {
  id: string;
  tipe: "daftar";
  pengantar?: string;
  item: string[];
}

export interface MaterialFlipItem {
  id: string;
  depan: string;
  belakang: string;
}

export interface MaterialFlipSummaryCard {
  id: string;
  tipe: "balik";
  instruksi: string;
  keping: MaterialFlipItem[];
}

export interface MaterialQuizOption {
  id: string;
  teks: string;
}

export interface MaterialQuizCard {
  id: string;
  tipe: "kuis";
  pertanyaan: string;
  pilihan: MaterialQuizOption[];
  jawabanBenarId: string;
  penjelasan: string;
}

export interface MaterialScamPhraseSegment {
  id: string;
  teks: string;
  tandaBahaya: boolean;
  penjelasan: string;
}

export interface MaterialScamDissectCard {
  id: string;
  tipe: "bedah_pesan";
  pengirim: string;
  waktu: string;
  instruksi: string;
  segmen: MaterialScamPhraseSegment[];
}

export interface MaterialNewsFactItem {
  label: string;
  nilai: string;
}

export interface MaterialNewsReference {
  id: string;
  media: string;
  judul: string;
  url: string;
  keterangan?: string;
}

export interface MaterialNewsEvidenceCard {
  id: string;
  tipe: "berita";
  sumberResmi: string;
  periode: string;
  judulBerita: string;
  sorotanData: MaterialNewsFactItem[];
  ringkasanKasus: string;
  pelajaranInti: string;
  rujukanBerita: MaterialNewsReference[];
}

export interface MaterialVisualFlowStep {
  id: string;
  langkah: string;
  tampilanKorban: string;
  aksiPenipuDiBalikLayar: string;
  titikPutusAman: string;
}

export interface MaterialVisualFlowCard {
  id: string;
  tipe: "alur_visual";
  judulAlur: string;
  instruksi: string;
  tahap: MaterialVisualFlowStep[];
}

export type MaterialInteractiveCard =
  | MaterialTextCard
  | MaterialListCard
  | MaterialFlipSummaryCard
  | MaterialQuizCard
  | MaterialScamDissectCard
  | MaterialNewsEvidenceCard
  | MaterialVisualFlowCard;

export interface MaterialInteractiveSection {
  id: string;
  judul: string;
  kartu: MaterialInteractiveCard[];
}

export interface MaterialInteractiveDeck {
  id: string;
  judul: string;
  bagian: MaterialInteractiveSection[];
}

export interface Material {
  id: string;
  slug: string;
  order: number;
  title: string;
  summary: string;
  ringkasanDaftar: string;
  category: MaterialCategory;
  readingMinutes: number;
  status: PublishStatus;
  updatedAt: string;
  learningObjectives: string[];
  introduction: string;
  sections: MaterialSection[];
  caseExamples: MaterialCaseExample[];
  keyTakeaways: string[];
  preventionRecommendations: string[];
  relatedScenarioIds: ScenarioId[];
}

export interface MaterialSummary
  extends Pick<
    Material,
    | "id"
    | "slug"
    | "order"
    | "title"
    | "summary"
    | "ringkasanDaftar"
    | "category"
    | "readingMinutes"
    | "status"
    | "updatedAt"
    | "learningObjectives"
    | "relatedScenarioIds"
  > {
  interactiveCardTypes?: MaterialInteractiveCard["tipe"][];
}

export interface ScenarioPersona {
  displayName: string;
  contactLabel: string;
  claimedIdentity: string;
}

/** Tahap percakapan. Hanya untuk admin & engine — tidak pernah dikirim ke tampilan siswa. */
export interface ScenarioStage {
  id: string;
  order: number;
  title: string;
  scammerGoal: string;
  pressureTactic: string;
  isApprovedBlueprint?: boolean;
}

export type EvidenceKind = EvidenceModuleKind;

/** Elemen yang dapat diklik di Evidence Inspector. */
export interface EvidenceItem {
  id: string;
  kind: EvidenceKind;
  label: string;
  surfaceValue?: string;
  finding: string;
}

export type InteractionEventType =
  | "session_started"
  | "message_sent"
  | "evidence_inspected"
  | "link_opened"
  | "shared_sensitive_data"
  | "installed_app"
  | "granted_permission"
  | "revoked_permission"
  | "voice_call_escalated"
  | "transferred_money"
  | "refused_request"
  | "asked_verification"
  | "verified_official_channel"
  | "blocked_contact"
  | "reported"
  | "session_completed"
  | "session_abandoned";

export interface EndingKeyEvent {
  type: InteractionEventType;
  label: string;
}

export interface ScenarioEnding {
  id: string;
  title: string;
  outcome: Outcome;
  classification: EndingClassification;
  trigger: string;
  keyEvents: EndingKeyEvent[];
  coachNote: string;
  mockWeight: number;
}

export interface ScenarioBriefingContent {
  situation: string;
  studentRole: string;
  importantWarnings: string[];
  simulationInstructions: string[];
}

export interface Scenario {
  id: ScenarioId;
  code: ScenarioId;
  slug: string;
  title: string;
  teaser: string;
  category: ThreatCategory;
  iconKey: ScenarioIconKey;
  channel: Channel;
  difficulty: Difficulty;
  estimatedMinutes: number;
  developmentStatus: ScenarioDevelopmentStatus;
  status: PublishStatus;
  technique: string;
  persona: ScenarioPersona;
  briefing: ScenarioBriefingContent;
  learningGoals: string[];
  voiceCallMode: VoiceCallAvailabilityMode;
  voiceCallTriggerDescription?: string;
  simulationModuleKind: SimulationModuleKind;
  simulationModuleTitle: string;
  simulationModuleDescription: string;
  trackedPermissions?: SimulatedPermissionDefinition[];
  stages: ScenarioStage[];
  evidence: EvidenceItem[];
  endings: ScenarioEnding[];
  relatedMaterialIds: string[];
}

export interface ScenarioSummary {
  id: ScenarioId;
  code: ScenarioId;
  slug: string;
  title: string;
  teaser: string;
  category: ThreatCategory;
  iconKey: ScenarioIconKey;
  channel: Channel;
  difficulty: Difficulty;
  estimatedMinutes: number;
  developmentStatus: ScenarioDevelopmentStatus;
  status: PublishStatus;
  technique: string;
  learningGoals: string[];
  stageCount: number;
}

/**
 * Versi detail skenario yang aman untuk siswa sebelum simulasi.
 * Tidak memuat tahap rahasia, temuan bukti rahasia, maupun Coach Note sesi yang belum selesai.
 */
export interface ScenarioBriefing extends ScenarioSummary {
  persona: ScenarioPersona;
  briefing: ScenarioBriefingContent;
  voiceCallMode: VoiceCallAvailabilityMode;
  voiceCallTriggerDescription?: string;
  simulationModuleTitle: string;
  simulationModuleDescription: string;
  trackedPermissions?: SimulatedPermissionDefinition[];
  relatedMaterials: MaterialSummary[];
}
