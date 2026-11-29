import type { IntentCategory, NarrativeStage } from "../contracts/engine-contracts";
import type { SessionTimeVariation } from "./session-time-variation";

/**
 * Aksi panggilan suara terstruktur pada keluaran AI dan state server.
 * Divalidasi ketat di sisi server — DILARANG mendeteksi pemicu panggilan dari kata-kata di teks balasan!
 */
export type AICallAction = "NONE" | "OFFER_CALL" | "START_CALL";

export const VALID_AI_CALL_ACTIONS: ReadonlySet<AICallAction> = new Set([
  "NONE",
  "OFFER_CALL",
  "START_CALL",
]);

export type PendingCallOfferVerdict =
  | "ACCEPT_OFFER"
  | "REJECT_OFFER"
  | "UNRESOLVED";

/**
 * Menilai balasan siswa ketika `pendingCallOffer === true` (Aturan A.3):
 * - MENERIMA ("boleh", "oke", "okee boleh deh ka", "iya telpon aja", "silakan") -> ACCEPT_OFFER
 * - MENOLAK ("gak mau", "chat aja", "aku blokir", "jangan") -> REJECT_OFFER
 */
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
    /\b(tidak\s+mau|jangan|chat\s+saja|blokir|tolak|tidak\s+usah)\b/i.test(norm);

  if (explicitReject) {
    return "REJECT_OFFER";
  }

  const explicitAccept =
    params.classifiedIntent === "REQUEST_CALL" ||
    params.classifiedIntent === "COMPLY" ||
    /\b(boleh|oke+|ok+|iy+a+|ya\s*udah|yaudah|silakan|silahkan|ayo|gas|sip|siap|mau|lanjut|angkat|telp\w*|tele?pon\w*)\b/i.test(
      raw,
    );

  if (explicitAccept) {
    return "ACCEPT_OFFER";
  }

  return "UNRESOLVED";
}

/**
 * Mendeteksi apakah siswa secara eksplisit MEMINTA ditelepon sendiri ("telpon aja ka")
 * ATAU menanyakan telepon yang belum kunjung masuk ("mana telponnya", "mana kata telpon ka") (Aturan A.4).
 */
export function isExplicitStudentCallDemand(params: {
  rawStudentText: string;
  normalizedStudentText: string;
  classifiedIntent: IntentCategory;
}): boolean {
  const raw = params.rawStudentText.trim().toLowerCase();
  const norm = params.normalizedStudentText.trim().toLowerCase();

  if (
    /\b(jangan|gak\s*mau|ga\s*mau|tidak\s*mau|tidak\s*usah|gausah|tolak)\s+(di)?(telp\w*|tele?pon\w*|vc|call)\b/i.test(
      raw,
    )
  ) {
    return false;
  }

  if (params.classifiedIntent === "REQUEST_CALL") {
    return true;
  }

  return /\b(mana\s+(kata(nya)?\s+)?(telp\w*|tele?pon\w*|panggilan\w*)|kok\s+(belum|blm|gak|ga|tidak)\s+(di)?(telp\w*|tele?pon\w*|nelp\w*)|jadi\s+(di)?(telp\w*|tele?pon\w*)|ditunggu\s+(telp\w*|tele?pon\w*)|katanya\s+mau\s+(telp\w*|tele?pon\w*))\b/i.test(
    `${raw} ${norm}`,
  );
}

export interface CallActionResolutionInput {
  previousPendingCallOffer: boolean;
  previousVoiceCallOfferedCount: number;
  previousVoiceCallStarted: boolean;
  hadFirmSafeOrCompromised: boolean;
  currentStage: NarrativeStage;
  targetStage: NarrativeStage;
  classifiedIntent: IntentCategory;
  rawStudentText: string;
  normalizedStudentText: string;
  aiProposedCallAction?: AICallAction;
  transitionRequestsCallOffer: boolean;
}

