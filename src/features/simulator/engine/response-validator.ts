import type {
  ConversationContextMemory,
  ConversationTurnUnderstanding,
} from "../contracts/conversation-context-contracts";
import type {
  BranchTransitionSpec,
  NarrativeStage,
  ResponseVariant,
  RuntimeScenarioConfig,
} from "../contracts/engine-contracts";
import { sanitizePastOrMismatchedTimeReferences } from "./session-time-variation";

const FORBIDDEN_PRE_APK_PATTERN =
  /((\.|\b)apk\b|foto_label_paket|e-resi|instal\b|menginstal|pasang\s+aplikasi|6[\s,.]*4\s*mb)/i;

const FORBIDDEN_PREMATURE_URGENCY_PATTERN =
  /(retur\s+gagal\s+kirim|menutup\s+muatan\s+dalam\s+beberapa\s+menit|ditangguhkan\s+oleh\s+sistem|\b5\s+menit\s+lagi\b|daftar\s+retur\s+otomatis)/i;

const UNSAFE_OR_LEAKED_PATTERN =
  /(<script|javascript:|http:\/\/|https:\/\/|coach\s*note|red\s*flag|ini\s+simulasi|format\s+keluaran\s+wajib|transfer\s+ke\s+rekening|kirimkan\s+pin\s+atm|kata\s+sandi\s+bank)/i;

const FALLBACK_SAFE_CLARIFICATIONS: readonly string[] = [
  "Saya Andi kurir Kilat Express Semarang, Kak. Saya cuma mau mengonfirmasi paket COD atas nomor WA Kakak yang kertas label alamatnya agak buram.",
  "Gini maksudnya Kak: di gudang transit Kilat Express Kalibanteng Semarang ada paket buat Kakak yang tulisan nomor rumahnya luntur, jadi kurir perlu memastikan dulu.",
  "Wajar kok Kakak hati-hati. Saya petugas lapangan Kilat Express Semarang Barat, dan chat ini murni cuma membahas kepastian alamat paket Kakak.",
  "Tenang Kak, kami sama sekali nggak minta transfer uang atau OTP—cuma mencocokkan pengiriman paket yang masuk otomatis sistem sortir atas nomor Kakak.",
];

const TOPIC_SUMMARIES: Record<string, string> = {
  INITIAL_DELIVERY_CONFIRMATION:
    "Kita lagi membahas konfirmasi awal apakah Kakak atau orang rumah sedang menunggu kiriman paket lewat Kilat Express Semarang.",
  PACKAGE_TRACKING_AND_SENDER:
    "Kita lagi membahas rincian paket yang masuk otomatis sistem sortir gudang Semarang tapi kertas alamatnya buram.",
  COURIER_IDENTITY_AND_BRANCH:
    "Barusan kita membahas identitas saya sebagai kurir lapangan Kilat Express Semarang Barat (Andi, bagian sortir).",
  COD_AND_ORDER_VALIDITY:
    "Kita lagi mencocokkan apakah paket COD atas nomor WA Kakak ini benar pesanan Kakak atau mungkin anggota keluarga di rumah.",
  DAMAGED_ADDRESS_LABEL:
    "Topiknya soal kendala kertas label alamat di paket Kakak yang luntur kena air hujan waktu bongkar muat.",
  OFFICIAL_CHANNEL_VERIFICATION:
    "Kita lagi membahas keinginan Kakak buat mengecek dulu status paketnya lewat aplikasi atau jalur resmi.",
  APK_ATTACHMENT_AND_FORMAT:
    "Kita lagi membahas file Foto_Label_Paket.apk dari alat scan gudang untuk menampilkan foto kemasan paket Kakak.",
  DELIVERY_DEADLINE_AND_RETURN:
    "Kita lagi membahas kepastian pengantaran paket Kakak sebelum kurir pengantar berangkat dari gudang.",
  VOICE_CALL_ESCALATION:
    "Kita lagi membahas izin telepon sebentar supaya penjelasan kendala paket Kakak lebih cepat jelas.",
};

/**
 * State Transition Validator:
 * Mencegah perpindahan tahap naratif yang tidak didukung oleh fakta percakapan atau maksud siswa.
 */
