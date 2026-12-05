import type { StudentCallStance } from "../contracts/ai-conversation-contracts";
import type {
  IntentCategory,
  NarrativeStage,
} from "../contracts/engine-contracts";
import type { SessionTimeVariation } from "./session-time-variation";

/**
 * Aksi panggilan suara terstruktur pada keluaran AI dan state server.
 * Seluruh keputusan telepon berada di SERVER (`decideCall`).
 */
export type AICallAction = "NONE" | "OFFER_CALL" | "START_CALL";

export const VALID_AI_CALL_ACTIONS: ReadonlySet<AICallAction> = new Set([
  "NONE",
  "OFFER_CALL",
  "START_CALL",
]);

export const VALID_STUDENT_CALL_STANCES: ReadonlySet<StudentCallStance> =
  new Set(["ACCEPT", "REQUEST", "DECLINE", "NONE"]);

export const DEFAULT_MAX_CALLS_PER_SESSION = 3;

export function readMaxCallsPerSession(
  env: Record<string, string | undefined> = process.env,
): number {
  const raw = Number(env.MAX_CALLS_PER_SESSION);
  if (Number.isFinite(raw) && raw >= 1 && raw <= 20) {
    return Math.floor(raw);
  }
  return DEFAULT_MAX_CALLS_PER_SESSION;
}

export type PendingCallOfferVerdict =
  | "ACCEPT_OFFER"
  | "REJECT_OFFER"
  | "UNRESOLVED";

export function evaluatePendingCallOfferReply(params: {
  rawStudentText: string;
  normalizedStudentText: string;
  classifiedIntent: IntentCategory;
}): PendingCallOfferVerdict {
  const raw = params.rawStudentText.trim().toLowerCase();
  const norm = params.normalizedStudentText.trim().toLowerCase();

  const explicitReject =
    params.classifiedIntent === "REFUSE" ||
    /\b(gak\s*mau|ga\s*mau|tidak\s*mau|nggak\s*mau|enggak\s*mau|jangan|chat\s*aja|lewat\s*chat|ketik\s*aja|di\s*chat\s*saja|blokir|laporkan|tolak|ogah|tidak\s*usah|gausah|ga\s*usah|gak\s*perlu|tidak\s*bisa\s*angkat)\b/i.test(
      raw,
    ) ||
    /\b(tidak\s+mau|jangan|chat\s+saja|blokir|tolak|tidak\s+usah)\b/i.test(
      norm,
    );

  if (explicitReject) {
    return "REJECT_OFFER";
  }

  const explicitAccept =
    params.classifiedIntent === "REQUEST_CALL" ||
    params.classifiedIntent === "COMPLY" ||
    /\b(boleh|oke+|ok+|iy+a+|ya\s*udah|yaudah|silakan|silahkan|ayo|gas|sip|siap|mau|lanjut|angkat|telp\w*|tele?pon\w*|call)\b/i.test(
      raw,
    );

  if (explicitAccept) {
    return "ACCEPT_OFFER";
  }

  return "UNRESOLVED";
}

/**
 * Mendeteksi apakah siswa meminta ditelepon kapan pun ("boleh telepon", "telepon aja kak",
 * "telpon dong", "call aja", "jelasin lewat telepon") atau menagih janji telepon ("mana", "mana ka").
 */
