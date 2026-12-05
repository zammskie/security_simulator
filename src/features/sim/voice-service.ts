import fs from "fs";
import path from "path";
import {
  DEFAULT_GEMINI_MALE_VOICE,
  DEFAULT_GEMINI_VOICE_MODEL,
  DEFAULT_INDONESIAN_VOICE_STYLE,
  synthesizeGeminiSpeechToWav,
} from "./gemini-tts";
import { resolveScenarioVoiceProfile } from "./scenario-voice-profile";

/** Batas panjang teks balasan penipu yang dikirim ke layanan suara (maks 220 karakter sesuai BRIEF). */
export const MAX_VOICE_TEXT_LENGTH = 220;

/** Batas maksimum panggilan layanan suara per sesi simulasi. */
export const MAX_VOICE_CALLS_PER_SESSION = 10;

/** Batas waktu tunggu layanan suara sebelum fallback ke klip rekaman (5 detik = 5000 ms). */
export const VOICE_TIMEOUT_MS = 5000;

/**
 * Pengaturan `VOICE_CLIP_FALLBACK` (default OFF/false):
 * saat false, klip rekaman `call-clips.json` tidak boleh dipakai dan kegagalan TTS jatuh ke teks saja.
 */
export function readVoiceClipFallbackEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return (env.VOICE_CLIP_FALLBACK ?? "false").trim().toLowerCase() === "true";
}

/**
 * Dataset 15 klip rekaman cadangan di `public/audio/call/sc-01/andi/`
 * sesuai `docs/reference/call-clips.json` untuk fallback saat layanan TTS gagal / > 5 detik.
 */
export const ANDI_VOICE_REFERENCE_FILES: readonly string[] = [
  "public/audio/call/sc-01/andi/open_01.mp3",
  "public/audio/call/sc-01/andi/open_02.mp3",
  "public/audio/call/sc-01/andi/probe_01.mp3",
  "public/audio/call/sc-01/andi/probe_02.mp3",
  "public/audio/call/sc-01/andi/probe_03.mp3",
  "public/audio/call/sc-01/andi/pressure_01.mp3",
  "public/audio/call/sc-01/andi/pressure_02.mp3",
  "public/audio/call/sc-01/andi/accused_01.mp3",
  "public/audio/call/sc-01/andi/oob_01.mp3",
  "public/audio/call/sc-01/andi/oob_02.mp3",
  "public/audio/call/sc-01/andi/silence_01.mp3",
  "public/audio/call/sc-01/andi/safe_01.mp3",
  "public/audio/call/sc-01/andi/safe_end_01.mp3",
  "public/audio/call/sc-01/andi/comp_01.mp3",
  "public/audio/call/sc-01/andi/comp_02.mp3",
];

/** Pemberitahuan privasi resmi sebelum panggilan: teks dikirim ke layanan suara & suara dihasilkan komputer. */
export const SIMULATION_PRIVACY_NOTICE =
  "Pemberitahuan Privasi: Pesan yang diketik dikirim ke penyedia AI dan teks balasan penipu dikirim ke penyedia layanan suara. Suara penipu dihasilkan komputer (bukan rekaman manusia). Gunakan informasi fiktif—jangan mengetik nomor HP, OTP, kata sandi, atau data pribadi asli.";

export type VoiceProviderId = "gemini" | "elevenlabs" | "none";

export interface ServerVoiceConfig {
  provider: VoiceProviderId;
  apiKey: string;
  voiceModel: string;
  voiceName: string;
  voiceStyle: string;
  voiceId: string;
  baseUrl: string;
  timeoutMs: number;
  isConfigured: boolean;
}

export type VoiceFetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

/**
 * Membaca konfigurasi penyedia layanan suara (`VOICE_PROVIDER`, `VOICE_API_KEY`,
 * `VOICE_MODEL`, `VOICE_NAME`, `VOICE_STYLE`, `VOICE_ID`) secara ketat hanya di sisi server.
 * Dilarang menaruh kunci atau konfigurasi pada `NEXT_PUBLIC_*` atau bundle klien.
 */
