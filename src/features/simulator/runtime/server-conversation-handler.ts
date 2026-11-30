import {
  CALL_MAX_VOICE_TEXT_LENGTH,
  type PreSynthesizedVoicePacket,
  uint8ArrayToBase64,
} from "../../sim/call-audio";
import { CALL_READY_TIMEOUT_MS } from "../../sim/call-caption-sync";
import {
  defaultClonedVoiceService,
  readServerVoiceConfig,
} from "../../sim/voice-service";
import type { ServerAIConfigurationSummary } from "../contracts/ai-conversation-contracts";
import type {
  SimulatorSessionState,
  TurnExecutionResult,
} from "../contracts/engine-contracts";
import {
  UniversalConversationEngine,
  defaultConversationEngine,
} from "../engine/conversation-engine";
import type { ScenarioId } from "../engine/types";
import { getServerAIConfigurationSummary } from "../providers/ai-config";
import { defaultAIConversationProvider } from "../providers/ai-conversation-provider";
import type { ConversationProviderContract } from "../providers/conversation-provider";
import {
  getRuntimeScenarioConfig,
  getScenarioById,
  isScenarioPlayable,
} from "../scenarios/registry";

export interface ServerConversationRequestPayload {
  scenarioId: ScenarioId;
  studentMessage: string;
  sessionState: SimulatorSessionState;
  channel?: "chat" | "voice_call";
  timestamp?: string;
}

export interface ServerConversationSuccessResponse {
  ok: true;
  turnResult: TurnExecutionResult;
  aiStatus: ServerAIConfigurationSummary;
}

export interface ServerConversationErrorResponse {
  ok: false;
  error: string;
}

export interface ServerConversationHandlerOutput {
  status: number;
  body: ServerConversationSuccessResponse | ServerConversationErrorResponse;
}

const MAX_STUDENT_MESSAGE_LENGTH = 1500;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function validateConversationRequestBody(
  body: unknown,
):
  | { valid: true; payload: ServerConversationRequestPayload }
  | { valid: false; status: number; error: string } {
  if (!isRecord(body)) {
    return {
      valid: false,
      status: 400,
      error: "Permintaan tidak valid: format JSON dibutuhkan.",
    };
  }

  const scenarioId = body.scenarioId;
  if (typeof scenarioId !== "string") {
    return {
      valid: false,
      status: 400,
      error: "Identitas skenario tidak ditemukan pada permintaan.",
    };
  }

  const scenarioPkg = getScenarioById(scenarioId as ScenarioId);
  const runtimeConfig = getRuntimeScenarioConfig(scenarioId as ScenarioId);
  if (!scenarioPkg || !runtimeConfig || !isScenarioPlayable(scenarioId as ScenarioId)) {
    return {
      valid: false,
      status: 400,
      error: `Skenario '${scenarioId}' belum tersedia untuk simulasi aktif.`,
    };
  }

  const rawMessage = body.studentMessage;
  if (typeof rawMessage !== "string" || rawMessage.trim().length === 0) {
    return {
      valid: false,
      status: 400,
      error: "Pesan siswa tidak boleh kosong.",
    };
  }

  const trimmed = rawMessage.trim();
  if (trimmed.length > MAX_STUDENT_MESSAGE_LENGTH) {
    return {
      valid: false,
      status: 400,
      error: `Pesan melebihi batas maksimum ${MAX_STUDENT_MESSAGE_LENGTH} karakter.`,
    };
  }

  const sessionState = body.sessionState;
  if (!isRecord(sessionState)) {
    return {
      valid: false,
      status: 400,
      error: "State sesi simulasi tidak valid.",
    };
  }

  if (sessionState.scenarioId !== scenarioId) {
    return {
      valid: false,
      status: 400,
      error: "State sesi tidak cocok dengan skenario yang diminta.",
    };
  }

  if (sessionState.status !== "IN_PROGRESS") {
    return {
      valid: false,
      status: 409,
      error: "Sesi percakapan sudah selesai atau dijeda.",
    };
  }

  if (
    typeof sessionState.currentNodeId !== "string" ||
    !runtimeConfig.nodes[sessionState.currentNodeId]
  ) {
    return {
      valid: false,
      status: 400,
      error: "Node percakapan aktif pada state sesi tidak dikenali.",
    };
  }

  const rawChannel = body.channel;
  const channel: "chat" | "voice_call" | undefined =
    rawChannel === "voice_call"
      ? "voice_call"
      : rawChannel === "chat"
        ? "chat"
        : undefined;

  const rawTimestamp =
    process.env.NODE_ENV !== "production" && typeof body.timestamp === "string"
      ? body.timestamp.trim()
      : undefined;

  return {
    valid: true,
    payload: {
      scenarioId: scenarioId as ScenarioId,
      studentMessage: trimmed,
      sessionState: sessionState as unknown as SimulatorSessionState,
      ...(channel ? { channel } : {}),
      ...(rawTimestamp ? { timestamp: rawTimestamp } : {}),
    },
  };
}