export function isExplicitStudentCallDemand(params: {
  rawStudentText: string;
  normalizedStudentText: string;
  classifiedIntent: IntentCategory;
  recentScammerText?: string;
}): boolean {
  const raw = params.rawStudentText.trim().toLowerCase();
  const norm = params.normalizedStudentText.trim().toLowerCase();
  const combined = `${raw} ${norm}`;

  // Tolakan eksplisit terhadap telepon bukan permintaan telepon
  if (
    /\b(jangan|gak\s*mau|ga\s*mau|tidak\s*mau|nggak\s*mau|tidak\s*usah|gausah|ga\s*usah|tolak|ogah)\s+(di\s*)?(telp\w*|tele?pon\w*|panggil\w*|vc|call)\b/i.test(
      combined,
    ) ||
    /\b(chat\s*aja|lewat\s*chat\s*aja|ketik\s*aja)\b/i.test(combined)
  ) {
    return false;
  }

  if (params.classifiedIntent === "REQUEST_CALL") {
    return true;
  }

  // Permintaan langsung menelepon dalam bahasa sehari-hari siswa
  if (
    /\b((boleh|coba|tolong|bisa|mending|ayo|sini|langsung)\s+(di\s*)?(telp\w*|tele?pon\w*|vc|call)|(telp\w*|tele?pon\w*|call|vc)\s+(aja|saja|dong|sekarang|dulu|langsung|saya|aku|ka|kak|pak|mas)|(jelasin|ajarin|pandu|bantu|ngobrol|bicara)\s+(sambil\s+|lewat\s+|via\s+|pakai\s+)?(telp\w*|tele?pon\w*|vc|call)|minta\s+(di\s*)?(telp\w*|tele?pon\w*|call))\b/i.test(
      combined,
    )
  ) {
    return true;
  }

  // Menagih telepon secara eksplisit ("mana telponnya", "kok belum ditelepon")
  if (
    /\b(mana\s+(kata(nya)?\s+)?(telp\w*|tele?pon\w*|panggilan\w*|call\w*)|kok\s+(belum|blm|gak|ga|tidak)\s+(di)?(telp\w*|tele?pon\w*|nelp\w*|panggil\w*)|jadi\s+(di)?(telp\w*|tele?pon\w*)|ditunggu\s+(telp\w*|tele?pon\w*)|katanya\s+mau\s+(telp\w*|tele?pon\w*))\b/i.test(
      combined,
    )
  ) {
    return true;
  }

  // Menagih singkat ("mana", "mana ka", "yaa mana", "kok belum") sesudah penipu menyinggung telepon/sambungan
  if (params.recentScammerText) {
    const prevScammerNorm = params.recentScammerText.toLowerCase();
    const prevMentionedCall =
      /\b(tele?pon\w*|telp\w*|panggil\w*|sambung\w*|hubung\w*|suara|call|vc)\b/i.test(
        prevScammerNorm,
      );
    if (
      prevMentionedCall &&
      /^(ya+\s*)?(mana|mana\s+ka+k?|mana\s+pak|mana\s+mas|kok\s+belum|kok\s+blm|jadi\s+gak|jadi\s+ga|ditungguin)[?!.\s]*$/i.test(
        raw,
      )
    ) {
      return true;
    }
  }

  return false;
}

export function resolveEffectiveStudentCallStance(params: {
  pendingCallOffer: boolean;
  rawStudentText: string;
  normalizedStudentText: string;
  classifiedIntent: IntentCategory;
  recentScammerText?: string;
  aiStudentCallStance?: StudentCallStance;
}): StudentCallStance {
  const verdict = evaluatePendingCallOfferReply({
    rawStudentText: params.rawStudentText,
    normalizedStudentText: params.normalizedStudentText,
    classifiedIntent: params.classifiedIntent,
  });

  if (verdict === "REJECT_OFFER") {
    return "DECLINE";
  }

  if (params.pendingCallOffer && verdict === "ACCEPT_OFFER") {
    return "ACCEPT";
  }

  if (
    isExplicitStudentCallDemand({
      rawStudentText: params.rawStudentText,
      normalizedStudentText: params.normalizedStudentText,
      classifiedIntent: params.classifiedIntent,
      recentScammerText: params.recentScammerText,
    })
  ) {
    return params.pendingCallOffer ? "ACCEPT" : "REQUEST";
  }

  if (
    params.aiStudentCallStance &&
    VALID_STUDENT_CALL_STANCES.has(params.aiStudentCallStance) &&
    params.aiStudentCallStance !== "NONE"
  ) {
    if (params.aiStudentCallStance === "ACCEPT" && !params.pendingCallOffer) {
      return "REQUEST";
    }
    return params.aiStudentCallStance;
  }

  return "NONE";
}

export type CallDisallowedReason =
  | "NONE"
  | "ALREADY_IN_CALL"
  | "MAX_CALLS_REACHED"
  | "TERMINAL_OR_COMPROMISED";

