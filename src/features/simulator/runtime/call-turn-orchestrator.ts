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

  if (sessionState.scenarioId === "SC-02") {
    if (direction === "student_initiated") {
      if (hasApkInChat) {
        return "Halo, ini dari admin piket bagian kesiswaan yang tadi chat soal daftar praktik X BC 1. Kebetulan kamu telepon, coba sambil dicek lembar rincian peserta di ruang chat ya.";
      }
      return "Halo, ini dari admin piket bagian kesiswaan yang tadi chat soal rekap peserta praktik X BC 1. Kebetulan kamu telepon langsung, datanya harus segera masuk sore ini.";
    }
    if (hasApkInChat) {
      return "Halo, ini dari bagian kesiswaan yang barusan chat soal praktik X BC 1. Kami telepon sebentar biar cepat jelas, coba dicek dulu lembar rinciannya di chat ya.";
    }
    return "Halo, ini dari admin piket bagian kesiswaan yang barusan chat soal rekap peserta praktik kelas X BC 1. Kami telepon sebentar ya karena daftarnya mau dikunci sore ini.";
  }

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
      return "Halo Kak, ini Andi yang tadi chat soal paket COD. Kertas nomor resi sama nama tokonya memang luntur kena hujan waktu bongkar muat tadi Kak, boleh pastikan dulu paketnya?";
    }
    return "Halo Kak, ini Andi yang tadi chat soal paket COD buat rumah Kakak. Kebetulan Kakak telepon langsung, kertas alamatnya luntur kehujanan jadi saya mau pastikan dulu nih Kak.";
  }

  if (askedGuidance && hasApkInChat) {
    return "Halo Kak, ini Andi kurir Semarang yang barusan chat soal paket. Saya telepon sebentar sambil pandu pelan-pelan ya Kak, coba lihat berkas foto bukti paket tadi di ruang chat.";
  }
  if (hasApkInChat) {
    return "Halo Kak, ini Andi dari gudang ekspedisi Semarang yang barusan chat soal paket kehujanan. Saya telepon sebentar biar jelas ya Kak, coba dicek dulu berkas foto buktinya di ruang chat.";
  }
  return "Halo Kak, ini Andi dari gudang ekspedisi Semarang yang barusan chat soal paket COD kehujanan. Saya telepon sebentar biar jelas ya Kak, soalnya kurir pengantar sudah mau jalan.";
}

export function readVoiceReadyTimeoutMs(
  env: NodeJS.ProcessEnv = process.env,
): number {
  const rawReady = Number(env.VOICE_READY_TIMEOUT_MS);
  if (Number.isFinite(rawReady) && rawReady >= 2000 && rawReady <= 25000) {
    return Math.round(rawReady);
  }
  const rawVoiceTimeout = Number(env.VOICE_TIMEOUT_MS);
  if (
    Number.isFinite(rawVoiceTimeout) &&
    rawVoiceTimeout >= 4000 &&
    rawVoiceTimeout <= 25000
  ) {
    return Math.round(rawVoiceTimeout);
  }
  return 15000;
}