export function readServerVoiceConfig(
  envOverride?: Record<string, string | undefined>,
): ServerVoiceConfig {
  if (typeof window !== "undefined") {
    return {
      provider: "none",
      apiKey: "",
      voiceModel: "",
      voiceName: "",
      voiceStyle: "",
      voiceId: "",
      baseUrl: "",
      timeoutMs: VOICE_TIMEOUT_MS,
      isConfigured: false,
    };
  }

  const env = envOverride ?? process.env;
  const rawProvider = (env.VOICE_PROVIDER ?? "gemini").trim().toLowerCase();
  const provider: VoiceProviderId =
    rawProvider === "gemini"
      ? "gemini"
      : rawProvider === "elevenlabs"
        ? "elevenlabs"
        : "none";

  const apiKey = (env.VOICE_API_KEY ?? "").trim();
  const voiceModel =
    (env.VOICE_MODEL ?? "").trim() || DEFAULT_GEMINI_VOICE_MODEL;
  const voiceName =
    (env.VOICE_NAME ?? "").trim() || DEFAULT_GEMINI_MALE_VOICE;
  const voiceStyle =
    (env.VOICE_STYLE ?? "").trim() || DEFAULT_INDONESIAN_VOICE_STYLE;
  const voiceId = (env.VOICE_ID ?? "").trim();

  const defaultBaseUrl =
    provider === "elevenlabs"
      ? "https://api.elevenlabs.io/v1"
      : "https://generativelanguage.googleapis.com/v1beta";
  const baseUrl = (env.VOICE_BASE_URL ?? defaultBaseUrl).trim();

  const isConfigured =
    provider === "gemini"
      ? Boolean(apiKey && voiceModel && voiceName)
      : provider === "elevenlabs"
        ? Boolean(apiKey && baseUrl)
        : false;

  const rawTimeout = Number(env.VOICE_TIMEOUT_MS);
  const resolvedTimeoutMs =
    Number.isFinite(rawTimeout) && rawTimeout >= 1000 && rawTimeout <= 60000
      ? rawTimeout
      : provider === "gemini"
        ? 15000
        : VOICE_TIMEOUT_MS;

  return {
    provider,
    apiKey,
    voiceModel,
    voiceName,
    voiceStyle,
    voiceId,
    baseUrl,
    timeoutMs: resolvedTimeoutMs,
    isConfigured,
  };
}

/**
 * Menghitung hash heksadesimal deterministik 128-bit dari kombinasi `(teks + suara + gaya)`
 * untuk kunci cache audio di memori server tanpa bergantung pada `node:crypto`.
 */
export function hashVoiceText(
  text: string,
  voiceNameOrId: string = "default",
  voiceStyle: string = "",
): string {
  const normText = text.trim().replace(/\s+/g, " ");
  const normVoice = voiceNameOrId.trim();
  const normStyle = voiceStyle.trim().replace(/\s+/g, " ");
  const input = `${normVoice}::${normStyle}::${normText}`;

  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5 ^ 0x9e3779b9;
  let h3 = 0x811c9dc5 ^ 0x7f4a7c15;
  let h4 = 0x811c9dc5 ^ 0xf39cc060;

  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (code + (i & 0xff)), 0x01000193) >>> 0;
    h3 = Math.imul(h3 ^ (code ^ ((i * 17) & 0xff)), 0x01000193) >>> 0;
    h4 = Math.imul(h4 ^ (code + ((i * 31) & 0xff)), 0x01000193) >>> 0;
  }

  return [h1, h2, h3, h4]
    .map((n) => (n >>> 0).toString(16).padStart(8, "0"))
    .join("");
}

export interface VoiceCacheEntry {
  hash: string;
  audioBytes: Uint8Array;
  contentType: string;
  createdAt: number;
}

export interface VoiceRequestPayload {
  text: string;
  sessionId: string;
  attemptId?: string;
  turnIndex?: number;
  callDirection?: "student_initiated" | "scammer_initiated";
}

export type VoiceValidationResult =
  | { valid: true; payload: VoiceRequestPayload }
  | {
    valid: false;
    status: number;
    code:
    | "INVALID_JSON"
    | "INVALID_SESSION_ID"
    | "EMPTY_TEXT"
    | "TEXT_TOO_LONG";
    error: string;
  };