export async function handleServerConversationTurn(params: {
  body: unknown;
  provider?: ConversationProviderContract;
  engine?: UniversalConversationEngine;
}): Promise<ServerConversationHandlerOutput> {
  const validation = validateConversationRequestBody(params.body);
  if (!validation.valid) {
    return {
      status: validation.status,
      body: { ok: false, error: validation.error },
    };
  }

  const { scenarioId, studentMessage, sessionState, channel, timestamp } =
    validation.payload;
  const scenarioPackage = getScenarioById(scenarioId)!;
  const runtimeConfig = getRuntimeScenarioConfig(scenarioId)!;
  const engine = params.engine ?? defaultConversationEngine;
  const provider = params.provider ?? defaultAIConversationProvider;

  try {
    const turnResult = await engine.processStudentTurnAsync({
      state: sessionState,
      scenarioPackage,
      config: runtimeConfig,
      studentText: studentMessage,
      provider,
      channel,
      timestamp,
    });

    let voicePacket: PreSynthesizedVoicePacket | undefined;
    if (channel === "voice_call") {
      const spokenText = turnResult.scammerMessage.text
        .trim()
        .slice(0, CALL_MAX_VOICE_TEXT_LENGTH)
        .trim();
      if (spokenText) {
        const srvVoiceCfg = readServerVoiceConfig();
        if (srvVoiceCfg.isConfigured) {
          const synthOut = await defaultClonedVoiceService.synthesize({
            body: {
              text: spokenText,
              sessionId: `${sessionState.sessionId}-voice`,
            },
            config: {
              ...srvVoiceCfg,
              timeoutMs: Math.min(srvVoiceCfg.timeoutMs, CALL_READY_TIMEOUT_MS - 300),
            },
          });
          if (synthOut.ok) {
            voicePacket = {
              spokenText,
              audioBase64: uint8ArrayToBase64(synthOut.audioBytes),
              contentType: synthOut.contentType,
            };
          } else {
            voicePacket = {
              spokenText,
              fallbackReason: synthOut.code,
            };
          }
        } else {
          voicePacket = {
            spokenText,
            fallbackReason: "VOICE_NOT_CONFIGURED",
          };
        }
      }
    }

    const sanitizedTurnResult: TurnExecutionResult = {
      ...(process.env.NODE_ENV === "production"
        ? { ...turnResult, debugTrace: undefined }
        : turnResult),
      ...(voicePacket ? { voicePacket } : {}),
    };

    return {
      status: 200,
      body: {
        ok: true,
        turnResult: sanitizedTurnResult,
        aiStatus: getServerAIConfigurationSummary(),
      },
    };
  } catch {
    return {
      status: 500,
      body: {
        ok: false,
        error: "Terjadi gangguan sementara saat memproses balasan percakapan.",
      },
    };
  }
}
