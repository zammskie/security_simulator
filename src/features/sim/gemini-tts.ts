/**
 * Modul Gemini Speech Generation (Google AI Studio / Gemini API) & Konverter PCM -> WAV.
 * Berdasarkan dokumentasi resmi `ai.google.dev/gemini-api/docs/speech-generation`:
 * - Bahasa Indonesia didukung dengan kode BCP-47 `id-ID`.
 * - Model aktif: `gemini-3.8-flash-lite-tts` & `gemini-3.8-flash-tts` (dengan fallback `gemini-3.1-flash-tts-preview` / `gemini-2.5-flash-preview-tts`).
 * - Suara pria bawaan (prebuilt voices): `Puck`, `Orus`, `Charon`, `Fenrir`, `Algenib`, `Iapetus`, `Enceladus`.
 * - Keluaran audio berupa `audio/wav` (`RIFF....WAVE`) atau PCM mentah 16-bit 24.000 Hz yang dibungkus ke `audio/wav`.
 */

export const DEFAULT_GEMINI_VOICE_MODEL = "gemini-3.8-flash-lite-tts";

export const GEMINI_FALLBACK_TTS_MODELS: readonly string[] = [
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
  "gemini-2.5-flash-preview-tts",
  "gemini-3.1-flash-tts-preview",
];

const SLOW_LEGACY_PREVIEW_TTS_MODELS: ReadonlySet<string> = new Set([
  "gemini-2.5-flash-preview-tts",
  "gemini-3.1-flash-tts-preview",
]);

interface GeminiTtsRuntimeCache {
  verifiedWorkingModel: string | null;
  unavailableModels: Set<string>;
  quotaExhaustedUntilMs: Map<string, number>;
  slowModelsUntilMs: Map<string, number>;
  modelsRequiringNoLanguageCode: Set<string>;
}

function getGeminiTtsRuntimeCache(): GeminiTtsRuntimeCache {
  const g = globalThis as unknown as {
    __geminiTtsRuntimeCache?: GeminiTtsRuntimeCache;
  };
  if (!g.__geminiTtsRuntimeCache) {
    g.__geminiTtsRuntimeCache = {
      verifiedWorkingModel: null,
      unavailableModels: new Set<string>(),
      quotaExhaustedUntilMs: new Map<string, number>(),
      slowModelsUntilMs: new Map<string, number>(),
      modelsRequiringNoLanguageCode: new Set<string>(),
    };
  }
  if (!g.__geminiTtsRuntimeCache.slowModelsUntilMs) {
    g.__geminiTtsRuntimeCache.slowModelsUntilMs = new Map<string, number>();
  }
  return g.__geminiTtsRuntimeCache;
}

export const DEFAULT_GEMINI_MALE_VOICE = "Puck";

export const DEFAULT_INDONESIAN_VOICE_STYLE =
  "Ucapkan dalam bahasa Indonesia dengan logat orang Indonesia sehari-hari, nada santai, sedikit terburu-buru, seperti petugas gudang yang sedang menelepon.";

export const GEMINI_INDONESIAN_LANGUAGE_CODE = "id-ID";

export const GEMINI_CANDIDATE_MALE_VOICES: ReadonlyArray<{
  name: "Puck" | "Orus" | "Charon" | "Fenrir";
  characteristic: string;
}> = [
  { name: "Puck", characteristic: "Male · Upbeat, nada menengah santai" },
  { name: "Orus", characteristic: "Male · Firm, tegas seperti petugas operasional" },
  { name: "Charon", characteristic: "Male · Informative, nada rendah tenang" },
  { name: "Fenrir", characteristic: "Male · Excitable, ritme cepat & mendesak" },
];

export type GeminiVoiceFetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export function isWavContainer(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12) return false;
  return (
    bytes[0] === 0x52 && // 'R'
    bytes[1] === 0x49 && // 'I'
    bytes[2] === 0x46 && // 'F'
    bytes[3] === 0x46 && // 'F'
    bytes[8] === 0x57 && // 'W'
    bytes[9] === 0x41 && // 'A'
    bytes[10] === 0x56 && // 'V'
    bytes[11] === 0x45 // 'E'
  );
}

export function parsePcmSampleRateFromMime(
  mimeType: string | undefined,
  fallbackHz = 24000,
): number {
  if (!mimeType) return fallbackHz;
  const match = mimeType.match(/rate\s*=\s*(\d+)/i);
  if (!match) return fallbackHz;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed >= 8000 && parsed <= 96000
    ? parsed
    : fallbackHz;
}

/**
 * Membungkus data PCM mentah 16-bit signed little-endian mono menjadi berkas WAV (`RIFF/WAVE`)
 * standar 44-byte header tanpa dependensi eksternal. Jika `rawBytes` sudah berformat WAV,
 * dikembalikan apa adanya.
 */
