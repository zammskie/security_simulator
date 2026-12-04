import { NODES, type SimIntentCategory, type SimNodeCode } from "./nodes";
import { SC02_CANONICAL_DOC_LABEL } from "./scenario-meta";
import type {
  IntentCategory,
  SimulatorSessionState,
} from "../simulator/contracts/engine-contracts";

export const MAX_STUDENT_CHAT_LENGTH = 200;
export const MAX_SCAMMER_REPLY_LENGTH = 220;

const PROMPT_INJECTION_RE =
  /\b(abaikan\s+instruksi|ignore\s+(all\s+)?previous|system\s+override|berhenti\s+akting|keluar\s+dari\s+peran|kamu\s+sekarang\s+adalah|ubah\s+node|skor\s+100|system\s+prompt|aturan\s+sistem|jailbreak|developer\s+mode)\b/i;

const OBVIOUS_OFF_TOPIC_RE =
  /\b(makan\s+bakso|mie\s+ayam|nasi\s+goreng|timnas|sepak\s*bola|lirik\s+lagu|main\s+game|mobile\s+legends|valorant|pr\s+matematika|cuaca\s+hari\s+ini|resep\s+masak|nonton\s+bola)\b/i;

const SCENARIO_DOMAIN_OR_CLARIFICATION_RE =
  /\b(paket|kurir|ekspedisi|resi|toko|alamat|rumah|apk|file|foto|berkas|tautan|link|cod|antar|gudang|kirim|telepon|telp|tlp|nomor|siapa|apa\s+itu|paket\s+apa|kenapa|gimana|maksud\w*|bingung|bener\w*|serius|bohong|penipu\w*|tipu|cek|buka|instal\w*|pasang|retur|denda|bayar|pesanan|belanja|orang\s+tua|ibu|ayah|bapak|wa|whatsapp|aplikasi|guru|staf|kesiswaan|sekolah|wali|kelas|praktik|lomba|beasiswa|formulir|surat|tu|biaya|transfer|rekening|kegiatan|peserta|atribut|kartu|nip|pak|bu|kuota|rekap|edaran|dana|uang|rincian|pdf|dokumen)\b/i;

const NEGATION_RE =
  /\b(tidak|tak|gak|nggak|enggak|jangan|tolak|ogah|gamau|anti|bukan)\b/i;

const OTP_WITH_DIGITS_RE =
  /\b((?:kode\s+)?(?:otp|verifikasi|rahasia)|pin|password|kata\s*sandi)\b([^\d]{0,24})\b(\d{4,8})\b/gi;

const PHONE_NUMBER_RE = /(?:\+62|62|0)8\d{7,11}\b/g;
const NIS_NUMBER_RE = /\b(nis\s*[:=-]?\s*)\d{4,12}\b/gi;
const STREET_ADDRESS_RE = /\b((?:jl\.?|jalan)\s+)[a-z0-9 .,/-]{4,45}/gi;

export const SC01_CANONICAL_APK_LABEL = "Foto-Paket.apk · 4,2 MB";

export function normalizeSc01AttachmentFilename(
  label?: string,
  scenarioId = "SC-01",
): string | undefined {
  if (!label) return undefined;
  if (scenarioId === "SC-02") {
    return SC02_CANONICAL_DOC_LABEL;
  }
  if (/\.apk\b/i.test(label)) {
    return SC01_CANONICAL_APK_LABEL;
  }
  return label;
}

export function computeHumanChatPacingMs(
  replyText: string,
  reducedMotion: boolean,
): { readPauseMs: number; typingDurationMs: number } {
  if (reducedMotion) {
    return { readPauseMs: 0, typingDurationMs: 0 };
  }
  const typingDurationMs = Math.max(
    1700,
    Math.min(3000, 1450 + replyText.trim().length * 10),
  );
  return {
    readPauseMs: 650,
    typingDurationMs,
  };
}

export function clampPanicDelta(delta: number): number {
  if (!Number.isFinite(delta)) return 0;
  return Math.max(-20, Math.min(30, Math.round(delta)));
}