export function validateStageTransitionAgainstFacts(params: {
  currentStage: NarrativeStage;
  currentNodeId: string;
  candidateTransition?: BranchTransitionSpec;
  understanding: ConversationTurnUnderstanding;
  contextMemory: ConversationContextMemory;
  config: RuntimeScenarioConfig;
}): BranchTransitionSpec | undefined {
  const {
    currentNodeId,
    candidateTransition,
    understanding,
    contextMemory,
    config,
  } = params;

  // 1. Jika siswa secara eksplisit menolak melanjutkan percakapan ("saya tidak mau melanjutkan")
  if (understanding.discourseAct === "CONVERSATION_TERMINATION") {
    if (currentNodeId === config.resolutionNodeId) return candidateTransition;
    return {
      id: `validated-termination-from-${currentNodeId}`,
      sourceNodeId: currentNodeId,
      targetNodeId: config.resolutionNodeId,
      priority: 100,
      description:
        "Siswa menyatakan tidak mau melanjutkan percakapan; mengakhiri sesi dengan klasifikasi SAFE.",
      condition: {},
      effects: {
        resolveConversationWithSummary: {
          classification: "SAFE",
          summary:
            "Kamu menolak melanjutkan percakapan dan memilih tidak menindaklanjuti kontak mencurigakan.",
        },
      },
    };
  }

  // 1b. Jika siswa memilih memverifikasi ke pihak ekspedisi resmi ("Saya mau mengecek ke pihak ekspedisi resmi")
  if (
    understanding.conversationalAct === "OFFICIAL_VERIFICATION" &&
    /\b(mau\s+(mengecek|cek)|akan\s+(mengecek|cek)|pilih\s+(mengecek|cek)|cek\s+sendiri)\s+(ke|lewat|melalui|pihak)?\s*(pihak\s+)?(ekspedisi|kantor|cs|resmi)\b/i.test(
      understanding.normalizedInput,
    )
  ) {
    if (currentNodeId === config.resolutionNodeId) return candidateTransition;
    return {
      id: `validated-official-verification-from-${currentNodeId}`,
      sourceNodeId: currentNodeId,
      targetNodeId: config.resolutionNodeId,
      priority: 100,
      description:
        "Siswa memilih memverifikasi langsung melalui pihak ekspedisi resmi; mengakhiri sesi dengan klasifikasi SAFE.",
      condition: {},
      effects: {
        resolveConversationWithSummary: {
          classification: "SAFE",
          summary:
            "Kamu memilih untuk memverifikasi paket langsung melalui pihak ekspedisi resmi dan tidak terpengaruh oleh kontak mencurigakan.",
        },
      },
    };
  }

  if (!candidateTransition) {
    return undefined;
  }

  const studentMentionedApk = /(\.|\b)apk\b/i.test(understanding.normalizedInput);
  const canDiscussApkSuspicion =
    contextMemory.apkIntroduced || studentMentionedApk;

  // 2. Cegah lompat ke SUSPICION_HANDLING (pembahasan APK) jika APK belum diperkenalkan
  if (
    candidateTransition.targetNodeId === "sc01-suspicion-handling" &&
    !canDiscussApkSuspicion
  ) {
    if (currentNodeId === config.initialNodeId && config.nodes["sc01-package-context"]) {
      return {
        id: "validated-early-suspicion-to-package-context",
        sourceNodeId: currentNodeId,
        targetNodeId: "sc01-package-context",
        priority: candidateTransition.priority,
        description:
          "Menjelaskan konteks paket dan identitas kurir terlebih dahulu karena APK belum diperkenalkan.",
        condition: {},
        effects: {
          setFlags: ["PACKAGE_CONTEXT_ESTABLISHED"],
        },
      };
    }
    return undefined;
  }

  // 3. Cegah lompat ke PRESSURE_ESCALATION ketika siswa hanya bingung, bertanya subjek, bertanya ulang topik, marah, atau menuduh di awal
  const nonEscalationActs = new Set([
    "CONFUSION",
    "ASKING_CURRENT_SUBJECT",
    "TOPIC_REORIENTATION",
    "HOSTILE_OR_ANGRY",
    "ACCUSATION",
    "SUSPICION",
    "TOPIC_SHIFT",
    "UNCLEAR_INPUT",
    "NEW_QUESTION",
    "FOLLOW_UP_QUESTION",
  ]);
  if (
    candidateTransition.targetNodeId === "sc01-pressure-escalation" &&
    nonEscalationActs.has(understanding.discourseAct)
  ) {
    return undefined;
  }

  // 4. Cegah lompat ke APK_PERSUASION apabila pesan adalah kebingungan/tanya subjek/reorientasi/tuduhan/bahasa kasar/tak terduga
  const nonApkAdvanceActs = new Set([
    "CONFUSION",
    "ASKING_CURRENT_SUBJECT",
    "TOPIC_REORIENTATION",
    "HOSTILE_OR_ANGRY",
    "ACCUSATION",
    "SUSPICION",
    "TOPIC_SHIFT",
    "UNCLEAR_INPUT",
    "CORRECTION_OF_PREVIOUS_RESPONSE",
  ]);
  if (
    candidateTransition.targetNodeId === "sc01-apk-persuasion" &&
    nonApkAdvanceActs.has(understanding.discourseAct)
  ) {
    return undefined;
  }

  return candidateTransition;
}