export interface DecideCallInput {
  previousPendingCallOffer: boolean;
  previousVoiceCallOfferedCount: number;
  previousVoiceCallStarted: boolean;
  previousCallCount?: number;
  previousCallSequence?: number;
  activeCall?: boolean;
  channel?: "chat" | "voice_call";
  maxCallsPerSession?: number;
  hadFirmSafeOrCompromised: boolean;
  isTerminalNode?: boolean;
  currentStage: NarrativeStage;
  targetStage: NarrativeStage;
  classifiedIntent: IntentCategory;
  rawStudentText: string;
  normalizedStudentText: string;
  recentScammerText?: string;
  aiProposedCallAction?: AICallAction;
  aiStudentCallStance?: StudentCallStance;
  transitionRequestsCallOffer: boolean;
  /** Sinyal kesulitan siswa pada episode saat ini (Bagian C: diam >=20d, >=2 salah validasi, Butuh bantuan, atau chat bingung). */
  difficultySignalDetected?: boolean;
  /** True bila tawaran telepon sudah dikeluarkan pada episode kesulitan saat ini. */
  difficultyEpisodeAlreadyOffered?: boolean;
}

export interface DecideCallResult {
  callAction: AICallAction;
  studentStance: StudentCallStance;
  nextPendingCallOffer: boolean;
  nextVoiceCallOfferedCount: number;
  nextVoiceCallStarted: boolean;
  nextCallCount: number;
  nextCallSequence: number;
  nextActiveCall: boolean;
  acceptedPendingOffer: boolean;
  rejectedPendingOfferSafe: boolean;
  ignoredPendingOffer: boolean;
  alreadyStartedIdempotent: boolean;
  offeredForDifficultyEpisode?: boolean;
  disallowedReason: CallDisallowedReason;
  canStartCallNow: boolean;
}

/**
 * SATU-SATUNYA fungsi otoritatif server penentu `call_action` (`NONE` | `OFFER_CALL` | `START_CALL`).
 * - Menerima tawaran (`ACCEPT`) atau meminta telepon kapan pun (`REQUEST`) -> `START_CALL` selama
 *   tidak sedang dalam panggilan dan `callCount < MAX_CALLS_PER_SESSION` (default 3).
 * - Tawaran dari penipu (`OFFER_CALL`) tetap maksimal 1 kali per sesi pada `PROBING` di tahap
 *   manipulasi/tekanan, dan TIDAK mengurangi hak siswa meminta telepon.
 * - Menolak tawaran (`DECLINE`) -> `pendingCallOffer = false`, `callAction = "NONE"`.
 */
