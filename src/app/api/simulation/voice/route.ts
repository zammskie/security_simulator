import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  defaultClonedVoiceService,
  readVoiceClipFallbackEnabled,
  validateVoiceRequestBody,
} from "@/features/sim/voice-service";
import {
  PREVIEW_ROLE_COOKIE,
  PREVIEW_STUDENT_COOKIE,
} from "@/lib/config";
import { defaultAssessmentStore } from "@/lib/services/assessment-store";
import { defaultSimulatorDebugStore } from "@/lib/services/simulator-debug-store";

export const maxDuration = 30;

const VOICE_RATE_WINDOW_MS = 60_000;
const VOICE_RATE_MAX_REQUESTS = 25;
const voiceRateBuckets = new Map<string, number[]>();

function isVoiceRateLimited(actorKey: string, nowMs = Date.now()): boolean {
  const prev = voiceRateBuckets.get(actorKey) ?? [];
  const active = prev.filter((ts) => nowMs - ts < VOICE_RATE_WINDOW_MS);
  if (active.length >= VOICE_RATE_MAX_REQUESTS) {
    voiceRateBuckets.set(actorKey, active);
    return true;
  }
  active.push(nowMs);
  voiceRateBuckets.set(actorKey, active);
  return false;
}

/**
 * POST /api/simulation/voice
 * Menerima `{ text, sessionId, attemptId?, turnIndex?, callDirection?, disableClipFallback? }`,
 * memverifikasi sesi pengguna & batas laju per aktor, memanggil penyedia layanan suara server,
 * mencatat `voice_source` di store server khusus guru/penelitian, dan mengembalikan audio siap putar.
 */
export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          ok: false,
          code: "INVALID_JSON",
          error: "Isi permintaan JSON tidak valid.",
        },
        { status: 400 },
      );
    }

    const parsed = validateVoiceRequestBody(body);
    const cookieStore = await cookies();
    const rawRole = cookieStore.get(PREVIEW_ROLE_COOKIE)?.value;
    const rawStudentId = cookieStore.get(PREVIEW_STUDENT_COOKIE)?.value;
    const hasSessionCookie = rawRole === "student" || rawRole === "admin";

    const resolvedAttemptId = parsed.valid
      ? parsed.payload.attemptId ||
        parsed.payload.sessionId.replace(/-call-\d+$/, "")
      : "";
    const storedEduSession = resolvedAttemptId
      ? defaultSimulatorDebugStore.getServerSessionRecord(resolvedAttemptId)
      : null;
    const knownAssessmentRecord =
      resolvedAttemptId.startsWith("att-exam-")
        ? (defaultAssessmentStore.getAttemptRecordForServerCheck?.(
            resolvedAttemptId,
          ) ?? null)
        : null;
    const hasKnownAssessment = Boolean(knownAssessmentRecord);
    const voiceScenarioId =
      storedEduSession?.scenarioId ?? knownAssessmentRecord?.scenarioId;

    if (!hasSessionCookie && !storedEduSession && !hasKnownAssessment) {
      return NextResponse.json(
        {
          ok: false,
          code: "UNAUTHORIZED",
          error: "Sesi pengguna aktif diperlukan untuk layanan suara.",
        },
        { status: 401 },
      );
    }

    if (
      rawRole === "student" &&
      rawStudentId &&
      storedEduSession &&
      storedEduSession.userId !== "anon-student" &&
      storedEduSession.userId !== rawStudentId
    ) {
      return NextResponse.json(
        {
          ok: false,
          code: "FORBIDDEN",
          error: "Sesi suara ini bukan milik akunmu.",
        },
        { status: 403 },
      );
    }

    const actorKey =
      rawStudentId ||
      storedEduSession?.userId ||
      resolvedAttemptId ||
      rawRole ||
      "unknown";
    if (isVoiceRateLimited(actorKey)) {
      return NextResponse.json(
        {
          ok: false,
          code: "RATE_LIMITED",
          error: "Terlalu banyak permintaan suara dalam waktu singkat.",
        },
        { status: 429 },
      );
    }

    const disableClipFallback =
      !readVoiceClipFallbackEnabled() ||
      Boolean(
        body &&
          typeof body === "object" &&
          (body as Record<string, unknown>).disableClipFallback === true,
      );

    const outcome = await defaultClonedVoiceService.synthesize({
      body,
      scenarioId: voiceScenarioId,
    });

    if (parsed.valid) {
      const { text, sessionId, turnIndex } = parsed.payload;
      defaultSimulatorDebugStore.recordVoiceTurnTelemetry({
        attemptId: resolvedAttemptId,
        callId: sessionId,
        turnIndex: turnIndex ?? 0,
        text,
        voiceSource: outcome.ok
          ? "tts"
          : disableClipFallback
            ? "none"
            : "clip",
        fallbackReason: outcome.ok ? null : outcome.code,
        voiceProvider: outcome.ok ? outcome.provider : null,
        voiceName: outcome.ok ? outcome.voiceName : null,
      });
    }

    if (!outcome.ok) {
      return NextResponse.json(
        {
          ok: false,
          code: outcome.code,
          error: outcome.error,
        },
        { status: outcome.status },
      );
    }

    const bodyBuffer = outcome.audioBytes.buffer.slice(
      outcome.audioBytes.byteOffset,
      outcome.audioBytes.byteOffset + outcome.audioBytes.byteLength,
    ) as ArrayBuffer;

    return new Response(bodyBuffer, {
      status: 200,
      headers: {
        "Content-Type": outcome.contentType,
        "Cache-Control": "private, max-age=3600",
        "X-Voice-Cache": outcome.cacheHit ? "HIT" : "MISS",
        "X-Voice-Hash": outcome.hash,
        "X-Voice-Session-Count": String(outcome.sessionCallCount),
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        code: "VOICE_INTERNAL_ERROR",
        error: err instanceof Error ? err.message : "Internal error",
      },
      { status: 500 },
    );
  }
}