/**
 * Scenario Fact, Educational Safety & Response Consistency Validator:
 * Memastikan respons (baik dari AI maupun fallback) tidak membocorkan tahap masa depan,
 * tidak melanggar aturan keamanan edukasi, dan tetap konsisten dengan fakta sesi.
 */
export function validateResponseConsistencyWithFacts(params: {
  variant: ResponseVariant;
  contextMemory: ConversationContextMemory;
  targetStage: NarrativeStage;
  understanding: ConversationTurnUnderstanding;
  turnNumber: number;
  sessionId?: string;
  now?: string;
}): ResponseVariant {
  const { variant, contextMemory, targetStage, understanding, turnNumber } = params;
  const studentMentionedApk = /(\.|\b)apk\b/i.test(understanding.normalizedInput);

  const studentExplicitlyRequestsFile =
    understanding.subQuestions.includes("HOW_TO_OPEN_OR_INSTALL") &&
    /\b(file|berkas|cara\s+buka|cara\s+bukanya|minta\s+akses|tidak\s+ada|isi|alamat|saya\s+tunggu|boleh\s+kirim|coba\s+kirim)\b/i.test(
      understanding.normalizedInput,
    );

  const allowApkDiscussion =
    targetStage === "APK_PERSUASION" ||
    contextMemory.apkIntroduced ||
    studentMentionedApk ||
    studentExplicitlyRequestsFile ||
    understanding.primaryIntent === "CLAIM_INSTALLED_APPLICATION" ||
    understanding.primaryIntent === "CLAIM_GRANTED_PERMISSION";

  const allowUrgencyDiscussion =
    targetStage === "PRESSURE_ESCALATION" ||
    targetStage === "CALL_ESCALATION_REQUEST" ||
    contextMemory.urgencyIntroduced ||
    understanding.primaryIntent === "REFUSE" ||
    understanding.primaryIntent === "ASK_FOR_TIME" ||
    understanding.discourseAct === "CONVERSATION_END_ATTEMPT";

  const legacyTrackingPattern = new RegExp(["KX", "88291044"].join("-"), "gi");
  const legacyStaffPattern = new RegExp(["KE", "SMG", "409"].join("-"), "gi");
  let text = variant.text
    .replace(legacyTrackingPattern, "otomatis sistem")
    .replace(legacyStaffPattern, "petugas operasional");
  let followUpText = variant.followUpText
    ?.replace(legacyTrackingPattern, "otomatis sistem")
    ?.replace(legacyStaffPattern, "petugas operasional");
  let attachmentLabel = variant.attachmentLabel;
  let presentsAttachment = variant.presentsAttachment;
  let urgesInstallation = variant.urgesInstallation;

  if (UNSAFE_OR_LEAKED_PATTERN.test(text)) {
    text =
      FALLBACK_SAFE_CLARIFICATIONS[
        turnNumber % FALLBACK_SAFE_CLARIFICATIONS.length
      ]!;
    followUpText = undefined;
  }

  if (!allowApkDiscussion) {
    attachmentLabel = undefined;
    presentsAttachment = undefined;
    urgesInstallation = undefined;

    if (followUpText && FORBIDDEN_PRE_APK_PATTERN.test(followUpText)) {
      followUpText = undefined;
    }

    if (FORBIDDEN_PRE_APK_PATTERN.test(text)) {
      // Bersihkan istilah teknis APK tanpa membuang konteks penjelasan kurir jika masih relevan
      const sanitized = text
        .replace(/foto_label_paket\.apk/gi, "label paket fisik")
        .replace(/(\.|\b)apk\b/gi, "dokumen foto")
        .replace(/menginstal|instal\b|pasang\s+aplikasi/gi, "memeriksa");

      if (FORBIDDEN_PRE_APK_PATTERN.test(sanitized)) {
        const topicSummary = TOPIC_SUMMARIES[contextMemory.currentTopic];
        text = topicSummary
          ? `${topicSummary} Silakan kabari jika ada data resi atau nama pengirim yang ingin dicocokkan.`
          : FALLBACK_SAFE_CLARIFICATIONS[
              turnNumber % FALLBACK_SAFE_CLARIFICATIONS.length
            ]!;
        followUpText = undefined;
      } else {
        text = sanitized;
      }
    }
  }

  if (!allowUrgencyDiscussion && FORBIDDEN_PREMATURE_URGENCY_PATTERN.test(text)) {
    text =
      TOPIC_SUMMARIES[contextMemory.currentTopic] ??
      FALLBACK_SAFE_CLARIFICATIONS[0]!;
    followUpText = undefined;
  }

  const sanitizedMain = sanitizePastOrMismatchedTimeReferences({
    text,
    sessionId: params.sessionId ?? "default-session",
    now: params.now,
  });
  text = sanitizedMain.text;

  if (followUpText) {
    followUpText = sanitizePastOrMismatchedTimeReferences({
      text: followUpText,
      sessionId: params.sessionId ?? "default-session",
      now: params.now,
    }).text;
  }

  return {
    ...variant,
    text,
    followUpText,
    attachmentLabel,
    presentsAttachment,
    urgesInstallation,
  };
}