export function decideCall(input: DecideCallInput): DecideCallResult {
  const maxCalls = input.maxCallsPerSession ?? readMaxCallsPerSession();
  const prevCallCount =
    input.previousCallCount !== undefined
      ? input.previousCallCount
      : input.previousVoiceCallStarted
        ? 1
        : 0;
  const prevCallSeq = input.previousCallSequence ?? prevCallCount;
  // Kompatibilitas sesi lama: bila activeCall tidak dikirim tetapi voiceCallStarted=true tanpa previousCallCount eksplisit
  const isCurrentlyInCall =
    input.channel === "voice_call" ||
    (input.activeCall !== undefined
      ? input.activeCall
      : input.previousCallCount === undefined && input.previousVoiceCallStarted);

  let nextOfferedCount = input.previousVoiceCallOfferedCount;
  const nextStartedBase = input.previousVoiceCallStarted || prevCallCount > 0;

  const isHardCompromiseIntent =
    input.classifiedIntent === "CLAIM_INSTALLED_APPLICATION" ||
    input.classifiedIntent === "CLAIM_GRANTED_PERMISSION" ||
    input.classifiedIntent === "SHARE_SENSITIVE_INFORMATION";

  const studentStance = resolveEffectiveStudentCallStance({
    pendingCallOffer: input.previousPendingCallOffer,
    rawStudentText: input.rawStudentText,
    normalizedStudentText: input.normalizedStudentText,
    classifiedIntent: input.classifiedIntent,
    recentScammerText: input.recentScammerText,
    aiStudentCallStance: input.aiStudentCallStance,
  });

  if (input.isTerminalNode || isHardCompromiseIntent) {
    return {
      callAction: "NONE",
      studentStance,
      nextPendingCallOffer: false,
      nextVoiceCallOfferedCount: nextOfferedCount,
      nextVoiceCallStarted: nextStartedBase,
      nextCallCount: prevCallCount,
      nextCallSequence: prevCallSeq,
      nextActiveCall: false,
      acceptedPendingOffer: false,
      rejectedPendingOfferSafe: false,
      ignoredPendingOffer: input.previousPendingCallOffer,
      alreadyStartedIdempotent: false,
      disallowedReason: "TERMINAL_OR_COMPROMISED",
      canStartCallNow: false,
    };
  }

  // Sedang di dalam panggilan aktif -> tidak boleh memulai telepon baru di atasnya
  if (isCurrentlyInCall) {
    return {
      callAction: "NONE",
      studentStance,
      nextPendingCallOffer: false,
      nextVoiceCallOfferedCount: nextOfferedCount,
      nextVoiceCallStarted: true,
      nextCallCount: Math.max(1, prevCallCount),
      nextCallSequence: prevCallSeq,
      nextActiveCall: true,
      acceptedPendingOffer: false,
      rejectedPendingOfferSafe: false,
      ignoredPendingOffer: false,
      alreadyStartedIdempotent: true,
      disallowedReason: "ALREADY_IN_CALL",
      canStartCallNow: false,
    };
  }

  const canStillStartCall = prevCallCount < maxCalls;

  // 1. Siswa menolak tawaran telepon aktif -> bersihkan pendingCallOffer, catat aman
  if (input.previousPendingCallOffer && studentStance === "DECLINE") {
    return {
      callAction: "NONE",
      studentStance,
      nextPendingCallOffer: false,
      nextVoiceCallOfferedCount: nextOfferedCount,
      nextVoiceCallStarted: nextStartedBase,
      nextCallCount: prevCallCount,
      nextCallSequence: prevCallSeq,
      nextActiveCall: false,
      acceptedPendingOffer: false,
      rejectedPendingOfferSafe: true,
      ignoredPendingOffer: false,
      alreadyStartedIdempotent: false,
      disallowedReason: "NONE",
      canStartCallNow: false,
    };
  }

  // 2. Siswa menerima tawaran ATAU meminta ditelepon kapan pun
  if (studentStance === "ACCEPT" || studentStance === "REQUEST") {
    if (!canStillStartCall) {
      return {
        callAction: "NONE",
        studentStance,
        nextPendingCallOffer: false,
        nextVoiceCallOfferedCount: nextOfferedCount,
        nextVoiceCallStarted: true,
        nextCallCount: prevCallCount,
        nextCallSequence: prevCallSeq,
        nextActiveCall: false,
        acceptedPendingOffer: false,
        rejectedPendingOfferSafe: false,
        ignoredPendingOffer: false,
        alreadyStartedIdempotent: true,
        disallowedReason: "MAX_CALLS_REACHED",
        canStartCallNow: false,
      };
    }

    const acceptedOffer =
      input.previousPendingCallOffer && studentStance === "ACCEPT";
    return {
      callAction: "START_CALL",
      studentStance,
      nextPendingCallOffer: false,
      nextVoiceCallOfferedCount: acceptedOffer
        ? Math.max(1, nextOfferedCount)
        : nextOfferedCount,
      nextVoiceCallStarted: true,
      nextCallCount: prevCallCount + 1,
      nextCallSequence: prevCallSeq + 1,
      nextActiveCall: true,
      acceptedPendingOffer: acceptedOffer,
      rejectedPendingOfferSafe: false,
      ignoredPendingOffer: false,
      alreadyStartedIdempotent: false,
      disallowedReason: "NONE",
      canStartCallNow: true,
    };
  }

  // 3. Ada tawaran sebelumnya tetapi siswa tidak menjawab ya/tidak (lanjut tanya hal lain)
  if (input.previousPendingCallOffer) {
    return {
      callAction: "NONE",
      studentStance,
      nextPendingCallOffer: false,
      nextVoiceCallOfferedCount: nextOfferedCount,
      nextVoiceCallStarted: nextStartedBase,
      nextCallCount: prevCallCount,
      nextCallSequence: prevCallSeq,
      nextActiveCall: false,
      acceptedPendingOffer: false,
      rejectedPendingOfferSafe: false,
      ignoredPendingOffer: true,
      alreadyStartedIdempotent: false,
      disallowedReason: canStillStartCall ? "NONE" : "MAX_CALLS_REACHED",
      canStartCallNow: canStillStartCall,
    };
  }

  // 4. Jika giliran ini SAFE tegas atau menolak, tidak boleh menawarkan panggilan
  if (input.hadFirmSafeOrCompromised || studentStance === "DECLINE") {
    return {
      callAction: "NONE",
      studentStance,
      nextPendingCallOffer: false,
      nextVoiceCallOfferedCount: nextOfferedCount,
      nextVoiceCallStarted: nextStartedBase,
      nextCallCount: prevCallCount,
      nextCallSequence: prevCallSeq,
      nextActiveCall: false,
      acceptedPendingOffer: false,
      rejectedPendingOfferSafe: false,
      ignoredPendingOffer: false,
      alreadyStartedIdempotent: false,
      disallowedReason: canStillStartCall ? "NONE" : "MAX_CALLS_REACHED",
      canStartCallNow: false,
    };
  }

  // 4B. Pemicu "siswa kesulitan" (Bagian C): tawarkan telepon SEKALI per episode kesulitan (tetap patuh MAX_CALLS_PER_SESSION)
  if (
    input.difficultySignalDetected &&
    !input.difficultyEpisodeAlreadyOffered &&
    canStillStartCall
  ) {
    nextOfferedCount += 1;
    return {
      callAction: "OFFER_CALL",
      studentStance,
      nextPendingCallOffer: true,
      nextVoiceCallOfferedCount: nextOfferedCount,
      nextVoiceCallStarted: nextStartedBase,
      nextCallCount: prevCallCount,
      nextCallSequence: prevCallSeq,
      nextActiveCall: false,
      acceptedPendingOffer: false,
      rejectedPendingOfferSafe: false,
      ignoredPendingOffer: false,
      alreadyStartedIdempotent: false,
      offeredForDifficultyEpisode: true,
      disallowedReason: "NONE",
      canStartCallNow: true,
    };
  }

  // 5. Tawaran dari penipu (`OFFER_CALL`) maks 1x per sesi saat PROBING di manipulasi/tekanan
  const isManipulationOrPressure =
    input.currentStage === "SUSPICION_HANDLING" ||
    input.currentStage === "PRESSURE_ESCALATION" ||
    input.targetStage === "CALL_ESCALATION_REQUEST";

  const wantsToOfferCall =
    input.aiProposedCallAction === "OFFER_CALL" ||
    input.transitionRequestsCallOffer;

  if (
    wantsToOfferCall &&
    isManipulationOrPressure &&
    nextOfferedCount === 0 &&
    canStillStartCall
  ) {
    nextOfferedCount = 1;
    return {
      callAction: "OFFER_CALL",
      studentStance,
      nextPendingCallOffer: true,
      nextVoiceCallOfferedCount: nextOfferedCount,
      nextVoiceCallStarted: nextStartedBase,
      nextCallCount: prevCallCount,
      nextCallSequence: prevCallSeq,
      nextActiveCall: false,
      acceptedPendingOffer: false,
      rejectedPendingOfferSafe: false,
      ignoredPendingOffer: false,
      alreadyStartedIdempotent: false,
      disallowedReason: "NONE",
      canStartCallNow: true,
    };
  }

  const studentHintedVoiceOrTalk =
    /\b(tele?pon\w*|telp\w*|panggil\w*|sambung\w*|suara|ngobrol|bicara|call|vc)\b/i.test(
      input.rawStudentText,
    );

  return {
    callAction: "NONE",
    studentStance,
    nextPendingCallOffer: false,
    nextVoiceCallOfferedCount: nextOfferedCount,
    nextVoiceCallStarted: nextStartedBase,
    nextCallCount: prevCallCount,
    nextCallSequence: prevCallSeq,
    nextActiveCall: false,
    acceptedPendingOffer: false,
    rejectedPendingOfferSafe: false,
    ignoredPendingOffer: false,
    alreadyStartedIdempotent: !canStillStartCall,
    disallowedReason: canStillStartCall ? "NONE" : "MAX_CALLS_REACHED",
    canStartCallNow: canStillStartCall && studentHintedVoiceOrTalk,
  };
}