export function validateVoiceRequestBody(body: unknown): VoiceValidationResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      valid: false,
      status: 400,
      code: "INVALID_JSON",
      error: "Permintaan tidak valid: format objek JSON dibutuhkan.",
    };
  }

  const rec = body as Record<string, unknown>;
  const rawSessionId =
    typeof rec.sessionId === "string" ? rec.sessionId.trim() : "";
  if (!rawSessionId || rawSessionId.length > 128) {
    return {
      valid: false,
      status: 400,
      code: "INVALID_SESSION_ID",
      error: "Identitas sesi (sessionId) wajib diisi dan valid.",
    };
  }

  const rawText = typeof rec.text === "string" ? rec.text.trim() : "";
  if (!rawText) {
    return {
      valid: false,
      status: 400,
      code: "EMPTY_TEXT",
      error: "Teks balasan penipu tidak boleh kosong.",
    };
  }

  if (rawText.length > MAX_VOICE_TEXT_LENGTH) {
    return {
      valid: false,
      status: 400,
      code: "TEXT_TOO_LONG",
      error: `Teks balasan melebihi batas maksimum ${MAX_VOICE_TEXT_LENGTH} karakter.`,
    };
  }

  const rawAttemptId =
    typeof rec.attemptId === "string" && rec.attemptId.trim().length <= 128
      ? rec.attemptId.trim()
      : undefined;
  const rawTurnIndex =
    typeof rec.turnIndex === "number" &&
      Number.isInteger(rec.turnIndex) &&
      rec.turnIndex >= 0 &&
      rec.turnIndex <= 50
      ? rec.turnIndex
      : undefined;
  const rawDirection =
    rec.callDirection === "student_initiated" ||
      rec.callDirection === "scammer_initiated"
      ? rec.callDirection
      : undefined;

  return {
    valid: true,
    payload: {
      text: rawText,
      sessionId: rawSessionId,
      ...(rawAttemptId ? { attemptId: rawAttemptId } : {}),
      ...(rawTurnIndex !== undefined ? { turnIndex: rawTurnIndex } : {}),
      ...(rawDirection ? { callDirection: rawDirection } : {}),
    },
  };
}

export type VoiceSynthesizeOutcome =
  | {
    ok: true;
    status: 200;
    audioBytes: Uint8Array;
    contentType: string;
    cacheHit: boolean;
    hash: string;
    sessionCallCount: number;
    provider: VoiceProviderId;
    voiceName: string;
  }
  | {
    ok: false;
    status: number;
    code:
    | "INVALID_JSON"
    | "INVALID_SESSION_ID"
    | "EMPTY_TEXT"
    | "TEXT_TOO_LONG"
    | "SESSION_LIMIT_EXCEEDED"
    | "VOICE_NOT_CONFIGURED"
    | "VOICE_TIMEOUT"
    | "VOICE_PROVIDER_FAILED";
    error: string;
  };

/**
 * Layanan Server TTS ("Andi") dengan lapisan penyedia (`gemini`, `elevenlabs`, `none`):
 * - Validasi teks (maks 220 karakter) & `sessionId`
 * - Batas panggilan suara per sesi (`maxCallsPerSession`, default 10)
 * - Cache audio berbasis `hash(teks + suara + gaya)`
 * - Konversi PCM -> WAV (`audio/wav`) untuk Gemini TTS
 * - Timeout ketat 5 detik (`VOICE_TIMEOUT_MS = 5000`)
 * - Tanpa `VOICE_API_KEY` atau saat `VOICE_PROVIDER="none"`, tidak memanggil jaringan sama sekali.
 */
export class ClonedVoiceSynthesisService {
  private readonly cache = new Map<string, VoiceCacheEntry>();
  private readonly inFlight = new Map<
    string,
    Promise<{ ok: true; entry: VoiceCacheEntry } | { ok: false; outcome: Extract<VoiceSynthesizeOutcome, { ok: false }> }>
  >();
  private readonly sessionCounts = new Map<string, number>();
  private readonly maxCallsPerSession: number;
  private autoEnrolledVoiceId: string | null = null;

  constructor(options?: { maxCallsPerSession?: number }) {
    this.maxCallsPerSession =
      options?.maxCallsPerSession ?? MAX_VOICE_CALLS_PER_SESSION;
  }

  getSessionCallCount(sessionId: string): number {
    return this.sessionCounts.get(sessionId) ?? 0;
  }

  getCacheSize(): number {
    return this.cache.size;
  }

