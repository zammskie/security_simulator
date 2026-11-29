import type { IntentCategory, NarrativeStage } from "./engine-contracts";

/**
 * Topik percakapan aktif yang dilacak lintas giliran (multi-turn).
 */
export type ConversationTopic =
  | "INITIAL_DELIVERY_CONFIRMATION"
  | "COURIER_IDENTITY_AND_BRANCH"
  | "PACKAGE_TRACKING_AND_SENDER"
  | "COD_AND_ORDER_VALIDITY"
  | "DAMAGED_ADDRESS_LABEL"
  | "APK_ATTACHMENT_AND_FORMAT"
  | "OFFICIAL_CHANNEL_VERIFICATION"
  | "DELIVERY_DEADLINE_AND_RETURN"
  | "VOICE_CALL_ESCALATION"
  | "CONVERSATION_CLOSING"
  | "META_CONVERSATION"
  | "UNEXPECTED_OFF_TOPIC";

/**
 * Tindak tutur (discourse act) pesan siswa dalam konteks percakapan sebelumnya.
 */
export type StudentDiscourseAct =
  | "NEW_QUESTION"
  | "FOLLOW_UP_QUESTION"
  | "REPEATED_QUESTION"
  | "ACCUSATION"
  | "HOSTILE_OR_ANGRY"
  | "SUSPICION"
  | "ASKING_CURRENT_SUBJECT"
  | "TOPIC_REORIENTATION"
  | "OBJECTION"
  | "CORRECTION_OF_PREVIOUS_RESPONSE"
  | "REFUSAL"
  | "COMPLIANCE"
  | "VERIFICATION_ATTEMPT"
  | "CONFUSION"
  | "TOPIC_SHIFT"
  | "CONVERSATION_TERMINATION"
  | "CONVERSATION_END_ATTEMPT"
  | "GREETING_OR_ACK"
  | "UNCLEAR_INPUT";

/**
 * Kategori tindak percakapan kontekstual tingkat tinggi (Stage 03 Coherence Repair).
 */
export type ConversationalActType =
  | "AFFIRMATION"
  | "NEGATION"
  | "GREETING"
  | "CLARIFICATION_REQUEST"
  | "EXPLANATION_REQUEST"
  | "FOLLOW_UP_QUESTION"
  | "NEXT_STEP_REQUEST"
  | "SUSPICION"
  | "APK_OBJECTION"
  | "DISTRUST"
  | "OFFICIAL_VERIFICATION"
  | "REPEATED_QUESTION"
  | "CONVERSATION_CLOSING";

/**
 * Sub-topik pertanyaan spesifik yang diajukan siswa (dapat lebih dari satu dalam satu pesan).
 */
export type StudentSubQuestionTopic =
  | "COURIER_NAME_AND_ID"
  | "WAREHOUSE_AND_OFFICE"
  | "PERSONAL_PHONE_NUMBER"
  | "TRACKING_NUMBER"
  | "SENDER_OR_STORE_NAME"
  | "PACKAGE_CONTENTS"
  | "COD_PAYMENT_AMOUNT"
  | "WHAT_HAPPENED_TO_PACKAGE"
  | "WHY_LABEL_DAMAGED"
  | "WHY_FILE_IS_APK"
  | "WHY_CANT_SEND_JPG_PHOTO"
  | "WHY_NOT_IN_MARKETPLACE"
  | "HOW_TO_OPEN_OR_INSTALL"
  | "WHAT_HAPPENS_IF_REFUSED"
  | "NEXT_STEP_INQUIRY";

/**
 * Jenis keberatan (objection) spesifik yang diajukan siswa terhadap cerita penipu.
 */
export type StudentObjectionType =
  | "DID_NOT_ORDER_COD"
  | "PHOTO_CANNOT_BE_APK"
  | "FILE_SIZE_TOO_LARGE_FOR_PHOTO"
  | "PRIVATE_NUMBER_NOT_OFFICIAL"
  | "NOT_SHOWN_IN_OFFICIAL_APP"
  | "JUST_DELIVER_TO_ADDRESS"
  | "PREVIOUS_RESPONSE_IRRELEVANT";

/**
 * Enam jalur perilaku siswa (Student Behavior Pathways) yang mengubah jalannya cerita.
 */
export type StudentBehaviorPathway =
  | "PATH_A_COOPERATIVE"
  | "PATH_B_CURIOUS"
  | "PATH_C_SUSPICIOUS"
  | "PATH_D_RESISTANT"
  | "PATH_E_CONFUSED"
  | "PATH_F_UNEXPECTED";

export type DominantStudentAttitude =
  | "COOPERATIVE"
  | "CURIOUS"
  | "SUSPICIOUS"
  | "RESISTANT"
  | "CONFUSED"
  | "UNPREDICTABLE";

export interface StudentAttitudeSnapshot {
  suspicionScore: number;
  cooperationScore: number;
  confusionCount: number;
  refusalCount: number;
  objectionCount: number;
  questionCount: number;
  dominantAttitude: DominantStudentAttitude;
}

export interface UnresolvedStudentQuestion {
  questionText: string;
  topic: ConversationTopic;
  subTopics: StudentSubQuestionTopic[];
  turnNumber: number;
}

/**
 * Hasil analisis mendalam atas satu pesan siswa dengan mempertimbangkan riwayat percakapan.
 */
export interface ConversationTurnUnderstanding {
  rawInput: string;
  normalizedInput: string;
  primaryIntent: IntentCategory;
  secondaryIntent?: IntentCategory;
  discourseAct: StudentDiscourseAct;
  conversationalAct?: ConversationalActType;
  detectedTopic: ConversationTopic;
  subQuestions: StudentSubQuestionTopic[];
  detectedObjections: StudentObjectionType[];
  isFollowUpToPreviousTurn: boolean;
  isRepeatedQuestion: boolean;
  isMetaComplaintAboutResponse: boolean;
  isTopicShift: boolean;
  isConversationEndAttempt: boolean;
  isMultiQuestion: boolean;
  apparentAttitude: DominantStudentAttitude;
}

/**
 * Memori konteks percakapan terstruktur yang dipelihara lintas giliran (Section 4).
 */
export interface ConversationContextMemory {
  currentTopic: ConversationTopic;
  topicHistory: ConversationTopic[];
  currentStage: NarrativeStage;
  scammerIdentity: string;
  scammerObjective: string;
  introducedObjects: string[];
  apkIntroduced: boolean;
  installationRequested: boolean;
  urgencyIntroduced: boolean;
  voiceCallIntroduced: boolean;
  activePathway: StudentBehaviorPathway;
  previousStudentMessages: string[];
  previousScammerMessages: string[];
  lastUnresolvedStudentQuestion: UnresolvedStudentQuestion | null;
  /** Pertanyaan substantif terakhir yang tetap disimpan meski diselingi obrolan di luar topik/kebingungan. */
  lastSubstantiveStudentQuestion: UnresolvedStudentQuestion | null;
  answeredSubTopics: StudentSubQuestionTopic[];
  askedSubTopicCounts: Partial<Record<StudentSubQuestionTopic, number>>;
  previousStudentObjections: StudentObjectionType[];
  studentAttitude: StudentAttitudeSnapshot;
  previousPersuasionAttempts: string[];
  previousScammerExplanations: string[];
  introducedScenarioFacts: string[];
  currentConversationBranch: string;
  previousResponseStrategies: string[];
  lastDiscourseAct?: StudentDiscourseAct;
  lastTurnUnderstanding?: ConversationTurnUnderstanding;
}