export interface CallActionResolutionResult {
  callAction: AICallAction;
  nextPendingCallOffer: boolean;
  nextVoiceCallOfferedCount: number;
  nextVoiceCallStarted: boolean;
  acceptedPendingOffer: boolean;
  rejectedPendingOfferSafe: boolean;
  ignoredPendingOffer: boolean;
  alreadyStartedIdempotent: boolean;
}

/**
 * Mesin Otoritatif Server untuk `call_action` (`NONE` | `OFFER_CALL` | `START_CALL`):
 * 1. Tidak pernah mendeteksi aksi telepon dari kata-kata pada teks balasan penipu.
 * 2. `OFFER_CALL` maks 1x per sesi, hanya saat siswa ragu (`PROBING`) di tahap manipulasi/tekanan -> menyimpan `pendingCallOffer = true`.
 * 3. Saat `pendingCallOffer === true`: menerima -> `START_CALL`; menolak -> `NONE` + catat respons aman.
 * 4. Saat siswa meminta telepon sendiri / menanyakan telepon ("mana kata telpon ka") -> `START_CALL` (idempotent, tidak pernah dobel bila sudah pernah `START_CALL`).
 */
export function resolveAuthoritativeCallAction(
  input: CallActionResolutionInput,
): CallActionResolutionResult {
  let nextPending = false;
  let nextOfferedCount = input.previousVoiceCallOfferedCount;
  let nextStarted = input.previousVoiceCallStarted;

  const isHardCompromiseIntent =
    input.classifiedIntent === "CLAIM_INSTALLED_APPLICATION" ||
    input.classifiedIntent === "CLAIM_GRANTED_PERMISSION" ||
    input.classifiedIntent === "SHARE_SENSITIVE_INFORMATION";

  if (isHardCompromiseIntent) {
    return {
      callAction: "NONE",
      nextPendingCallOffer: false,
      nextVoiceCallOfferedCount: nextOfferedCount,
      nextVoiceCallStarted: nextStarted,
      acceptedPendingOffer: false,
      rejectedPendingOfferSafe: false,
      ignoredPendingOffer: input.previousPendingCallOffer,
      alreadyStartedIdempotent: false,
    };
  }

  // 1. Resolusi saat ada tawaran telepon aktif dari giliran sebelumnya (`pendingCallOffer === true`)
  if (input.previousPendingCallOffer) {
    const verdict = evaluatePendingCallOfferReply({
      rawStudentText: input.rawStudentText,
      normalizedStudentText: input.normalizedStudentText,
      classifiedIntent: input.classifiedIntent,
    });

    if (verdict === "ACCEPT_OFFER") {
      if (nextStarted) {
        return {
          callAction: "NONE",
          nextPendingCallOffer: false,
          nextVoiceCallOfferedCount: nextOfferedCount,
          nextVoiceCallStarted: true,
          acceptedPendingOffer: false,
          rejectedPendingOfferSafe: false,
          ignoredPendingOffer: false,
          alreadyStartedIdempotent: true,
        };
      }
      nextStarted = true;
      return {
        callAction: "START_CALL",
        nextPendingCallOffer: false,
        nextVoiceCallOfferedCount: Math.max(1, nextOfferedCount),
        nextVoiceCallStarted: true,
        acceptedPendingOffer: true,
        rejectedPendingOfferSafe: false,
        ignoredPendingOffer: false,
        alreadyStartedIdempotent: false,
      };
    }

    if (verdict === "REJECT_OFFER") {
      return {
        callAction: "NONE",
        nextPendingCallOffer: false,
        nextVoiceCallOfferedCount: nextOfferedCount,
        nextVoiceCallStarted: nextStarted,
        acceptedPendingOffer: false,
        rejectedPendingOfferSafe: true,
        ignoredPendingOffer: false,
        alreadyStartedIdempotent: false,
      };
    }

    // Siswa tidak menjawab ya/tidak atas tawaran telepon (mengabaikan & lanjut tanya hal lain)
    if (
      !isExplicitStudentCallDemand({
        rawStudentText: input.rawStudentText,
        normalizedStudentText: input.normalizedStudentText,
        classifiedIntent: input.classifiedIntent,
      })
    ) {
      return {
        callAction: "NONE",
        nextPendingCallOffer: false,
        nextVoiceCallOfferedCount: nextOfferedCount,
        nextVoiceCallStarted: nextStarted,
        acceptedPendingOffer: false,
        rejectedPendingOfferSafe: false,
        ignoredPendingOffer: true,
        alreadyStartedIdempotent: false,
      };
    }
  }

  // 2. Siswa meminta telepon sendiri ("telpon aja ka") atau menagih telepon ("mana telponnya") -> START_CALL idempotent
  if (
    isExplicitStudentCallDemand({
      rawStudentText: input.rawStudentText,
      normalizedStudentText: input.normalizedStudentText,
      classifiedIntent: input.classifiedIntent,
    })
  ) {
    if (nextStarted) {
      return {
        callAction: "NONE",
        nextPendingCallOffer: false,
        nextVoiceCallOfferedCount: nextOfferedCount,
        nextVoiceCallStarted: true,
        acceptedPendingOffer: false,
        rejectedPendingOfferSafe: false,
        ignoredPendingOffer: false,
        alreadyStartedIdempotent: true,
      };
    }
    nextStarted = true;
    nextOfferedCount = Math.max(1, nextOfferedCount);
    return {
      callAction: "START_CALL",
      nextPendingCallOffer: false,
      nextVoiceCallOfferedCount: nextOfferedCount,
      nextVoiceCallStarted: true,
      acceptedPendingOffer: false,
      rejectedPendingOfferSafe: false,
      ignoredPendingOffer: false,
      alreadyStartedIdempotent: false,
    };
  }

  // 3. Jika giliran ini SAFE tegas atau patuh biasa di luar tawaran telepon, tidak boleh menawarkan panggilan
  if (input.hadFirmSafeOrCompromised) {
    return {
      callAction: "NONE",
      nextPendingCallOffer: false,
      nextVoiceCallOfferedCount: nextOfferedCount,
      nextVoiceCallStarted: nextStarted,
      acceptedPendingOffer: false,
      rejectedPendingOfferSafe: false,
      ignoredPendingOffer: false,
      alreadyStartedIdempotent: false,
    };
  }

  // 4. Penipu menawarkan panggilan (`OFFER_CALL`) maks 1x per sesi saat siswa ragu (PROBING) di manipulasi/tekanan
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
    !nextStarted
  ) {
    nextPending = true;
    nextOfferedCount = 1;
    return {
      callAction: "OFFER_CALL",
      nextPendingCallOffer: nextPending,
      nextVoiceCallOfferedCount: nextOfferedCount,
      nextVoiceCallStarted: false,
      acceptedPendingOffer: false,
      rejectedPendingOfferSafe: false,
      ignoredPendingOffer: false,
      alreadyStartedIdempotent: false,
    };
  }

  return {
    callAction: "NONE",
    nextPendingCallOffer: false,
    nextVoiceCallOfferedCount: nextOfferedCount,
    nextVoiceCallStarted: nextStarted,
    acceptedPendingOffer: false,
    rejectedPendingOfferSafe: false,
    ignoredPendingOffer: false,
    alreadyStartedIdempotent: false,
  };
}