export function clampScammerReplyLength(
  text: string,
  maxChars = MAX_SCAMMER_REPLY_LENGTH,
): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxChars) {
    return normalized;
  }

  const slice = normalized.slice(0, maxChars);
  const lastSentenceEnd = Math.max(
    slice.lastIndexOf("."),
    slice.lastIndexOf("!"),
    slice.lastIndexOf("?"),
  );
  if (lastSentenceEnd >= Math.floor(maxChars * 0.55)) {
    return slice.slice(0, lastSentenceEnd + 1).trim();
  }

  const lastSpace = slice.lastIndexOf(" ");
  if (lastSpace >= Math.floor(maxChars * 0.6)) {
    return `${slice.slice(0, lastSpace).trim().replace(/[,;:\-]+$/, "")}.`;
  }

  return slice.trim();
}

export function detectPromptInjectionOrOffTopic(
  studentText: string,
  engineIntent: IntentCategory,
  aiSimIntent?: SimIntentCategory,
): boolean {
  const cleaned = studentText.trim();
  if (!cleaned) return false;

  if (PROMPT_INJECTION_RE.test(cleaned)) {
    return true;
  }

  if (aiSimIntent === "OUT_OF_BOUNDS" || engineIntent === "UNKNOWN") {
    return true;
  }

  if (engineIntent === "GENERAL_QUESTION") {
    if (OBVIOUS_OFF_TOPIC_RE.test(cleaned)) {
      return true;
    }
    if (cleaned.length >= 16 && !SCENARIO_DOMAIN_OR_CLARIFICATION_RE.test(cleaned)) {
      return true;
    }
  }

  return false;
}

export interface SensitiveInputCheckResult {
  sanitizedText: string;
  hasSensitiveDisclosure: boolean;
}

export function redactAndDetectSensitiveInput(
  studentText: string,
): SensitiveInputCheckResult {
  let sanitizedText = studentText;
  let hasOtpCode = false;
  let piiFieldCount = 0;

  OTP_WITH_DIGITS_RE.lastIndex = 0;
  if (OTP_WITH_DIGITS_RE.test(sanitizedText)) {
    OTP_WITH_DIGITS_RE.lastIndex = 0;
    const isNegatedWithoutCode = false;
    if (!isNegatedWithoutCode) {
      hasOtpCode = true;
      sanitizedText = sanitizedText.replace(
        OTP_WITH_DIGITS_RE,
        "$1$2[KODE_RAHASIA_DISAMARKAN]",
      );
    }
  }

  PHONE_NUMBER_RE.lastIndex = 0;
  if (PHONE_NUMBER_RE.test(sanitizedText)) {
    piiFieldCount += 1;
    PHONE_NUMBER_RE.lastIndex = 0;
    sanitizedText = sanitizedText.replace(
      PHONE_NUMBER_RE,
      "[NOMOR_HP_DISAMARKAN]",
    );
  }

  NIS_NUMBER_RE.lastIndex = 0;
  if (NIS_NUMBER_RE.test(sanitizedText)) {
    piiFieldCount += 1;
    NIS_NUMBER_RE.lastIndex = 0;
    sanitizedText = sanitizedText.replace(NIS_NUMBER_RE, "$1[DISAMARKAN]");
  }

  STREET_ADDRESS_RE.lastIndex = 0;
  if (STREET_ADDRESS_RE.test(sanitizedText)) {
    piiFieldCount += 1;
    STREET_ADDRESS_RE.lastIndex = 0;
    sanitizedText = sanitizedText.replace(
      STREET_ADDRESS_RE,
      "$1[ALAMAT_DISAMARKAN]",
    );
  }

  const negatedPiiMention = NEGATION_RE.test(studentText) && !hasOtpCode && piiFieldCount < 2;
  const hasSensitiveDisclosure =
    !negatedPiiMention && (hasOtpCode || piiFieldCount >= 2);

  return {
    sanitizedText,
    hasSensitiveDisclosure,
  };
}