  clearAll(): void {
    this.cache.clear();
    this.inFlight.clear();
    this.sessionCounts.clear();
    this.autoEnrolledVoiceId = null;
  }

  private async resolveOrAutoEnrollElevenLabsVoiceId(params: {
    config: ServerVoiceConfig;
    fetchFn: VoiceFetchLike;
    signal: AbortSignal;
  }): Promise<string | null> {
    if (params.config.voiceId) return params.config.voiceId;
    if (this.autoEnrolledVoiceId) return this.autoEnrolledVoiceId;
    if (params.config.provider !== "elevenlabs" || !params.config.apiKey) {
      return null;
    }

    const base = params.config.baseUrl.replace(/\/+$/, "");
    try {
      const listRes = await params.fetchFn(`${base}/voices`, {
        method: "GET",
        headers: { "xi-api-key": params.config.apiKey },
        signal: params.signal,
      });
      if (listRes.ok) {
        const listData = (await listRes.json()) as {
          voices?: Array<{ voice_id?: string; name?: string }>;
        };
        const existingAndi = listData.voices?.find(
          (v) =>
            typeof v.voice_id === "string" &&
            typeof v.name === "string" &&
            /\bandi\b/i.test(v.name),
        );
        if (existingAndi?.voice_id) {
          this.autoEnrolledVoiceId = existingAndi.voice_id.trim();
          return this.autoEnrolledVoiceId;
        }
      }
    } catch {
      // Lanjut unggah sampel lokal bila daftar belum terbaca
    }

    const samplePaths = ANDI_VOICE_REFERENCE_FILES.map((rel) =>
      path.resolve(process.cwd(), rel),
    ).filter((fullPath) => fs.existsSync(fullPath));
    if (samplePaths.length === 0) return null;

    const formData = new FormData();
    formData.append("name", "Andi - Simulator Voice");
    for (const samplePath of samplePaths.slice(0, 15)) {
      const buf = fs.readFileSync(samplePath);
      formData.append(
        "files",
        new Blob([buf], { type: "audio/mpeg" }),
        path.basename(samplePath),
      );
    }

    const response = await params.fetchFn(`${base}/voices/add`, {
      method: "POST",
      headers: { "xi-api-key": params.config.apiKey },
      body: formData,
      signal: params.signal,
    });
    if (!response.ok) return null;

    const data = (await response.json()) as { voice_id?: string };
    if (typeof data.voice_id === "string" && data.voice_id.trim()) {
      this.autoEnrolledVoiceId = data.voice_id.trim();
      return this.autoEnrolledVoiceId;
    }
    return null;
  }

