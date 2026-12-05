import type {
  SanitizedStudentAssessmentRuntimeView,
  SessionUser,
} from "../../../types";
import {
  AssessmentHttpError,
  type LocalAssessmentStore,
  defaultAssessmentStore,
} from "../../../lib/services/assessment-store";
import {
  type LocalSimulatorDebugStore,
  defaultSimulatorDebugStore,
} from "../../../lib/services/simulator-debug-store";
import type { AICallAction } from "../engine/call-action-policy";
import { ScreenEventBatchRequestSchema } from "../screen-context/screen-context-schema";
import {
  applyPiggybackedScreenEventsIfValid,
  evaluateAndApplyScreenEventsOnSession,
} from "../screen-context/screen-event-session-apply";
import {
  type StudentConversationSessionView,
  buildStudentSessionView,
} from "./student-conversation-http";

export { applyPiggybackedScreenEventsIfValid, evaluateAndApplyScreenEventsOnSession };

const RATE_LIMIT_BURST_WINDOW_MS = 1000;
const RATE_LIMIT_BURST_MAX = 3;
const RATE_LIMIT_MINUTE_WINDOW_MS = 60_000;
const RATE_LIMIT_MINUTE_MAX = 35;

const rateLimitBuckets = new Map<string, number[]>();

export function resetScreenEventRateLimitForTests(): void {
  rateLimitBuckets.clear();
}

export function checkScreenEventRateLimit(
  bucketKey: string,
  nowMs = Date.now(),
): { allowed: boolean; retryAfterMs: number } {
  const existing = rateLimitBuckets.get(bucketKey) ?? [];
  const withinMinute = existing.filter(
    (ts) => nowMs - ts < RATE_LIMIT_MINUTE_WINDOW_MS,
  );
  const withinBurst = withinMinute.filter(
    (ts) => nowMs - ts < RATE_LIMIT_BURST_WINDOW_MS,
  );

  if (withinBurst.length >= RATE_LIMIT_BURST_MAX) {
    const oldest = withinBurst[0] ?? nowMs;
    return {
      allowed: false,
      retryAfterMs: Math.max(
        200,
        RATE_LIMIT_BURST_WINDOW_MS - (nowMs - oldest),
      ),
    };
  }
  if (withinMinute.length >= RATE_LIMIT_MINUTE_MAX) {
    const oldest = withinMinute[0] ?? nowMs;
    return {
      allowed: false,
      retryAfterMs: Math.max(
        1000,
        RATE_LIMIT_MINUTE_WINDOW_MS - (nowMs - oldest),
      ),
    };
  }

  withinMinute.push(nowMs);
  rateLimitBuckets.set(bucketKey, withinMinute);
  return { allowed: true, retryAfterMs: 0 };
}

export type UnifiedScreenEventHttpBody =
  | {
      ok: true;
      callAction: AICallAction;
      sessionView?: StudentConversationSessionView;
      runtimeView?: SanitizedStudentAssessmentRuntimeView;
    }
  | {
      ok: false;
      error: string;
    };

export async function handleUnifiedScreenEventPost(params: {
  body: unknown;
  user: SessionUser | null;
  debugStore?: LocalSimulatorDebugStore;
  assessmentStore?: LocalAssessmentStore;
  nowMs?: number;
  env?: Record<string, string | undefined>;
}): Promise<{ status: number; body: UnifiedScreenEventHttpBody }> {
  const { user } = params;
  if (!user || user.role !== "student") {
    return {
      status: 403,
      body: {
        ok: false,
        error: "Akses ditolak (403): event layar hanya untuk sesi siswa aktif.",
      },
    };
  }

  const parsed = ScreenEventBatchRequestSchema.safeParse(params.body);
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        ok: false,
        error:
          "Format event konteks layar tidak valid atau mengandung properti terlarang.",
      },
    };
  }

  const nowMs = params.nowMs ?? Date.now();
  const { mode, scenarioId, sessionId, events } = parsed.data;

  const rl = checkScreenEventRateLimit(`${user.id}:${sessionId}`, nowMs);
  if (!rl.allowed) {
    return {
      status: 429,
      body: {
        ok: false,
        error: "Terlalu banyak event layar. Coba lagi sebentar.",
      },
    };
  }

  if (mode === "exam") {
    const aStore = params.assessmentStore ?? defaultAssessmentStore;
    try {
      const out = aStore.applyStudentScreenEvents(user, sessionId, events, {
        nowMs,
        env: params.env,
      });
      return {
        status: 200,
        body: {
          ok: true,
          callAction: out.callAction,
          ...(out.callAction === "OFFER_CALL"
            ? { runtimeView: out.runtimeView }
            : {}),
        },
      };
    } catch (err) {
      if (err instanceof AssessmentHttpError) {
        return {
          status: err.status,
          body: { ok: false, error: err.message },
        };
      }
      return {
        status: 500,
        body: { ok: false, error: "Gagal memproses event layar asesmen." },
      };
    }
  }

  const store = params.debugStore ?? defaultSimulatorDebugStore;
  const record = store.getServerSessionRecord(sessionId);
  if (!record || record.userId !== user.id || !record.engineSessionState) {
    return {
      status: 403,
      body: {
        ok: false,
        error:
          "Akses ditolak (403): sesi simulasi tidak ditemukan atau bukan milikmu.",
      },
    };
  }

  if (
    record.engineSessionState.status !== "IN_PROGRESS" ||
    record.engineSessionState.isPaused
  ) {
    return {
      status: 200,
      body: { ok: true, callAction: "NONE" },
    };
  }

  const out = evaluateAndApplyScreenEventsOnSession({
    sessionState: record.engineSessionState,
    scenarioId,
    events,
    nowMs,
    env: params.env,
  });

  store.upsertSessionSnapshot({
    attemptId: sessionId,
    userId: user.id,
    userDisplayName: user.displayName,
    scenarioId,
    mode: "edu",
    engineSessionState: out.nextSessionState,
    eduHud: record.eduHud,
  });

  return {
    status: 200,
    body: {
      ok: true,
      callAction: out.callAction,
      ...(out.callAction === "OFFER_CALL" && record.eduHud
        ? {
            sessionView: buildStudentSessionView(
              out.nextSessionState,
              record.eduHud,
              out.callAction,
              store,
            ),
          }
        : {}),
    },
  };
}