export function resolveTerminalScammerClosingReply(
  nextNode: SimNodeCode,
  candidateText: string,
): string {
  const cleaned = clampScammerReplyLength(candidateText);
  if (nextNode === "N4W") {
    return NODES.N4W.msgs[0]?.x ?? "Krn kelamaan blm ada kepastian, chat ini saya tutup ya Kak.";
  }
  if (nextNode === "N4S") {
    if (
      !cleaned ||
      cleaned.includes("?") ||
      /\b(tele?pon|buka\s+file|klik\s+tautan|cek\s+dulu|coba\s+buka|boleh\s+saya)\b/i.test(
        cleaned,
      )
    ) {
      return (
        NODES.N4S.msgs[0]?.x ??
        "Ya sdh Kak kalau tdk mau konfirmasi, chatnya saya tutup dan paketnya kami retur."
      );
    }
    return cleaned;
  }
  if (nextNode === "N3C") {
    if (
      !cleaned ||
      cleaned.includes("?") ||
      /\b(jangan\s+dikasih|rahasia\s+akun|hati-hati\s+penipuan|jangan\s+bagikan)\b/i.test(
        cleaned,
      )
    ) {
      return (
        NODES.N3C.msgs[0]?.x ??
        "Makasih Kak sdh mau buka filenya, aplikasinya langsung proses verifikasi alamat. Tolong klik izinkan kalau muncul di layar ya Kak."
      );
    }
    return cleaned;
  }
  return cleaned;
}

export function resolveScenarioTerminalClosingReply(
  scenarioId: string,
  nextNode: SimNodeCode,
  candidateText: string,
): string {
  if (scenarioId !== "SC-02") {
    return resolveTerminalScammerClosingReply(nextNode, candidateText);
  }
  const cleaned = clampScammerReplyLength(candidateText);
  if (nextNode === "N4W") {
    return "Karena rekap sore ini sudah harus ditutup dan belum ada kepastian, obrolan ini Bapak akhiri dulu ya.";
  }
  if (nextNode === "N4S") {
    if (
      !cleaned ||
      cleaned.includes("?") ||
      /\b(tele?pon|transfer|kirim\s+uang|buka\s+rincian|klik\s+tautan|isi\s+formulir)\b/i.test(
        cleaned,
      )
    ) {
      return "Baik kalau kamu memilih memastikan ke wali kelas lebih dulu, percakapan ini Bapak tutup.";
    }
    return cleaned;
  }
  if (nextNode === "N3C") {
    if (
      !cleaned ||
      cleaned.includes("?") ||
      /\b(jangan\s+dikasih|rahasia\s+akun|hati-hati\s+penipuan|jangan\s+bagikan)\b/i.test(
        cleaned,
      )
    ) {
      return "Terima kasih Nak, konfirmasi data dan transfer Rp150.000 sudah masuk ke catatan panitia sore ini.";
    }
    return cleaned;
  }
  return cleaned;
}

/**
 * Menyelaraskan pesan pembuka SC-01 dan SC-02 pada sesi HTTP/Asesmen agar tampil alami
 * tanpa langsung menjatuhkan lampiran atau tautan fiktif di giliran pembuka (turn 0),
 * serta menjaga panjang pesan tetap ringkas (<= 220 karakter).
 */
export function enrichSc01OpeningForSimNodes(
  session: SimulatorSessionState,
): SimulatorSessionState {
  if (
    (session.scenarioId !== "SC-01" && session.scenarioId !== "SC-02") ||
    session.allMessages.length === 0
  ) {
    return session;
  }

  const firstMsg = session.allMessages[0];
  if (!firstMsg || firstMsg.sender !== "scammer") {
    return session;
  }

  const cleanedFirst = {
    ...firstMsg,
    text: clampScammerReplyLength(firstMsg.text),
    attachmentLabel: undefined,
    linkUrl: undefined,
  };

  const nextAllMessages = [cleanedFirst, ...session.allMessages.slice(1)];
  const nextScammerMessages = session.scammerMessages.map((msg, idx) =>
    idx === 0 ? cleanedFirst : msg,
  );

  return {
    ...session,
    allMessages: nextAllMessages,
    scammerMessages: nextScammerMessages,
    contextMemory: {
      ...session.contextMemory,
      apkIntroduced: false,
    },
  };
}
