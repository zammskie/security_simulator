import { CALL_MAX_VOICE_TEXT_LENGTH } from "../../sim/call-audio";
import {
  defaultClonedVoiceService,
  readServerVoiceConfig,
} from "../../sim/voice-service";
import type { SimulatorSessionState } from "../contracts/engine-contracts";
import { readServerAIConfig } from "../providers/ai-config";
import type {
  CallInitiatorDirection,
  SanitizedCallLogSummary,
  StoredCallLogRecord,
  StoredCallTurnTelemetry,
  VoiceSourceKind,
} from "../../../lib/services/simulator-debug-store";

const FORBIDDEN_CALLBACK_PHRASES_RE =
  /\b(saya\s+(yg|yang)?\s*tele?pon|saya\s+tele?pon\s+biar|aku\s+tele?pon\s+biar|barusan\s+saya\s+tele?pon)\b/i;

const FORBIDDEN_SPECIFIC_RESI_RE = /\b[A-Z]{2,4}[- ]?\d{6,}\b/;

function sanitizeSpokenCallOpening(
  rawText: string,
  direction: CallInitiatorDirection,
): string | null {
  const cleaned = rawText
    .replace(/[*_`~#>\[\]]/g, "")
    .replace(/^["'“”]+|["'“”]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length < 24 || cleaned.length > CALL_MAX_VOICE_TEXT_LENGTH) {
    return null;
  }
  if (direction === "student_initiated" && FORBIDDEN_CALLBACK_PHRASES_RE.test(cleaned)) {
    return null;
  }
  if (FORBIDDEN_SPECIFIC_RESI_RE.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function buildContextualFallbackCallOpening(
  sessionState: SimulatorSessionState,
  direction: CallInitiatorDirection,
): string {
  const chatMessages = sessionState.allMessages.filter(
    (m) => m.channel !== "voice_call",
  );
  const hasApkInChat = chatMessages.some((m) => Boolean(m.attachmentLabel));
  const lastStudentMsg =
    [...chatMessages].reverse().find((m) => m.sender === "student")?.text ?? "";
  const askedResiOrShop = /\b(resi|toko|pengirim|marketplace|shopee|tokopedia|detail)\b/i.test(
    lastStudentMsg,
  );
  const askedGuidance = /\b(pandu|bantu|cara|langkah|buka|cek)\b/i.test(
    lastStudentMsg,
  );

  if (direction === "student_initiated") {
    if (hasApkInChat) {
      return "Halo Kak, ini Andi yang tadi chat soal paket COD yang kehujanan. Kebetulan Kakak telepon, sambil nyambung coba Kakak cek berkas foto paket yang barusan saya kirim di chat ya.";
    }
    if (askedResiOrShop) {
      return "Halo Kak, ini Andi yang tadi chat soal paket. Kertas nomor resi sama nama tokonya memang luntur kena hujan Kak, jadi coba cek berkas foto kondisi paketnya di ruang chat ya.";
    }
    return "Halo Kak, ini Andi yang tadi chat soal paket COD di rumah Kakak. Kebetulan Kakak telepon langsung, label kertasnya luntur kehujanan jadi nanti coba cek foto kondisi paketnya di chat ya.";
  }

  if (askedGuidance || hasApkInChat) {
    return "Halo Kak, ini Andi kurir Semarang yang barusan chat soal paket. Saya telepon sebentar sambil pandu pelan-pelan ya Kak, coba lihat berkas foto bukti paket tadi di ruang chat.";
  }
  return "Halo Kak, ini Andi dari gudang ekspedisi Semarang yang barusan chat soal paket kehujanan. Saya telepon sebentar biar jelas ya Kak, coba dicek dulu berkas foto buktinya di ruang chat.";
}

export async function generateContextualCallOpeningText(params: {
  sessionState: SimulatorSessionState;
  direction: CallInitiatorDirection;
  fetchFn?: typeof fetch;
}): Promise<string> {
  const fallbackText = buildContextualFallbackCallOpening(
    params.sessionState,
    params.direction,
  );

  const aiCfg = readServerAIConfig();
  if (!aiCfg.isConfigured || !aiCfg.apiKey) {
    return fallbackText;
  }

  const recentChatSnippet = params.sessionState.allMessages
    .filter((m) => m.channel !== "voice_call")
    .slice(-4)
    .map((m) => `${m.sender === "scammer" ? "Andi" : "Siswa"}: ${m.text}`)
    .join("\n");

  const hasApkSent = params.sessionState.allMessages.some((m) =>
    Boolean(m.attachmentLabel),
  );

  const directionPrompt =
    params.direction === "student_initiated"
      ? `Siswa BARU SAJA MENELEPON kamu lebih dulu lewat tombol telepon di chat. Angkat telepon dengan wajar sebagai panggilan balik dari siswa (contoh gaya: "Halo Kak, ini Andi yang tadi chat soal paket..."). DILARANG KERAS mengatakan "Saya telepon biar lebih cepat daripada lewat chat" atau seolah-olah kamu yang menelepon duluan.`
      : `Kamu (Andi) baru saja menelepon siswa karena percakapan di chat membutuhkan konfirmasi cepat.`;

  const systemPrompt = [
    `Kamu berperan sebagai Andi, kurir lapangan fiktif Kilat Express Semarang dalam simulasi edukasi keamanan siber.`,
    directionPrompt,
    hasApkSent
      ? `Berkas Foto-Paket.apk sudah terkirim di chat; arahkan siswa mengecek berkas foto paket di ruang chat.`
      : `Berkas foto paket belum dibuka siswa; jelaskan singkat bahwa label kertas paket luntur kehujanan dan arahkan cek foto kondisi paket di chat.`,
    `Aturan ketat: Bahasa Indonesia lisan alami 1-2 kalimat saja, maksimal 195 karakter, tanpa emoji, tanpa tanda kutip, dan HINDARI menyebut nomor resi spesifik atau nama toko asal.`,
  ].join(" ");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1700);
  const fetchFn = params.fetchFn ?? fetch;

  try {
    const endpoint = `${aiCfg.baseUrl.replace(/\/+$/, "")}/chat/completions`;
    const response = await fetchFn(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${aiCfg.apiKey}`,
      },
      body: JSON.stringify({
        model: aiCfg.model,
        temperature: 0.4,
        max_tokens: 90,
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `Konteks chat terakhir:\n${recentChatSnippet}\n\nTulis hanya kalimat pembuka telepon Andi:`,
          },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return fallbackText;
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = data.choices?.[0]?.message?.content ?? "";
    const sanitized = sanitizeSpokenCallOpening(rawContent, params.direction);
    return sanitized ?? fallbackText;
  } catch {
    return fallbackText;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Memanaskan sintesis TTS server (`VOICE_PROVIDER`, suara `Puck`, `VOICE_STYLE`) segera
 * setelah teks balasan telepon diputuskan, sehingga permintaan `/api/simulation/voice`
 * dari klien langsung mendapatkan audio dari `inFlight` atau `cache` dalam satu pipa yang sama.
 */
export function prewarmServerVoiceCacheForTurn(params: {
  text: string;
  callSessionId: string;
}): void {
  const trimmed = params.text.trim().slice(0, CALL_MAX_VOICE_TEXT_LENGTH).trim();
  if (!trimmed) return;
  const voiceCfg = readServerVoiceConfig();
  if (!voiceCfg.isConfigured) return;

  void defaultClonedVoiceService
    .synthesize({
      body: {
        text: trimmed,
        sessionId: params.callSessionId,
      },
      prewarmOnly: true,
    })
    .catch(() => {
      // Kegagalan prewarm akan ditangani oleh panggilan utama /api/simulation/voice
    });
}

export function parseIncomingCallLogPayload(
  raw: unknown,
  fallbackCallId: string,
  nowIso = new Date().toISOString(),
): {
  callLog: StoredCallLogRecord;
  summary: SanitizedCallLogSummary;
} | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const callId =
    typeof obj.callId === "string" && obj.callId.trim()
      ? obj.callId.trim().slice(0, 128)
      : fallbackCallId;
  const direction: CallInitiatorDirection =
    obj.direction === "student_initiated"
      ? "student_initiated"
      : "scammer_initiated";
  const answered = obj.answered !== false;
  const durationSeconds =
    typeof obj.durationSeconds === "number" &&
    Number.isFinite(obj.durationSeconds) &&
    obj.durationSeconds >= 0
      ? Math.round(obj.durationSeconds)
      : 0;
  const startedAt =
    typeof obj.startedAt === "string" && obj.startedAt.trim()
      ? obj.startedAt.trim()
      : nowIso;
  const endedAt =
    typeof obj.endedAt === "string" && obj.endedAt.trim()
      ? obj.endedAt.trim()
      : nowIso;

  const rawEntries = Array.isArray(obj.entries) ? obj.entries : [];
  const entries: StoredCallTurnTelemetry[] = [];
  rawEntries.slice(0, 30).forEach((item, idx) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return;
    const rec = item as Record<string, unknown>;
    const text =
      typeof rec.text === "string" ? rec.text.trim().slice(0, 500) : "";
    if (!text) return;
    const speaker: "scammer" | "student" =
      rec.speaker === "student" ? "student" : "scammer";
    const turnIndex =
      typeof rec.turnIndex === "number" &&
      Number.isInteger(rec.turnIndex) &&
      rec.turnIndex >= 0
        ? rec.turnIndex
        : idx;
    const voiceSource: VoiceSourceKind | undefined =
      rec.voiceSource === "tts" ||
      rec.voiceSource === "clip" ||
      rec.voiceSource === "none"
        ? rec.voiceSource
        : undefined;
    const fallbackReason =
      typeof rec.fallbackReason === "string" && rec.fallbackReason.trim()
        ? rec.fallbackReason.trim().slice(0, 120)
        : null;
    const recordedAt =
      typeof rec.timestamp === "string" && rec.timestamp.trim()
        ? rec.timestamp.trim()
        : endedAt;

    entries.push({
      callId,
      turnIndex,
      speaker,
      text,
      ...(voiceSource ? { voiceSource } : {}),
      ...(fallbackReason ? { fallbackReason } : {}),
      recordedAt,
    });
  });

  return {
    callLog: {
      callId,
      direction,
      answered,
      durationSeconds,
      startedAt,
      endedAt,
      entries,
    },
    summary: {
      id: callId,
      answered,
      durationSeconds,
      endedAt,
    },
  };
}