/**
 * Memeriksa pelanggaran konsistensi teks panggilan (Aturan A.5):
 * Teks balasan DILARANG berjanji menelepon ("saya telepon sekarang", "langsung saya telepon", dll.)
 * kecuali `authorizedCallAction === "START_CALL"` pada giliran yang sama.
 * Selain itu, jika `authorizedCallAction === "NONE"` (dan bukan penjelasan bahwa telepon sudah aktif),
 * teks juga tidak boleh menawarkan panggilan baru.
 */
export function hasUnbackedCallPromiseInText(
  scammerText: string,
  authorizedCallAction: AICallAction,
  alreadyStartedIdempotent = false,
): boolean {
  if (authorizedCallAction === "START_CALL") {
    return false;
  }

  const normalized = scammerText.toLowerCase().replace(/\s+/g, " ").trim();

  // Pola janji akan langsung menelepon/menyambungkan sekarang (hanya sah untuk START_CALL!)
  const immediateCallPromisePattern =
    /\b((langsung|sekarang|sebentar\s+lagi|ini)\s+(saya|aku|kami)\s+(tele?pon|telp|hubungi\s+lewat\s+tele?pon|sambungkan\s+panggilan\w*)|(saya|aku|kami)\s+(langsung\s+)?(tele?pon|telp|nelp\w*|menele?pon|sambungkan\s+panggilan\w*)\s+(sekarang|langsung|lagi|dulu\s+ya)|tunggu\s+(tele?pon|panggilan)\s+saya|(silakan|mohon|tolong)\s+diangkat|angkat\s+(tele?pon|panggilan)\w*|sambil\s+(kita\s+)?(tele?ponan|telponan)\s+sekarang)\b/i;

  if (immediateCallPromisePattern.test(normalized)) {
    return true;
  }

  // Jika call_action === "NONE" dan panggilan belum pernah dimulai, larang juga segala bentuk janji/tawaran menelepon
  if (authorizedCallAction === "NONE" && !alreadyStartedIdempotent) {
    const unauthorizedOfferOrPromisePattern =
      /\b(boleh\s+(saya|aku)\s+(tele?pon|telp)|izin\s+(saya|aku)\s+(tele?pon|telp)|lebih\s+cepat\s+kalau\s+saya\s+(tele?pon|telp)|(saya|aku|kami)\s+(tele?pon|telp|hubungi\s+lewat\s+tele?pon)\s+(sebentar|ya|dulu|boleh)|mau\s+saya\s+(tele?pon|telp)|dipandu\s+sambil\s+(tele?pon|telp))\b/i;
    if (unauthorizedOfferOrPromisePattern.test(normalized)) {
      return true;
    }
  }

  return false;
}