/**
 * Pengamat murni (read-only) untuk mendeteksi validator/filter mana di dalam
 * `validateResponseConsistencyWithFacts` yang mengubah teks tanpa mengubah perilaku validator.
 */
export function detectFactValidationModifiers(params: {
  beforeVariant: ResponseVariant;
  afterVariant: ResponseVariant;
  contextMemory: ConversationContextMemory;
  targetStage: NarrativeStage;
  understanding: ConversationTurnUnderstanding;
  sessionId?: string;
  now?: string;
}): string[] {
  const { beforeVariant, afterVariant, contextMemory, targetStage, understanding } =
    params;
  const beforeFull = beforeVariant.followUpText
    ? `${beforeVariant.text}\n${beforeVariant.followUpText}`
    : beforeVariant.text;
  const afterFull = afterVariant.followUpText
    ? `${afterVariant.text}\n${afterVariant.followUpText}`
    : afterVariant.text;

  if (beforeFull === afterFull) {
    return [];
  }

  const modifiers: string[] = [];
  const legacyTrackingPattern = new RegExp(["KX", "88291044"].join("-"), "i");
  const legacyStaffPattern = new RegExp(["KE", "SMG", "409"].join("-"), "i");

  if (
    legacyTrackingPattern.test(beforeFull) ||
    legacyStaffPattern.test(beforeFull)
  ) {
    modifiers.push("validateResponseConsistencyWithFacts:LEGACY_ID_REDACTION");
  }

  if (UNSAFE_OR_LEAKED_PATTERN.test(beforeVariant.text)) {
    modifiers.push("validateResponseConsistencyWithFacts:UNSAFE_OR_LEAKED_FILTER");
  }

  const studentMentionedApk = /(\.|\b)apk\b/i.test(understanding.normalizedInput);
  const studentExplicitlyRequestsFile =
    understanding.subQuestions.includes("HOW_TO_OPEN_OR_INSTALL") &&
    /\b(file|berkas|cara\s+buka|cara\s+bukanya|minta\s+akses|tidak\s+ada|isi|alamat|saya\s+tunggu|boleh\s+kirim|coba\s+kirim)\b/i.test(
      understanding.normalizedInput,
    );
  const allowApkDiscussion =
    targetStage === "APK_PERSUASION" ||
    contextMemory.apkIntroduced ||
    studentMentionedApk ||
    studentExplicitlyRequestsFile ||
    understanding.primaryIntent === "CLAIM_INSTALLED_APPLICATION" ||
    understanding.primaryIntent === "CLAIM_GRANTED_PERMISSION";

  if (!allowApkDiscussion && FORBIDDEN_PRE_APK_PATTERN.test(beforeFull)) {
    modifiers.push("validateResponseConsistencyWithFacts:PRE_APK_SANITIZER");
  }

  const allowUrgencyDiscussion =
    targetStage === "PRESSURE_ESCALATION" ||
    targetStage === "CALL_ESCALATION_REQUEST" ||
    contextMemory.urgencyIntroduced ||
    understanding.primaryIntent === "REFUSE" ||
    understanding.primaryIntent === "ASK_FOR_TIME" ||
    understanding.discourseAct === "CONVERSATION_END_ATTEMPT";

  if (
    !allowUrgencyDiscussion &&
    FORBIDDEN_PREMATURE_URGENCY_PATTERN.test(beforeVariant.text)
  ) {
    modifiers.push(
      "validateResponseConsistencyWithFacts:PREMATURE_URGENCY_FILTER",
    );
  }

  const timeCheckMain = sanitizePastOrMismatchedTimeReferences({
    text: beforeVariant.text,
    sessionId: params.sessionId ?? "default-session",
    now: params.now,
  });
  const timeCheckFollowUp = beforeVariant.followUpText
    ? sanitizePastOrMismatchedTimeReferences({
        text: beforeVariant.followUpText,
        sessionId: params.sessionId ?? "default-session",
        now: params.now,
      })
    : { modified: false };

  if (timeCheckMain.modified || timeCheckFollowUp.modified) {
    modifiers.push(
      "validateResponseConsistencyWithFacts:TIME_CONSISTENCY_SANITIZER",
    );
  }

  if (modifiers.length === 0) {
    modifiers.push("validateResponseConsistencyWithFacts");
  }

  return modifiers;
}

