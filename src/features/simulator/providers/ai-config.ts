import type { ServerAIConfigurationSummary } from "../contracts/ai-conversation-contracts";

export interface ServerAIConfig {
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
  isConfigured: boolean;
}

const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
const GEMINI_OPENAI_BASE_URL =
  "https://generativelanguage.googleapis.com/v1beta/openai";
const GROQ_OPENAI_BASE_URL = "https://api.groq.com/openai/v1";
const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
const DEFAULT_AI_TIMEOUT_MS = 15000;

function inferProviderDefaultsFromApiKey(apiKey: string): {
  provider: string;
  baseUrl: string;
  model: string;
} {
  if (apiKey.startsWith("AIza") || apiKey.startsWith("AQ.")) {
    return {
      provider: "gemini",
      baseUrl: GEMINI_OPENAI_BASE_URL,
      model: "gemini-2.5-flash",
    };
  }
  if (apiKey.startsWith("gsk_")) {
    return {
      provider: "groq",
      baseUrl: GROQ_OPENAI_BASE_URL,
      model: "llama-3.3-70b-versatile",
    };
  }
  if (apiKey.startsWith("sk-or-")) {
    return {
      provider: "openrouter",
      baseUrl: OPENROUTER_BASE_URL,
      model: "meta-llama/llama-3.3-70b-instruct:free",
    };
  }
  return {
    provider: "openai-compatible",
    baseUrl: DEFAULT_OPENAI_BASE_URL,
    model: "gpt-4o-mini",
  };
}

/**
 * Membaca konfigurasi penyedia AI secara ketat di sisi server.
 * Mendukung deteksi otomatis kunci API gratis (Google Gemini `AIza...`, Groq `gsk_...`, OpenRouter `sk-or-...`)
 * sehingga pengguna cukup mengisi `AI_API_KEY` di `.env.local` tanpa harus menghafal endpoint/model.
 * Dilarang memanggil atau membocorkan `AI_API_KEY` ke kode klien atau `NEXT_PUBLIC_*`.
 */
export function readServerAIConfig(
  env: NodeJS.ProcessEnv = process.env,
): ServerAIConfig {
  if (typeof window !== "undefined") {
    return {
      provider: "disabled-in-browser",
      baseUrl: "",
      apiKey: "",
      model: "",
      timeoutMs: DEFAULT_AI_TIMEOUT_MS,
      isConfigured: false,
    };
  }

  const apiKey = (env.AI_API_KEY ?? "").trim();
  const rawProvider = (env.AI_PROVIDER ?? "").trim();
  const rawBaseUrl = (env.AI_BASE_URL ?? "").trim();
  const rawModel = (env.AI_MODEL ?? "").trim();

  const rawTimeout = Number(env.AI_TIMEOUT_MS ?? DEFAULT_AI_TIMEOUT_MS);
  const timeoutMs =
    Number.isFinite(rawTimeout) && rawTimeout >= 1000 && rawTimeout <= 60000
      ? rawTimeout
      : DEFAULT_AI_TIMEOUT_MS;

  if (!apiKey) {
    return {
      provider: rawProvider || "openai-compatible",
      baseUrl: rawBaseUrl || DEFAULT_OPENAI_BASE_URL,
      apiKey: "",
      model: rawModel,
      timeoutMs,
      isConfigured: false,
    };
  }

  const inferred = inferProviderDefaultsFromApiKey(apiKey);
  const providerIsGeneric =
    !rawProvider || rawProvider === "openai-compatible";
  const baseUrlIsDefaultOpenAI =
    !rawBaseUrl || rawBaseUrl === DEFAULT_OPENAI_BASE_URL;

  const provider = providerIsGeneric ? inferred.provider : rawProvider;
  const baseUrl =
    baseUrlIsDefaultOpenAI && inferred.provider !== "openai-compatible"
      ? inferred.baseUrl
      : rawBaseUrl || inferred.baseUrl;
  const model = rawModel || inferred.model;
  const isConfigured = Boolean(baseUrl && apiKey && model);

  return {
    provider,
    baseUrl,
    apiKey,
    model,
    timeoutMs,
    isConfigured,
  };
}

/**
 * Mengembalikan ringkasan status konfigurasi AI yang aman dikirim ke diagnostik UI
 * tanpa menyertakan API key atau URL rahasia.
 */
export function getServerAIConfigurationSummary(
  config: ServerAIConfig = readServerAIConfig(),
): ServerAIConfigurationSummary {
  return {
    configured: config.isConfigured,
    provider: config.provider,
    baseUrlConfigured: Boolean(config.baseUrl),
    modelName: config.model || null,
  };
}