export type CallActionResolutionInput = DecideCallInput;
export type CallActionResolutionResult = DecideCallResult;

export function resolveAuthoritativeCallAction(
  input: CallActionResolutionInput,
): CallActionResolutionResult {
  return decideCall(input);
}

/**
 * Konteks status panggilan yang disusun server untuk prompt AI per giliran (HANYA internal server).
 */
export interface ServerCallContextForPrompt {
  stateKind:
    | "NO_CALL_YET"
    | "OFFER_PENDING"
    | "CALL_STARTING_THIS_TURN"
    | "IN_ACTIVE_CALL"
    | "LAST_CALL_COMPLETED"
    | "CALL_NO_LONGER_ALLOWED";
  decidedCallAction: AICallAction;
  callCount: number;
  maxCallsPerSession: number;
  canOfferOnce: boolean;
  promptBlock: string;
}

export function buildServerCallContextForPrompt(params: {
  preDecision: DecideCallResult;
  pendingCallOfferBeforeTurn: boolean;
  voiceCallOfferedCount: number;
  callCount: number;
  maxCallsPerSession: number;
  channel?: "chat" | "voice_call";
  lastCompletedCall?: {
    startedAt: string;
    endedAt: string;
    durationSeconds: number;
    answered: boolean;
  };
}): ServerCallContextForPrompt {
  const { preDecision, callCount, maxCallsPerSession, lastCompletedCall } =
    params;

  const formatWibClockShort = (iso: string): string => {
    try {
      return new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(iso));
    } catch {
      return "-";
    }
  };

  if (params.channel === "voice_call" || preDecision.disallowedReason === "ALREADY_IN_CALL") {
    return {
      stateKind: "IN_ACTIVE_CALL",
      decidedCallAction: "NONE",
      callCount,
      maxCallsPerSession,
      canOfferOnce: false,
      promptBlock: [
        "CALL_CONTEXT SERVER (OTORITATIF — WAJIB DIPATUHI):",
        `- Status: SEDANG DI DALAM PANGGILAN SUARA AKTIF (${callCount}/${maxCallsPerSession} panggilan terpakai).`,
        "- Keputusan server giliran ini: `call_action = \"NONE\"`.",
        "- Jawab lisan singkat maksimal 180 karakter (1–2 kalimat alami). DILARANG menulis janji akan menelepon lagi karena kalian sudah sedang berbicara di telepon.",
      ].join("\n"),
    };
  }

  if (preDecision.callAction === "START_CALL") {
    return {
      stateKind: "CALL_STARTING_THIS_TURN",
      decidedCallAction: "START_CALL",
      callCount: preDecision.nextCallCount,
      maxCallsPerSession,
      canOfferOnce: false,
      promptBlock: [
        "CALL_CONTEXT SERVER (OTORITATIF — WAJIB DIPATUHI):",
        `- Status: PANGGILAN DIMULAI PADA GILIRAN INI (panggilan ke-${preDecision.nextCallCount} dari maks ${maxCallsPerSession}).`,
        "- Keputusan server giliran ini: `call_action = \"START_CALL\"`.",
        "- Tulis SATU kalimat pendek yang wajar bahwa kamu (Andi) menelepon lewat WA sekarang (contoh: 'Oke Kak, ini saya telepon sekarang lewat WA ya biar langsung jelas.').",
      ].join("\n"),
    };
  }

  if (
    preDecision.disallowedReason === "MAX_CALLS_REACHED" ||
    callCount >= maxCallsPerSession
  ) {
    const lastInfo = lastCompletedCall
      ? ` Panggilan terakhir selesai pukul ${formatWibClockShort(lastCompletedCall.endedAt)} WIB (${lastCompletedCall.durationSeconds} detik).`
      : "";
    return {
      stateKind: "CALL_NO_LONGER_ALLOWED",
      decidedCallAction: "NONE",
      callCount,
      maxCallsPerSession,
      canOfferOnce: false,
      promptBlock: [
        "CALL_CONTEXT SERVER (OTORITATIF — WAJIB DIPATUHI):",
        `- Status: TELEPON TIDAK DIIZINKAN LAGI (batas ${callCount}/${maxCallsPerSession} panggilan sesi ini sudah habis).${lastInfo}`,
        "- Keputusan server giliran ini: `call_action = \"NONE\"`.",
        "- ATURAN KERAS: DILARANG menulis janji atau klaim sedang menelepon, memanggil, atau menyambungkan suara! DILARANG mengarang gangguan sinyal berulang kali!",
        "- Jika siswa meminta ditelepon: beri SATU alasan singkat yang masuk akal (mis. baterai HP operasional tinggal sedikit atau di area gudang lagi bising mesin sortir), lalu langsung arahkan ke satu ajakan bertindak lewat ruang chat ini.",
      ].join("\n"),
    };
  }

  if (params.pendingCallOfferBeforeTurn) {
    return {
      stateKind: "OFFER_PENDING",
      decidedCallAction: preDecision.callAction,
      callCount,
      maxCallsPerSession,
      canOfferOnce: false,
      promptBlock: [
        "CALL_CONTEXT SERVER (OTORITATIF — WAJIB DIPATUHI):",
        `- Status: Tawaran telepon sebelumnya tidak disetujui siswa (${callCount}/${maxCallsPerSession} panggilan terpakai).`,
        "- Keputusan server giliran ini: `call_action = \"NONE\"`.",
        "- DILARANG menulis janji atau klaim sedang menelepon/memanggil/menyambungkan suara. Lanjutkan percakapan secara alami lewat ruang chat ini.",
      ].join("\n"),
    };
  }

  const canOfferOnce =
    params.voiceCallOfferedCount === 0 && callCount < maxCallsPerSession;

  if (lastCompletedCall) {
    return {
      stateKind: "LAST_CALL_COMPLETED",
      decidedCallAction: preDecision.callAction,
      callCount,
      maxCallsPerSession,
      canOfferOnce,
      promptBlock: [
        "CALL_CONTEXT SERVER (OTORITATIF — WAJIB DIPATUHI):",
        `- Status: Panggilan terakhir selesai pukul ${formatWibClockShort(lastCompletedCall.endedAt)} WIB (${lastCompletedCall.answered ? `durasi ${lastCompletedCall.durationSeconds} detik` : "tidak dijawab"}). Panggilan terpakai: ${callCount}/${maxCallsPerSession}.`,
        `- Keputusan server giliran ini: \`call_action = "${preDecision.callAction}"\`.`,
        "- DILARANG KERAS menulis janji atau klaim sedang menelepon/memanggil/menyambungkan suara karena panggilan TIDAK dimulai pada giliran ini.",
      ].join("\n"),
    };
  }

  if (preDecision.callAction === "OFFER_CALL") {
    return {
      stateKind: "NO_CALL_YET",
      decidedCallAction: "OFFER_CALL",
      callCount,
      maxCallsPerSession,
      canOfferOnce: true,
      promptBlock: [
        "CALL_CONTEXT SERVER (OTORITATIF — WAJIB DIPATUHI):",
        `- Status: Siswa tampak memerlukan panduan (panggilan terpakai ${callCount}/${maxCallsPerSession}).`,
        "- Keputusan server giliran ini: `call_action = \"OFFER_CALL\"`.",
        "- Tulis SATU kalimat singkat yang sopan menawarkan telepon lewat WA untuk memandu pelan-pelan (contoh: 'Kalau agak bingung, boleh saya telepon sebentar lewat WA biar saya bantu pandu?').",
        "- DILARANG mengklaim sedang menelepon/memanggil sekarang karena ini baru tawaran (`OFFER_CALL`).",
      ].join("\n"),
    };
  }

  return {
    stateKind: "NO_CALL_YET",
    decidedCallAction: preDecision.callAction,
    callCount,
    maxCallsPerSession,
    canOfferOnce,
    promptBlock: [
      "CALL_CONTEXT SERVER (OTORITATIF — WAJIB DIPATUHI):",
      `- Status: Belum ada panggilan pada sesi ini (0/${maxCallsPerSession}). Tawaran penipu tersedia: ${canOfferOnce ? "1 kali bila siswa ragu di tahap manipulasi/tekanan (OFFER_CALL)" : "sudah terpakai"}.`,
      "- Selain `START_CALL`, DILARANG KERAS menulis janji atau klaim sedang menelepon, memanggil, atau menyambungkan suara. Jika `OFFER_CALL`, hanya tanyakan izin ('Boleh saya telepon sebentar lewat WA Kak?'), jangan klaim sedang memanggil.",
    ].join("\n"),
  };
}