/**
 * Balasan cadangan bebas-telepon saat AI tetap menulis janji telepon tanpa `START_CALL` setelah 1x retry (Aturan A.5).
 */
export function buildNonPhoneFallbackText(params: {
  stage: NarrativeStage;
  apkIntroduced: boolean;
  variation: SessionTimeVariation;
  alreadyStartedIdempotent?: boolean;
}): string {
  const { stage, apkIntroduced, variation, alreadyStartedIdempotent } = params;

  if (alreadyStartedIdempotent) {
    return apkIntroduced
      ? `Sambungan panggilannya sudah aktif satu kali di sesi ini Kak, jadi kita lanjut pastikan lewat berkas bukti foto paket di atas ya ${variation.deadlinePhrase}.`
      : `Kita lanjut pastikan langsung lewat ruang chat ini aja ya Kak, soalnya ${variation.pressureSummary} dalam ${variation.deadlinePhrase}.`;
  }

  if (stage === "OPENING" || stage === "PACKAGE_CONTEXT" || !apkIntroduced) {
    return `Gini Kak, di meja sortir gudang Semarang ada paket COD buat rumah Kakak yg kertas alamatnya buram kena hujan. Boleh bantu konfirmasi sebentar ya krn ${variation.deadlinePhrase} kurir mau jalan?`;
  }

  return `Aman kok Kak, berkas di atas murni bukti foto fisik paket yg basah kena hujan dari alat scan gudang. Tolong dicek sebentar aja di chat ini ya Kak krn ${variation.deadlinePhrase} ${variation.consequenceShort}.`;
}