export function convertGeminiPcmToWav(
  rawBytes: Uint8Array,
  mimeType?: string,
  channels = 1,
  bitsPerSample = 16,
): Uint8Array {
  if (isWavContainer(rawBytes)) {
    return rawBytes;
  }

  const sampleRate = parsePcmSampleRateFromMime(mimeType, 24000);
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const dataLength = rawBytes.byteLength;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataLength, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, "data");
  view.setUint32(40, dataLength, true);

  const out = new Uint8Array(buffer);
  out.set(rawBytes, 44);
  return out;
}

/**
 * Menyusun payload `generateContent` resmi v1beta untuk Gemini TTS:
 * - Keluarga `gemini-3.*`: memperlakukan `contents` sebagai transkrip murni verbatim + `languageCode: "id-ID"` (tanpa field `speechMetadata` yang tidak dikenal v1beta REST).
 * - Keluarga `gemini-2.5-*`: memisahkan arahan `voiceStyle` dari kalimat kutipan agar tidak menambah kata ke dalam teks yang dibaca.
 */
export function buildGeminiTtsRequestBody(params: {
  model: string;
  text: string;
  voiceName: string;
  voiceStyle: string;
  includeLanguageCode?: boolean;
}): Record<string, unknown> {
  const {
    model,
    text,
    voiceName,
    voiceStyle,
    includeLanguageCode = true,
  } = params;

  const trimmedStyle = voiceStyle.trim();
  const isGemini3Model = /^gemini-3\./i.test(model);

  const contentText =
    !isGemini3Model && trimmedStyle
      ? `${trimmedStyle}\n\n"${text}"`
      : text;

  const speechConfig: Record<string, unknown> = {
    voiceConfig: {
      prebuiltVoiceConfig: {
        voiceName,
      },
    },
  };

  if (includeLanguageCode) {
    speechConfig.languageCode = GEMINI_INDONESIAN_LANGUAGE_CODE;
  }

  return {
    contents: [
      {
        role: "user",
        parts: [{ text: contentText }],
      },
    ],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig,
    },
  };
}

interface GeminiInlineAudioResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        inlineData?: { mimeType?: string; data?: string };
        inline_data?: { mime_type?: string; data?: string };
      }>;
    };
  }>;
}

export async function synthesizeGeminiSpeechToWav(params: {
  apiKey: string;
  model: string;
  voiceName: string;
  voiceStyle: string;
  text: string;
  baseUrl?: string;
  fetchFn?: GeminiVoiceFetchLike;
  signal?: AbortSignal;
}): Promise<
  | { ok: true; wavBytes: Uint8Array; sampleRateHz: number; rawMimeType: string }
  | { ok: false; status: number; error: string }