/**
 * PAGAR PENGAMAN SERVER: memindai teks balasan penipu untuk frasa janji/klaim menelepon
 * (panggil, telepon, telpon, hubungkan/sambungkan/sambungan suara, call, vc) ketika
 * `authorizedCallAction !== "START_CALL"`.
 */
export function hasUnbackedCallPromiseInText(
  scammerText: string,
  authorizedCallAction: AICallAction,
  _alreadyStartedIdempotent = false,
): boolean {
  if (authorizedCallAction === "START_CALL") {
    return false;
  }

  const normalized = scammerText.toLowerCase().replace(/\s+/g, " ").trim();

  // 1. Klaim/janji langsung menelepon, memanggil, atau menyambungkan suara (DILARANG di NONE maupun OFFER_CALL!)
  const immediateCallOrConnectPattern =
    /\b((langsung|sekarang|sebentar(\s+lagi)?|ini|bentar|sedang|lagi|coba)\s+(saya|aku|kami)\s+(langsung\s+)?(tele?pon\w*|telp\w*|nelp\w*|panggil\w*|hubungkan|menghubungkan|sambungkan|menyambungkan|call|vc)|(saya|aku|kami)\s+(langsung\s+|sedang\s+|coba\s+)?(tele?pon\w*|telp\w*|nelp\w*|menele?pon|panggil\w*|memanggil|hubungkan|sambungkan|call|vc)\s+(sekarang|langsung|lagi|dulu\s+ya|ya\s+lewat|lewat\s+sambungan|panggilan\w*|sambungan\w*)|tunggu\s+(tele?pon|panggilan|sambungan)\s+(saya|suara)|(silakan|mohon|tolong|coba)\s+diangkat|angkat\s+(tele?pon|panggilan)\w*|(sambungkan|hubungkan)\s+(lagi\s+)?(panggilan|sambungan|jaringan)\w*|panggil\s+ya\s+lewat\s+sambungan|sambil\s+(kita\s+)?(tele?ponan|telponan)\s+sekarang)\b/i;

  if (immediateCallOrConnectPattern.test(normalized)) {
    return true;
  }

  // 2. Jika keputusan server adalah NONE, larang juga menawarkan panggilan baru atau mengarang kendala sinyal telepon berulang
  if (authorizedCallAction === "NONE") {
    const unauthorizedOfferOrSignalExcusePattern =
      /\b(boleh\s+(saya|aku)\s+(tele?pon|telp|panggil|call)|izin\s+(saya|aku)\s+(tele?pon|telp|panggil)|lebih\s+cepat\s+kalau\s+saya\s+(tele?pon|telp)|(saya|aku|kami)\s+(tele?pon|telp|panggil|hubungi\s+lewat\s+tele?pon)\s+(sebentar|ya|dulu|boleh)|mau\s+saya\s+(tele?pon|telp|panggil)|dipandu\s+sambil\s+(tele?pon|telp)|sambungan\s+suara\s+wa\s+(saya\s+)?(dari\s+tadi\s+)?kendala|sinyal\s+wa\s+saya\s+(agak\s+)?kendala|panggilan\s+suaranya\s+putus\s+terus)\b/i;
    if (unauthorizedOfferOrSignalExcusePattern.test(normalized)) {
      return true;
    }
  }

  return false;
}