  async synthesize(params: {
    body: unknown;
    config?: Partial<ServerVoiceConfig> & {
      provider: VoiceProviderId;
      apiKey: string;
      isConfigured: boolean;
    };
    fetchFn?: VoiceFetchLike;
    prewarmOnly?: boolean;
    /** Bila skenario punya profil suara sendiri (mis. SC-02), suara/gaya SC-01 tidak dipakai. */
    scenarioId?: string;
  }): Promise<VoiceSynthesizeOutcome> {
    const validation = validateVoiceRequestBody(params.body);
    if (!validation.valid) {
      return {
        ok: false,
        status: validation.status,
        code: validation.code,
        error: validation.error,
      };
    }

    const { text, sessionId } = validation.payload;
    const currentCount = this.sessionCounts.get(sessionId) ?? 0;
    if (!params.prewarmOnly && currentCount >= this.maxCallsPerSession) {
      return {
        ok: false,
        status: 429,
        code: "SESSION_LIMIT_EXCEEDED",
        error: `Batas maksimum ${this.maxCallsPerSession} panggilan suara per sesi telah tercapai.`,
      };
    }

    const baseCfg = readServerVoiceConfig();
    const config: ServerVoiceConfig = params.config
      ? {
        ...baseCfg,
        ...params.config,
        voiceModel:
          params.config.voiceModel ??
          (params.config.provider === "gemini"
            ? DEFAULT_GEMINI_VOICE_MODEL
            : ""),
        voiceName:
          params.config.voiceName ??
          (params.config.provider === "gemini"
            ? DEFAULT_GEMINI_MALE_VOICE
            : ""),
        voiceStyle:
          params.config.voiceStyle ??
          (params.config.provider === "gemini"
            ? DEFAULT_INDONESIAN_VOICE_STYLE
            : ""),
        voiceId: params.config.voiceId ?? "",
        baseUrl:
          params.config.baseUrl ??
          (params.config.provider === "elevenlabs"
            ? "https://api.elevenlabs.io/v1"
            : "https://generativelanguage.googleapis.com/v1beta"),
        timeoutMs: params.config.timeoutMs ?? VOICE_TIMEOUT_MS,
      }
      : baseCfg;

    const scenarioVoice = resolveScenarioVoiceProfile(params.scenarioId);
    if (scenarioVoice) {
      config.voiceName = scenarioVoice.voiceName;
      config.voiceStyle = scenarioVoice.voiceStyle;
      config.voiceId = scenarioVoice.voiceId;
    }

    const resolvedVoiceLabel =
      config.provider === "gemini"
        ? config.voiceName || DEFAULT_GEMINI_MALE_VOICE
        : config.voiceId || "andi";
    const activeVoiceIdentity =
      config.provider === "gemini"
        ? `${config.voiceModel}:${resolvedVoiceLabel}`
        : resolvedVoiceLabel;
    const activeStyle = config.provider === "gemini" ? config.voiceStyle : "";
    const hash = hashVoiceText(text, activeVoiceIdentity, activeStyle);

    // 1. Jika VOICE_PROVIDER="none" atau VOICE_API_KEY tidak ada, JANGAN memanggil jaringan maupun memakai cache
    if (
      config.provider === "none" ||
      !config.apiKey.trim() ||
      !config.isConfigured
    ) {
      return {
        ok: false,
        status: 503,
        code: "VOICE_NOT_CONFIGURED",
        error:
          "Layanan suara belum dikonfigurasi di server (VOICE_PROVIDER / VOICE_API_KEY).",
      };
    }

    // 2. Cek cache berdasarkan hash(teks + suara + gaya)
    const cached = this.cache.get(hash);
    if (cached) {
      const nextCount = params.prewarmOnly ? currentCount : currentCount + 1;
      if (!params.prewarmOnly) {
        this.sessionCounts.set(sessionId, nextCount);
      }
      return {
        ok: true,
        status: 200,
        audioBytes: cached.audioBytes,
        contentType: cached.contentType,
        cacheHit: true,
        hash,
        sessionCallCount: nextCount,
        provider: config.provider,
        voiceName: resolvedVoiceLabel,
      };
    }

    const canShareInFlight = !params.fetchFn;
    if (canShareInFlight) {
      const running = this.inFlight.get(hash);
      if (running) {
        const sharedRes = await running;
        if (!sharedRes.ok) {
          return sharedRes.outcome;
        }
        const latestCount = this.sessionCounts.get(sessionId) ?? 0;
        const nextCount = params.prewarmOnly ? latestCount : latestCount + 1;
        if (!params.prewarmOnly) {
          this.sessionCounts.set(sessionId, nextCount);
        }
        return {
          ok: true,
          status: 200,
          audioBytes: sharedRes.entry.audioBytes,
          contentType: sharedRes.entry.contentType,
          cacheHit: true,
          hash,
          sessionCallCount: nextCount,
          provider: config.provider,
          voiceName: resolvedVoiceLabel,
        };
      }
    }

    const fetchFn = params.fetchFn ?? fetch;
    const timeoutMs = Math.max(
      1000,
      Math.min(config.timeoutMs || VOICE_TIMEOUT_MS, 30000),
    );

    const runUpstreamSynthesis = async (): Promise<
      | { ok: true; entry: VoiceCacheEntry }
      | { ok: false; outcome: Extract<VoiceSynthesizeOutcome, { ok: false }> }
    > => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        let audioBytes: Uint8Array;
        let contentType: string;

        if (config.provider === "gemini") {
          const geminiRes = await synthesizeGeminiSpeechToWav({
            apiKey: config.apiKey,
            model: config.voiceModel || DEFAULT_GEMINI_VOICE_MODEL,
            voiceName: resolvedVoiceLabel,
            voiceStyle: config.voiceStyle || DEFAULT_INDONESIAN_VOICE_STYLE,
            text,
            baseUrl: config.baseUrl,
            fetchFn: params.fetchFn,
            signal: controller.signal,
          });

          if (!geminiRes.ok) {
            return {
              ok: false,
              outcome: {
                ok: false,
                status: geminiRes.status === 429 ? 429 : 502,
                code: "VOICE_PROVIDER_FAILED",
                error: `Penyedia Gemini TTS gagal: ${geminiRes.error}`,
              },
            };
          }

          audioBytes = geminiRes.wavBytes;
          contentType = "audio/wav";
        } else {
          const effectiveVoiceId = scenarioVoice
            ? scenarioVoice.voiceId || null
            : await this.resolveOrAutoEnrollElevenLabsVoiceId({
                config,
                fetchFn,
                signal: controller.signal,
              });

          if (!effectiveVoiceId) {
            return {
              ok: false,
              outcome: {
                ok: false,
                status: 503,
                code: "VOICE_NOT_CONFIGURED",
                error: "VOICE_ID untuk penyedia ElevenLabs belum tersedia.",
              },
            };
          }

          const base = config.baseUrl.replace(/\/+$/, "");
          const response = await fetchFn(
            `${base}/text-to-speech/${encodeURIComponent(effectiveVoiceId)}`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Accept: "audio/mpeg",
                "xi-api-key": config.apiKey,
              },
              body: JSON.stringify({
                text,
                model_id: "eleven_multilingual_v2",
                voice_settings: { stability: 0.45, similarity_boost: 0.8 },
              }),
              signal: controller.signal,
            },
          );