> {
  const isMockedFetch = Boolean(params.fetchFn && params.fetchFn !== fetch);
  const fetchFn = params.fetchFn ?? fetch;
  const customBase = params.baseUrl?.trim().replace(/\/+$/, "");
  const effectiveBase =
    customBase &&
    !customBase.includes("elevenlabs.io") &&
    !customBase.includes("openai.com")
      ? customBase
      : "https://generativelanguage.googleapis.com/v1beta";

  const rtCache = getGeminiTtsRuntimeCache();
  const nowMs = Date.now();

  // Saat berjalan nyata di server, utamakan model produksi cepat (gemini-3.8-flash-lite-tts / gemini-3.8-flash-tts)
  // di atas model preview lama yang lambat (~29-140 detik), dan lewati model 404 / sedang cooldown 429 / lambat.
  const orderedLiveCandidates = SLOW_LEGACY_PREVIEW_TTS_MODELS.has(params.model)
    ? [
        ...(rtCache.verifiedWorkingModel ? [rtCache.verifiedWorkingModel] : []),
        ...GEMINI_FALLBACK_TTS_MODELS,
        params.model,
      ]
    : [
        ...(rtCache.verifiedWorkingModel ? [rtCache.verifiedWorkingModel] : []),
        params.model,
        ...GEMINI_FALLBACK_TTS_MODELS,
      ];

  const modelsToTry = isMockedFetch
    ? [params.model]
    : Array.from(new Set(orderedLiveCandidates)).filter((m) => {
        if (rtCache.unavailableModels.has(m)) return false;
        const cooldownUntil = rtCache.quotaExhaustedUntilMs.get(m);
        if (cooldownUntil !== undefined && cooldownUntil > nowMs) return false;
        const slowUntil = rtCache.slowModelsUntilMs.get(m);
        if (slowUntil !== undefined && slowUntil > nowMs) return false;
        return true;
      });

  const effectiveModels =
    modelsToTry.length > 0
      ? modelsToTry
      : isMockedFetch
        ? [params.model]
        : [...GEMINI_FALLBACK_TTS_MODELS];

  let lastStatus = 502;
  let lastErrorText = "Gagal menghasilkan audio dari Gemini TTS.";

  for (const candidateModel of effectiveModels) {
    if (params.signal?.aborted) {
      break;
    }
    const encodedModel = encodeURIComponent(candidateModel);
    const url = `${effectiveBase}/models/${encodedModel}:generateContent`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "x-goog-api-key": params.apiKey,
    };

    // Pada permintaan nyata ke API Google, speechConfig tanpa languageCode diterima langsung (200)
    // oleh seluruh model Gemini TTS tanpa memicu percobaan ulang HTTP 400.
    const skipLangCodeInitially =
      !isMockedFetch || rtCache.modelsRequiringNoLanguageCode.has(candidateModel);

    const primaryBody = buildGeminiTtsRequestBody({
      model: candidateModel,
      text: params.text,
      voiceName: params.voiceName,
      voiceStyle: params.voiceStyle,
      includeLanguageCode: !skipLangCodeInitially,
    });

    const attemptCtrl = new AbortController();
    const onParentAbort = () => attemptCtrl.abort();
    params.signal?.addEventListener("abort", onParentAbort, { once: true });
    const perModelTimer = !isMockedFetch
      ? setTimeout(() => attemptCtrl.abort(), 7500)
      : null;

    let response: Response;
    try {
      response = await fetchFn(url, {
        method: "POST",
        headers,
        body: JSON.stringify(primaryBody),
        signal: isMockedFetch ? params.signal : attemptCtrl.signal,
      });

      if (!response.ok && response.status === 400 && !skipLangCodeInitially) {
        if (perModelTimer) clearTimeout(perModelTimer);
        const retryCtrl = new AbortController();
        const onRetryParentAbort = () => retryCtrl.abort();
        params.signal?.addEventListener("abort", onRetryParentAbort, {
          once: true,
        });
        const retryTimer = !isMockedFetch
          ? setTimeout(() => retryCtrl.abort(), 9500)
          : null;
        try {
          const minimalBody = buildGeminiTtsRequestBody({
            model: candidateModel,
            text: params.text,
            voiceName: params.voiceName,
            voiceStyle: params.voiceStyle,
            includeLanguageCode: false,
          });
          response = await fetchFn(url, {
            method: "POST",
            headers,
            body: JSON.stringify(minimalBody),
            signal: isMockedFetch ? params.signal : retryCtrl.signal,
          });
          if (response.ok && !isMockedFetch) {
            rtCache.modelsRequiringNoLanguageCode.add(candidateModel);
          }
        } finally {
          if (retryTimer) clearTimeout(retryTimer);
          params.signal?.removeEventListener("abort", onRetryParentAbort);
        }
      }
    } catch (err) {
      if (perModelTimer) clearTimeout(perModelTimer);
      params.signal?.removeEventListener("abort", onParentAbort);
      if (params.signal?.aborted || isMockedFetch) {
        throw err;
      }
      rtCache.slowModelsUntilMs.set(candidateModel, Date.now() + 10 * 60_000);
      if (rtCache.verifiedWorkingModel === candidateModel) {
        rtCache.verifiedWorkingModel = null;
      }
      lastStatus = 504;
      lastErrorText = "Model TTS melewati batas waktu percobaan.";
      continue;
    } finally {
      if (perModelTimer) clearTimeout(perModelTimer);
      params.signal?.removeEventListener("abort", onParentAbort);
    }

    lastStatus = response.status;
    if (!response.ok) {
      try {
        lastErrorText = (await response.text()).slice(0, 240);
      } catch {
        lastErrorText = `HTTP ${response.status}`;
      }
      if (!isMockedFetch) {
        if (response.status === 404) {
          rtCache.unavailableModels.add(candidateModel);
        } else if (response.status === 429) {
          rtCache.quotaExhaustedUntilMs.set(
            candidateModel,
            Date.now() + 45_000,
          );
          if (rtCache.verifiedWorkingModel === candidateModel) {
            rtCache.verifiedWorkingModel = null;
          }
        }
      }
      if (response.status === 401 || response.status === 403) {
        break;
      }
      continue;
    }

    const json = (await response.json()) as GeminiInlineAudioResponse;
    const parts = json.candidates?.[0]?.content?.parts ?? [];
    const audioPart = parts.find(
      (p) => p.inlineData?.data || p.inline_data?.data,
    );
    const b64 =
      audioPart?.inlineData?.data ?? audioPart?.inline_data?.data ?? "";
    const rawMime =
      audioPart?.inlineData?.mimeType ??
      audioPart?.inline_data?.mime_type ??
      "audio/L16;codec=pcm;rate=24000";

    if (!b64) {
      lastStatus = 502;
      lastErrorText = "Respons Gemini TTS tidak memuat inlineData audio.";
      continue;
    }

    const rawBytes = new Uint8Array(Buffer.from(b64, "base64"));
    if (rawBytes.byteLength === 0) {
      lastStatus = 502;
      lastErrorText = "Data audio dari Gemini TTS kosong.";
      continue;
    }

    if (!isMockedFetch) {
      rtCache.verifiedWorkingModel = candidateModel;
    }

    const wavBytes = convertGeminiPcmToWav(rawBytes, rawMime);
    const sampleRateHz = parsePcmSampleRateFromMime(rawMime, 24000);
    return {
      ok: true,
      wavBytes,
      sampleRateHz,
      rawMimeType: rawMime,
    };
  }

  return {
    ok: false,
    status: lastStatus === 429 ? 429 : 502,
    error: lastErrorText,
  };
}