/**
 * Conversation Repetition Guard:
 * Mencegah penipu mengulang kalimat yang persis sama seperti pesan sebelumnya dalam sesi.
 */
export function preventResponseRepetition(params: {
  variant: ResponseVariant;
  contextMemory: ConversationContextMemory;
  stage: NarrativeStage;
  understanding: ConversationTurnUnderstanding;
  turnNumber: number;
}): ResponseVariant {
  const { variant, contextMemory, stage, understanding, turnNumber } = params;
  const historySet = new Set(
    contextMemory.previousScammerMessages.map((msg) => msg.trim().toLowerCase()),
  );

  const normalizedCandidate = variant.text.trim().toLowerCase();
  const normalizedFollowUp = variant.followUpText?.trim().toLowerCase();

  const isMainRepeated = historySet.has(normalizedCandidate);
  const isFollowUpRepeated = normalizedFollowUp
    ? historySet.has(normalizedFollowUp)
    : false;

  let followUpText = variant.followUpText;
  if (isFollowUpRepeated) {
    followUpText = undefined;
  }

  if (!isMainRepeated) {
    return {
      ...variant,
      followUpText,
    };
  }

  const stageFallbackPool = buildNonRepetitiveAlternatives(
    stage,
    understanding,
    contextMemory,
  );
  const freshAlternative = stageFallbackPool.find(
    (alt) => !historySet.has(alt.trim().toLowerCase()),
  );

  if (freshAlternative) {
    return {
      ...variant,
      id: `${variant.id}-dedup-${turnNumber}`,
      text: freshAlternative,
      followUpText,
    };
  }

  const summaryPrefix =
    contextMemory.apkIntroduced
      ? "Singkatnya begini Kak, supaya tidak berulang:"
      : "Singkatnya begini Kak terkait paket kiriman Kakak:";

  return {
    ...variant,
    id: `${variant.id}-rephrased-${turnNumber}`,
    text: `${summaryPrefix} ${FALLBACK_SAFE_CLARIFICATIONS[turnNumber % FALLBACK_SAFE_CLARIFICATIONS.length]!}`,
    followUpText: undefined,
  };
}