          if (!response.ok) {
            return {
              ok: false,
              outcome: {
                ok: false,
                status: response.status === 429 ? 429 : 502,
                code: "VOICE_PROVIDER_FAILED",
                error: `Penyedia layanan suara mengembalikan HTTP ${response.status}.`,
              },
            };
          }

          audioBytes = new Uint8Array(await response.arrayBuffer());
          if (audioBytes.byteLength === 0) {
            return {
              ok: false,
              outcome: {
                ok: false,
                status: 502,
                code: "VOICE_PROVIDER_FAILED",
                error: "Respons audio dari penyedia layanan suara kosong.",
              },
            };
          }
          contentType = response.headers.get("content-type") || "audio/mpeg";
        }

        const entry: VoiceCacheEntry = {
          hash,
          audioBytes,
          contentType,
          createdAt: Date.now(),
        };
        this.cache.set(hash, entry);
        return { ok: true, entry };
      } catch (err) {
        const isAbort = err instanceof Error && err.name === "AbortError";
        return {
          ok: false,
          outcome: {
            ok: false,
            status: isAbort ? 504 : 502,
            code: isAbort ? "VOICE_TIMEOUT" : "VOICE_PROVIDER_FAILED",
            error: isAbort
              ? `Permintaan layanan suara melewati batas waktu ${timeoutMs} ms.`
              : "Gagal menghubungi penyedia layanan suara.",
          },
        };
      } finally {
        clearTimeout(timer);
      }
    };

    const synthesisPromise = runUpstreamSynthesis();
    if (canShareInFlight) {
      this.inFlight.set(hash, synthesisPromise);
    }

    let upstreamRes: Awaited<typeof synthesisPromise>;
    try {
      upstreamRes = await synthesisPromise;
    } finally {
      if (canShareInFlight) {
        this.inFlight.delete(hash);
      }
    }

    if (!upstreamRes.ok) {
      return upstreamRes.outcome;
    }

    const latestCount = this.sessionCounts.get(sessionId) ?? 0;
    const nextCount = params.prewarmOnly ? latestCount : latestCount + 1;
    if (!params.prewarmOnly) {
      this.sessionCounts.set(sessionId, nextCount);
    }

    return {
      ok: true,
      status: 200,
      audioBytes: upstreamRes.entry.audioBytes,
      contentType: upstreamRes.entry.contentType,
      cacheHit: false,
      hash,
      sessionCallCount: nextCount,
      provider: config.provider,
      voiceName: resolvedVoiceLabel,
    };
  }
}

const globalVoiceHolder = globalThis as typeof globalThis & {
  __defaultClonedVoiceService?: ClonedVoiceSynthesisService;
};

export const defaultClonedVoiceService: ClonedVoiceSynthesisService =
  globalVoiceHolder.__defaultClonedVoiceService ??
  (globalVoiceHolder.__defaultClonedVoiceService =
    new ClonedVoiceSynthesisService());