export function readCallOpeningAiTimeoutMs(
  env: NodeJS.ProcessEnv = process.env,
): number {
  const raw = Number(env.CALL_OPENING_AI_TIMEOUT_MS);
  if (Number.isFinite(raw) && raw >= 1200 && raw <= 12000) {
    return Math.round(raw);
  }
  return 4500;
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

  const isSC02 = params.sessionState.scenarioId === "SC-02";
  const actorLabel = isSC02 ? "Admin Kesiswaan" : "Andi";
  const recentChatSnippet = params.sessionState.allMessages
    .filter((m) => m.channel !== "voice_call")
    .slice(-5)
    .map((m) => `${m.sender === "scammer" ? actorLabel : "Siswa"}: ${m.text}`)
    .join("\n");

  const hasApkSent = params.sessionState.allMessages.some((m) =>
    Boolean(m.attachmentLabel),
  );

  const directionPrompt = isSC02
    ? params.direction === "student_initiated"
      ? `Siswa BARU SAJA MENELEPON kamu lebih dulu lewat tombol telepon di chat. Angkat telepon dengan wajar sebagai panggilan masuk dari siswa (contoh gaya: "Halo, ini dari admin piket bagian kesiswaan yang tadi chat soal praktik X BC 1..."). DILARANG KERAS mengatakan seolah-olah kamu yang menelepon duluan.`
      : `Kamu (admin piket bagian kesiswaan) baru saja menelepon siswa karena rekap daftar praktik X BC 1 membutuhkan konfirmasi cepat.`
    : params.direction === "student_initiated"
      ? `Siswa BARU SAJA MENELEPON kamu lebih dulu lewat tombol telepon di chat. Angkat telepon dengan wajar sebagai panggilan masuk dari siswa (contoh gaya: "Halo Kak, ini Andi yang tadi chat soal paket..."). DILARANG KERAS mengatakan "Saya telepon biar lebih cepat daripada lewat chat" atau seolah-olah kamu yang menelepon duluan.`
      : `Kamu (Andi) baru saja menelepon siswa karena percakapan di chat membutuhkan konfirmasi cepat.`;

  const systemPrompt = isSC02
    ? [
        `Kamu berperan sebagai penipu fiktif yang mengaku admin piket bagian kesiswaan sekolah dalam simulasi edukasi keamanan siber.`,
        directionPrompt,
        hasApkSent
          ? `Lembar Rincian-Biaya-Peserta.pdf sudah terkirim di chat; arahkan siswa mengecek lembar rincian peserta di ruang chat.`
          : `Belum ada lembar rincian yang dikirim di chat; cukup jelaskan singkat bahwa rekap peserta praktik kelas X BC 1 segera ditutup sore ini dan tanyakan konfirmasinya.`,
        `Aturan ketat: Bahasa Indonesia lisan alami 1-2 kalimat saja, maksimal 195 karakter, tanpa emoji, tanpa tanda kutip, DILARANG menyebut nama guru/staf spesifik, nama wali kelas, atau nomor surat resmi.`,
      ].join(" ")
    : [
        `Kamu berperan sebagai Andi, kurir lapangan fiktif Kilat Express Semarang dalam simulasi edukasi keamanan siber.`,
        directionPrompt,
        hasApkSent
          ? `Berkas Foto-Paket.apk sudah terkirim di chat; arahkan siswa mengecek berkas foto paket di ruang chat.`
          : `Belum ada berkas foto yang dikirim di chat; JANGAN menyuruh cek foto di chat, cukup jelaskan singkat bahwa kertas alamat paket COD luntur kena hujan dan tanyakan konfirmasinya.`,
        `Aturan ketat: Bahasa Indonesia lisan alami 1-2 kalimat saja, maksimal 195 karakter, tanpa emoji, tanpa tanda kutip, dan HINDARI menyebut nomor resi spesifik atau nama toko asal.`,
      ].join(" ");

  const userPrompt = `Konteks chat terakhir:\n${recentChatSnippet}\n\nTulis hanya kalimat pembuka telepon ${actorLabel}:`;

  const timeoutMs = readCallOpeningAiTimeoutMs();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const fetchFn = params.fetchFn ?? fetch;
  const useNativeGemini =
    !params.fetchFn &&
    (aiCfg.provider === "gemini" ||
      aiCfg.apiKey.startsWith("AIza") ||
      aiCfg.apiKey.startsWith("AQ."));

  try {
    if (useNativeGemini) {
      const candidateModels = Array.from(
        new Set(
          [
            aiCfg.model,
            "gemini-3.5-flash-lite",
            "gemini-flash-lite-latest",
            "gemini-2.5-flash-lite",
            "gemini-2.5-flash",
          ].filter(Boolean),
        ),
      );
      for (const modelName of candidateModels) {
        if (controller.signal.aborted) break;
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`;
        const supportsThinkingBudget = /^gemini-2\.5/i.test(modelName);
        const resp = await fetchFn(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": aiCfg.apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 110,
              ...(supportsThinkingBudget
                ? { thinkingConfig: { thinkingBudget: 0 } }
                : {}),
            },
          }),
          signal: controller.signal,
        });
        if (!resp.ok) {
          if (
            resp.status === 400 ||
            resp.status === 404 ||
            resp.status === 429 ||
            resp.status === 503
          ) {
            continue;
          }
          break;
        }
        const data = (await resp.json()) as {
          candidates?: Array<{
            content?: {
              parts?: Array<{ text?: string | null; thought?: boolean }>;
            };
          }>;
        };
        const parts = data.candidates?.[0]?.content?.parts ?? [];
        const text = parts
          .filter((p) => !p.thought)
          .map((p) => p.text ?? "")
          .join("")
          .trim();
        const sanitized = sanitizeSpokenCallOpening(text, params.direction);
        if (sanitized) {
          return sanitized;
        }
      }
      return fallbackText;
    }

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
          { role: "user", content: userPrompt },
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
 * `scenarioId` memastikan skenario dengan profil suara sendiri (SC-02) memanaskan suara yang tepat.
 */
export function prewarmServerVoiceCacheForTurn(params: {
  text: string;
  callSessionId: string;
  scenarioId?: string;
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
      scenarioId: params.scenarioId,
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

    const allAudioFailed = obj.allAudioFailed === true;
    const scammerEntries = entries.filter((e) => e.speaker === "scammer");
    const everyScammerTurnHadNoAudio =
      scammerEntries.length > 0 &&
      scammerEntries.every((e) => e.voiceSource === "none");
    const status: "answered" | "unanswered" | "unconnected" = !answered
      ? "unanswered"
      : allAudioFailed || everyScammerTurnHadNoAudio
        ? "unconnected"
        : "answered";

  return {
    callLog: {
      callId,
      direction,
      answered,
      status,
      durationSeconds,
      startedAt,
      endedAt,
      entries,
    },
    summary: {
      id: callId,
      answered,
      status,
      durationSeconds,
      startedAt,
      endedAt,
    },
  };
}