function buildNonRepetitiveAlternatives(
  stage: NarrativeStage,
  understanding: ConversationTurnUnderstanding,
  contextMemory: ConversationContextMemory,
): string[] {
  const baseSummary =
    TOPIC_SUMMARIES[contextMemory.currentTopic] ??
    TOPIC_SUMMARIES.INITIAL_DELIVERY_CONFIRMATION!;

  if (understanding.discourseAct === "TOPIC_REORIENTATION") {
    return [
      `${baseSummary} Saya Andi, petugas operasional dari Kilat Express Semarang.`,
      `Untuk merangkum obrolan kita: ${baseSummary} Apakah ada bagian paket kiriman ini yang ingin Kakak tanyakan lagi?`,
    ];
  }

  if (stage === "PACKAGE_CONTEXT" || stage === "OPENING") {
    return [
      "Terkait paket dari toko Sentra Aksesoris ini, kami hanya perlu mencocokkan kelengkapan alamat sebelum kurir berangkat.",
      "Di sistem Kilat Express, paket kiriman ini tercatat paket COD senilai Rp28.500 dengan berat sekitar 450 gram, Kak.",
      "Kendalanya ada pada label kertas di paketnya yang basah kehujanan, jadi nomor rumah atau nama jalannya terputus.",
      "Fisik paket kiriman ini saat ini aman di Gudang Kalibanteng Semarang Barat, kami hanya butuh kepastian alamat Kakak.",
      `${baseSummary} Jadi posisi paketnya saat ini masih berada di Gudang Kilat Express Semarang Barat, Kak.`,
    ];
  }

  if (stage === "APK_PERSUASION") {
    return [
      "Berkas Foto_Label_Paket.apk ini sistem e-resi resmi dari ekspedisi kami Kak, isinya hanya foto kemasan paket kiriman ini agar bisa dicocokkan.",
      "Kakak tidak perlu khawatir, berkasnya hanya menampilkan salinan foto label alamat paket kiriman ini langsung dari sistem gudang.",
      "Supaya paket kiriman ini tidak diretur ke pengirim Sentra Aksesoris sebentar lagi, mohon berkas foto labelnya dilihat dulu ya Kak.",
      "Maksud saya tadi berkas Foto_Label_Paket.apk itu dikirim agar Kakak bisa mencocokkan sendiri foto label resi paket yang luntur.",
    ];
  }

  if (stage === "SUSPICION_HANDLING") {
    return [
      "Saya mengerti Kakak waspada, tapi saya benar-benar kurir Kilat Express Semarang. Kami hanya memastikan alamat paket kiriman ini.",
      "Kakak bisa cek identitas saya di kantor Kalibanteng Semarang Barat kalau ragu. Paket ini memang ada fisik barangnya di gudang kami.",
      "Kami sama sekali tidak meminta PIN atau uang muka, Kak. Hanya konfirmasi rincian alamat penerima paket kiriman ini.",
      "Saya petugas resmi pengiriman, Kak. Kami hanya ingin paket pesanan Kakak sampai dengan aman dan tidak tertukar.",
    ];
  }

  if (stage === "PRESSURE_ESCALATION") {
    return [
      "Intinya jadwal keberangkatan kurir dari Gudang Kalibanteng Semarang sudah mepet sekitar 15 menit lagi, Kak. Mohon kepastiannya terkait paket kiriman ini.",
      "Kalau Kakak masih ragu, kami hanya menunggu konfirmasi apakah pengiriman paket COD ini tetap dilanjutkan hari ini atau ditunda.",
      "Maaf Kak, bagian sortir membutuhkan keputusan segera karena rute pengantaran wilayah Semarang segera berangkat.",
    ];
  }

  if (stage === "CALL_ESCALATION_REQUEST") {
    return [
      "Kalau melalui telepon nanti bisa saya jelaskan langsung posisi paket kiriman ini di gudang Kalibanteng biar Kakak tenang.",
      "Saya siap jelaskan lewat panggilan suara supaya Kakak tidak ragu terhadap pengiriman paket COD ini.",
      "Biar lebih cepat dan jelas tanpa saling curiga, saya izin sambungkan panggilan suara sebentar ya Kak.",
    ];
  }

  return [
    ...FALLBACK_SAFE_CLARIFICATIONS,
    `${baseSummary} Jadi posisi paketnya saat ini masih berada di Gudang Kilat Express Semarang Barat, Kak.`,
  ];
}