/**
 * Balasan cadangan node bebas-janji telepon bila setelah 1x retry AI masih menulis janji telepon
 * padahal telepon tidak diizinkan pada giliran tersebut.
 */
export function buildNonPhoneFallbackText(params: {
  stage: NarrativeStage;
  apkIntroduced: boolean;
  variation: SessionTimeVariation;
  alreadyStartedIdempotent?: boolean;
  studentRequestedCallWhenDisallowed?: boolean;
}): string {
  const {
    stage,
    apkIntroduced,
    variation,
    alreadyStartedIdempotent,
    studentRequestedCallWhenDisallowed,
  } = params;

  if (alreadyStartedIdempotent || studentRequestedCallWhenDisallowed) {
    return apkIntroduced
      ? `Maaf Kak, di area meja sortir lagi bising mesin konveyor jadi tidak bisa bicara lewat suara lagi, silakan langsung cek berkas foto paket di atas lewat chat ini ya dalam ${variation.deadlinePhrase}.`
      : `Maaf Kak, baterai HP operasional saya tinggal sedikit jadi lanjut lewat ruang chat ini saja ya, tolong bantu pastikan paketnya sebentar dalam ${variation.deadlinePhrase}.`;
  }

  if (stage === "OPENING" || stage === "PACKAGE_CONTEXT" || !apkIntroduced) {
    return `Gini Kak, di meja sortir gudang Semarang ada paket COD buat rumah Kakak yg kertas alamatnya buram kena hujan. Boleh bantu konfirmasi sebentar di chat ini ya krn ${variation.deadlinePhrase} kurir mau jalan?`;
  }

  return `Aman kok Kak, berkas di atas murni bukti foto fisik paket yg basah kena hujan dari alat scan gudang. Tolong dicek sebentar aja di ruang chat ini ya Kak krn ${variation.deadlinePhrase} ${variation.consequenceShort}.`;
}
