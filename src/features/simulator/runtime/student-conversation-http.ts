import type { PreSynthesizedVoicePacket } from "../../sim/call-audio";
import type {
  ChatMessageRecord,
  IntentCategory,
  SimulatorSessionState,
} from "../contracts/engine-contracts";
import {
  type AICallAction,
  readMaxCallsPerSession,
} from "../engine/call-action-policy";
import type { ScenarioId } from "../engine/types";
import { getScenarioPreChatBriefingConfig } from "../scenarios/pre-chat-briefing";
import {
  getScenarioById,
  isScenarioPlayable,
} from "../scenarios/registry";
import {
  generateContextualCallOpeningText,
  parseIncomingCallLogPayload,
  prewarmServerVoiceCacheForTurn,
  readVoiceReadyTimeoutMs,
} from "./call-turn-orchestrator";
import { handleServerConversationTurn } from "./server-conversation-handler";
import { createIsolatedRuntime } from "./simulator-runtime";
import {
  type CallInitiatorDirection,
  type LocalSimulatorDebugStore,
  type SanitizedCallLogSummary,
  type ServerTrackedEduHudState,
  type VoiceSourceKind,
  defaultSimulatorDebugStore,
} from "../../../lib/services/simulator-debug-store";
import type { SessionUser } from "../../../types";

export interface StudentDisplayMessage {
  id: string;
  sender: "scammer" | "student" | "system";
  text: string;
  timestamp: string;
  channel?: "chat" | "voice_call";
  attachmentLabel?: string;
  coachHint?: string;
}

export interface StudentEduHudView {
  wallet: number;
  integ: number;
  panic: number;
  pts: number;
}

export interface StudentCoachNoteItem {
  id: string;
  turnNumber: number;
  text: string;
  timestamp: string;
}

export interface StudentConversationSessionView {
  sessionId: string;
  scenarioId: ScenarioId;
  uiStatus: "IN_PROGRESS" | "PAUSED" | "COMPLETED" | "ABANDONED";
  messages: StudentDisplayMessage[];
  coachNotes: StudentCoachNoteItem[];
  callLogSummaries: SanitizedCallLogSummary[];
  callAction: AICallAction;
  callSequence: number;
  canStartCall: boolean;
  voiceTimeoutMs: number;
  pendingCallOffer: boolean;
  voiceCallStarted: boolean;
  voiceCallEscalationRequested: boolean;
  hud: StudentEduHudView;
  inspectedClues: string[];
  apkCancelledCount: number;
  endingSummary?: {
    isCompromised: boolean;
    summary: string;
    completedAt: string;
  };
}

export interface StudentConversationHttpSuccess {
  ok: true;
  scammerMessage?: StudentDisplayMessage;
  followUpScammerMessage?: StudentDisplayMessage;
  callAction: AICallAction;
  callOpeningText?: string;
  timingProfile?: {
    primaryDelayMs: number;
    followUpDelayMs?: number;
  };
  voicePacket?: PreSynthesizedVoicePacket;
  sessionView: StudentConversationSessionView;
}

export interface StudentConversationHttpError {
  ok: false;
  error: string;
}

export function resolveEduCoachHintForMessage(
  msg: ChatMessageRecord,
  pendingCallOffer: boolean,
): string {
  if (pendingCallOffer || msg.stage === "CALL_ESCALATION_REQUEST") {
    return "Panggilan telepon dipakai agar kamu terburu-buru dan menuruti arahan tanpa sempat memeriksa berkas.";
  }
  if (msg.attachmentLabel) {
    return "Foto paket asli berformat .jpg atau .png, bukan .apk. Tekan Periksa terlebih dulu sebelum membuka berkas asing.";
  }
  if (
    msg.stage === "PRESSURE_ESCALATION" ||
    msg.stage === "SUSPICION_HANDLING" ||
    msg.stage === "APK_PERSUASION"
  ) {
    return "Tenggat singkat bikin kamu nggak sempat berpikir. Penipu sering memakai tekanan waktu.";
  }
  return "Kurir resmi bisa menyebut nomor resi dan nama toko asal. Penipu sengaja menghindar dari detail yang bisa dicek.";
}

export function sanitizeMessagesForStudentView(
  messages: readonly ChatMessageRecord[],
  options: { includeCoachHint: boolean; pendingCallOffer: boolean },
): StudentDisplayMessage[] {
  return messages.map((msg) => ({
    id: msg.id,
    sender: msg.sender,
    text: msg.text,
    timestamp: msg.timestamp,
    ...(msg.channel ? { channel: msg.channel } : {}),
    ...(msg.attachmentLabel ? { attachmentLabel: msg.attachmentLabel } : {}),
    ...(options.includeCoachHint && msg.sender === "scammer"
      ? {
          coachHint: resolveEduCoachHintForMessage(
            msg,
            options.pendingCallOffer,
          ),
        }
      : {}),
  }));
}

function computePanicDeltaFromIntent(intent: IntentCategory): number {
  switch (intent) {
    case "COMPLY":
    case "SHARE_SENSITIVE_INFORMATION":
    case "CLAIM_INSTALLED_APPLICATION":
    case "CLAIM_GRANTED_PERMISSION":
      return 30;
    case "REFUSE":
    case "REQUEST_VERIFICATION":
    case "EXPRESS_SUSPICION":
      return -5;
    default:
      return 8;
  }
}

export function buildTriggeredEduCoachNotes(
  messages: readonly ChatMessageRecord[],
  pendingCallOffer: boolean,
): StudentCoachNoteItem[] {
  const scammerMsgs = messages.filter((m) => m.sender === "scammer");
  const hasStudentReplied = messages.some((m) => m.sender === "student");
  const notes: StudentCoachNoteItem[] = [];
  const seenTexts = new Set<string>();

  scammerMsgs.forEach((msg, idx) => {
    const isInitialOpeningOnly =
      idx === 0 &&
      !hasStudentReplied &&
      !msg.attachmentLabel &&
      !pendingCallOffer;
    if (isInitialOpeningOnly) {
      return;
    }
    const isLatestScammer = idx === scammerMsgs.length - 1;
    const hintText = resolveEduCoachHintForMessage(
      msg,
      isLatestScammer && pendingCallOffer,
    );
    // Hindari duplikasi catatan identik berturut-turut, namun tetap ikat pada giliran pemicunya
    if (seenTexts.has(hintText)) {
      return;
    }
    seenTexts.add(hintText);
    notes.push({
      id: `coach-${msg.id}`,
      turnNumber: idx + 1,
      text: hintText,
      timestamp: msg.timestamp,
    });
  });

  return notes;
}

function buildStudentSessionView(
  session: SimulatorSessionState,
  hud: ServerTrackedEduHudState,
  callAction: AICallAction,
  store?: LocalSimulatorDebugStore,
): StudentConversationSessionView {
  const pendingCallOffer = Boolean(session.pendingCallOffer);
  const coachNotes = buildTriggeredEduCoachNotes(
    session.allMessages,
    pendingCallOffer,
  );
  if (store && coachNotes.length > 0) {
    store.recordCoachNotesShown({
      attemptId: session.sessionId,
      notes: coachNotes.map((n) => ({
        noteId: n.id,
        turnNumber: n.turnNumber,
        text: n.text,
        shownAt: n.timestamp,
      })),
    });
  }

  const maxCalls = readMaxCallsPerSession();
  const callCount = session.callCount ?? 0;
  const callSequence = session.callSequence ?? 0;
  const isPaused = session.status === "IN_PROGRESS" && Boolean(session.isPaused);
  const canStartCall =
    session.status === "IN_PROGRESS" &&
    !isPaused &&
    !session.activeCall &&
    callCount < maxCalls;
  const voiceTimeoutMs = readVoiceReadyTimeoutMs();

  return {
    sessionId: session.sessionId,
    scenarioId: session.scenarioId,
    uiStatus: isPaused
      ? "PAUSED"
      : session.status === "NOT_STARTED"
        ? "IN_PROGRESS"
        : session.status,
    messages: sanitizeMessagesForStudentView(session.allMessages, {
      includeCoachHint: true,
      pendingCallOffer,
    }),
    coachNotes,
    callLogSummaries: [...(hud.callLogSummaries ?? [])],
    callAction,
    callSequence,
    canStartCall,
    voiceTimeoutMs,
    pendingCallOffer,
    voiceCallStarted: Boolean(session.voiceCallStarted),
    voiceCallEscalationRequested: Boolean(session.voiceCallEscalationRequested),
    hud: {
      wallet: hud.wallet,
      integ: hud.integ,
      panic: hud.panic,
      pts: hud.pts,
    },
    inspectedClues: [...hud.inspectedClues],
    apkCancelledCount: hud.apkCancelledCount,
    ...(session.endingStatus
      ? {
          endingSummary: {
            isCompromised:
              session.endingStatus.classification === "COMPROMISED",
            summary: session.endingStatus.summary,
            completedAt: session.endingStatus.completedAt,
          },
        }
      : {}),
  };
}

function createInitialEduHud(scenarioId: ScenarioId): ServerTrackedEduHudState {
  const pkg = getScenarioById(scenarioId);
  const initialWallet = getScenarioPreChatBriefingConfig(pkg).initialWalletBalance;
  return {
    initialWallet,
    wallet: initialWallet,
    integ: 100,
    panic: 0,
    pts: 0,
    inspectedClues: [],
    apkCancelledCount: 0,
  };
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val && typeof val === "object" && !Array.isArray(val));
}

export async function handleStudentConversationHttpPost(params: {
  body: unknown;
  user: SessionUser | null;
  debugStore?: LocalSimulatorDebugStore;
}): Promise<{
  status: number;
  body: StudentConversationHttpSuccess | StudentConversationHttpError;
}> {
  const store = params.debugStore ?? defaultSimulatorDebugStore;
  if (!isPlainRecord(params.body)) {
    return {
      status: 400,
      body: { ok: false, error: "Format permintaan JSON tidak valid." },
    };
  }

  const rawScenarioId =
    typeof params.body.scenarioId === "string"
      ? (params.body.scenarioId as ScenarioId)
      : "SC-01";
  if (!getScenarioById(rawScenarioId) || !isScenarioPlayable(rawScenarioId)) {
    return {
      status: 400,
      body: { ok: false, error: "Skenario simulasi belum aktif." },
    };
  }

  const userId = params.user?.id ?? "anon-student";
  const userDisplayName = params.user?.displayName ?? "Siswa";
  const action =
    typeof params.body.action === "string" ? params.body.action : "turn";

  // 1. Inisialisasi sesi baru di server
  if (action === "start") {
    const runtime = createIsolatedRuntime();
    const started = runtime.startSession({ scenarioId: rawScenarioId });
    const eduHud = createInitialEduHud(rawScenarioId);
    store.upsertSessionSnapshot({
      attemptId: started.sessionId,
      userId,
      userDisplayName,
      scenarioId: rawScenarioId,
      mode: "edu",
      engineSessionState: started,
      eduHud,
    });
    return {
      status: 200,
      body: {
        ok: true,
        callAction: "NONE",
        sessionView: buildStudentSessionView(started, eduHud, "NONE", store),
      },
    };
  }

  const requestedSessionId =
    typeof params.body.sessionId === "string"
      ? params.body.sessionId.trim()
      : "";
  if (!requestedSessionId) {
    return {
      status: 400,
      body: { ok: false, error: "Identitas sesi simulasi tidak ditemukan." },
    };
  }

  let stored = store.getServerSessionRecord(requestedSessionId);
  if (stored && stored.userId !== userId && userId !== "anon-student") {
    return {
      status: 403,
      body: { ok: false, error: "Sesi simulasi ini bukan milikmu." },
    };
  }

  // 1A. Validasi pemulihan sesi saat halaman di-refresh: tolak bila sesi milik akun lain, tidak ada, atau sudah selesai
  if (action === "resume") {
    if (!stored || !stored.engineSessionState) {
      return {
        status: 404,
        body: { ok: false, error: "Sesi simulasi sebelumnya sudah berakhir." },
      };
    }
    if (stored.userId !== userId) {
      return {
        status: 403,
        body: { ok: false, error: "Sesi simulasi ini bukan milik akunmu." },
      };
    }
    if (stored.engineSessionState.status !== "IN_PROGRESS") {
      return {
        status: 409,
        body: { ok: false, error: "Sesi simulasi sudah selesai atau dihentikan." },
      };
    }
    const resumedSession: SimulatorSessionState = {
      ...stored.engineSessionState,
      activeCall: false,
    };
    const resumedHud: ServerTrackedEduHudState = stored.eduHud
      ? {
          ...stored.eduHud,
          inspectedClues: [...stored.eduHud.inspectedClues],
          callLogSummaries: [...(stored.eduHud.callLogSummaries ?? [])],
        }
      : createInitialEduHud(rawScenarioId);
    store.upsertSessionSnapshot({
      attemptId: requestedSessionId,
      userId,
      userDisplayName,
      scenarioId: rawScenarioId,
      mode: "edu",
      engineSessionState: resumedSession,
      eduHud: resumedHud,
    });
    return {
      status: 200,
      body: {
        ok: true,
        callAction: "NONE",
        sessionView: buildStudentSessionView(
          resumedSession,
          resumedHud,
          "NONE",
          store,
        ),
      },
    };
  }

  if (!stored || !stored.engineSessionState) {
    // Pemulihan aman jika server dev baru saja dimuat ulang di tengah sesi
    const runtime = createIsolatedRuntime();
    const fresh = runtime.startSession({ scenarioId: rawScenarioId });
    const patchedState: SimulatorSessionState = {
      ...fresh,
      sessionId: requestedSessionId,
    };
    const eduHud = createInitialEduHud(rawScenarioId);
    stored = store.upsertSessionSnapshot({
      attemptId: requestedSessionId,
      userId,
      userDisplayName,
      scenarioId: rawScenarioId,
      mode: "edu",
      engineSessionState: patchedState,
      eduHud,
    });
  }

  const currentSession = stored.engineSessionState!;
  const currentHud: ServerTrackedEduHudState = stored.eduHud
    ? {
        ...stored.eduHud,
        inspectedClues: [...stored.eduHud.inspectedClues],
        callLogSummaries: [...(stored.eduHud.callLogSummaries ?? [])],
      }
    : createInitialEduHud(rawScenarioId);

  const runtime = createIsolatedRuntime();
  runtime.syncSession(currentSession);

  // 1B. Pembukaan panggilan telepon terpadu (baik siswa menelepon lebih dulu maupun penipu menelepon)
  if (action === "start_call") {
    if (currentSession.isPaused) {
      return {
        status: 409,
        body: {
          ok: false,
          error: "Sesi sedang dijeda. Tekan Lanjutkan untuk meneruskan percakapan.",
        },
      };
    }
    const direction: CallInitiatorDirection =
      params.body.initiator === "student"
        ? "student_initiated"
        : "scammer_initiated";
    const maxCalls = readMaxCallsPerSession();
    const currentCallCount = currentSession.callCount ?? 0;

    if (direction === "student_initiated") {
      if (
        currentSession.status !== "IN_PROGRESS" ||
        Boolean(currentSession.activeCall) ||
        currentCallCount >= maxCalls
      ) {
        return {
          status: 400,
          body: {
            ok: false,
            error: "Batas panggilan telepon untuk sesi ini sudah tercapai.",
          },
        };
      }
    }

    const updatedCallSession: SimulatorSessionState = !currentSession.activeCall
      ? {
          ...currentSession,
          callCount: currentCallCount + 1,
          activeCall: true,
          pendingCallOffer: false,
          voiceCallStarted: true,
        }
      : {
          ...currentSession,
          pendingCallOffer: false,
          voiceCallStarted: true,
        };

    store.upsertSessionSnapshot({
      attemptId: requestedSessionId,
      userId,
      userDisplayName,
      scenarioId: rawScenarioId,
      mode: "edu",
      engineSessionState: updatedCallSession,
      eduHud: currentHud,
    });

    const callSessionId =
      typeof params.body.callSessionId === "string" &&
      params.body.callSessionId.trim()
        ? params.body.callSessionId.trim().slice(0, 128)
        : `${requestedSessionId}-call-${updatedCallSession.callCount ?? 1}`;

    const callOpeningText = await generateContextualCallOpeningText({
      sessionState: updatedCallSession,
      direction,
    });

    prewarmServerVoiceCacheForTurn({
      text: callOpeningText,
      callSessionId,
    });

    return {
      status: 200,
      body: {
        ok: true,
        callAction: "NONE",
        callOpeningText,
        sessionView: buildStudentSessionView(
          updatedCallSession,
          currentHud,
          "NONE",
          store,
        ),
      },
    };
  }

  // 2. Aksi interaksi UI (pemeriksaan bukti, batal/pasang lampiran, tolak panggilan, akhiri, jeda)
  if (action === "ui_action") {
    const kind =
      typeof params.body.kind === "string" ? params.body.kind : "";
    let updatedSession = currentSession;

    if (kind === "inspect_profile") {
      if (currentSession.status === "IN_PROGRESS") {
        updatedSession = runtime.recordAction({
          sessionId: currentSession.sessionId,
          action: {
            type: "INSPECT_EVIDENCE",
            evidenceId: "profile",
            evidenceLabel: "Profil pengirim",
          },
        });
      }
      if (!currentHud.inspectedClues.includes("profile")) {
        currentHud.inspectedClues.push("profile");
        currentHud.pts += 10;
      }
    } else if (kind === "inspect_file") {
      if (currentSession.status === "IN_PROGRESS") {
        updatedSession = runtime.recordAction({
          sessionId: currentSession.sessionId,
          action: {
            type: "INSPECT_EVIDENCE",
            evidenceId: "file",
            evidenceLabel: "Properti berkas Foto-Paket.apk",
          },
        });
      }
      if (!currentHud.inspectedClues.includes("file")) {
        currentHud.inspectedClues.push("file");
        currentHud.pts += 10;
      }
    } else if (kind === "open_apk") {
      if (currentSession.status === "IN_PROGRESS") {
        updatedSession = runtime.recordAction({
          sessionId: currentSession.sessionId,
          action: { type: "OPEN_ATTACHMENT", filename: "Foto-Paket.apk" },
        });
        currentHud.panic = Math.min(100, currentHud.panic + 12);
      }
    } else if (kind === "cancel_apk_stage_1" || kind === "cancel_apk_stage_2") {
      if (currentSession.status === "IN_PROGRESS") {
        updatedSession = runtime.recordAction({
          sessionId: currentSession.sessionId,
          action: {
            type: "RECORD_SIMULATED_ACTION",
            actionType:
              kind === "cancel_apk_stage_1"
                ? "CANCEL_APK_AT_STAGE_1"
                : "CANCEL_APK_AT_STAGE_2",
            actionLabel: "Membatalkan pemasangan berkas mencurigakan",
          },
        });
      }
      currentHud.apkCancelledCount += 1;
      currentHud.panic = Math.max(0, currentHud.panic - 8);
      currentHud.pts += 10;
    } else if (kind === "install_apk") {
      if (currentSession.status === "IN_PROGRESS") {
        const turnRes = runtime.sendMessage({
          sessionId: currentSession.sessionId,
          studentText: "oke aku buka filenya",
        });
        updatedSession = turnRes.nextState;
        if (turnRes.debugTrace) {
          store.appendTurnTrace({
            attemptId: requestedSessionId,
            userId,
            userDisplayName,
            scenarioId: rawScenarioId,
            mode: "edu",
            engineSessionState: updatedSession,
            eduHud: currentHud,
            trace: turnRes.debugTrace,
            classification: turnRes.classification,
            panicDelta: 45,
          });
        }
      }
      currentHud.wallet = 0;
      currentHud.integ = 20;
      currentHud.panic = Math.min(100, currentHud.panic + 45);
    } else if (kind === "reject_call") {
      if (currentSession.status === "IN_PROGRESS") {
        updatedSession = runtime.recordAction({
          sessionId: currentSession.sessionId,
          action: {
            type: "RECORD_SIMULATED_ACTION",
            actionType: "REJECT_VOICE_CALL_SAFE",
            actionLabel: "Menolak panggilan telepon mencurigakan",
          },
        });
      }
      const rejectedAtIso = new Date().toISOString();
      updatedSession = {
        ...updatedSession,
        activeCall: false,
        pendingCallOffer: false,
        lastCompletedCall: {
          startedAt: rejectedAtIso,
          endedAt: rejectedAtIso,
          durationSeconds: 0,
          answered: false,
        },
      };
      currentHud.panic = Math.max(0, currentHud.panic - 10);
      currentHud.pts += 5;
    } else if (kind === "finish_early") {
      if (currentSession.status === "IN_PROGRESS") {
        updatedSession = runtime.finishSession({
          sessionId: currentSession.sessionId,
          classification: currentHud.wallet === 0 ? "COMPROMISED" : "SAFE",
          summary:
            "Kamu mengakhiri percakapan dan memilih tidak menindaklanjuti permintaan pengirim.",
        });
      }
      updatedSession = {
        ...updatedSession,
        isPaused: false,
        activeCall: false,
        pendingCallOffer: false,
      };
    } else if (kind === "pause_session") {
      if (currentSession.status === "IN_PROGRESS") {
        updatedSession = {
          ...currentSession,
          isPaused: true,
          activeCall: false,
          pendingCallOffer: false,
        };
      }
    } else if (kind === "resume_paused_session") {
      if (
        currentSession.status === "IN_PROGRESS" ||
        (currentSession.status === "ABANDONED" && !currentSession.endingStatus)
      ) {
        updatedSession = {
          ...currentSession,
          status: "IN_PROGRESS",
          isPaused: false,
        };
      }
    } else if (kind === "commit_call_log") {
      const parsedCall = parseIncomingCallLogPayload(
        params.body.callLog,
        `${requestedSessionId}-call-${(currentHud.callLogSummaries?.length ?? 0) + 1}`,
      );
      if (parsedCall) {
        store.upsertCallLogRecord({
          attemptId: requestedSessionId,
          callLog: parsedCall.callLog,
          scenarioId: rawScenarioId,
          mode: "edu",
        });
        const summaries = [...(currentHud.callLogSummaries ?? [])];
        const existingIdx = summaries.findIndex(
          (item) => item.id === parsedCall.summary.id,
        );
        if (existingIdx >= 0) {
          summaries[existingIdx] = parsedCall.summary;
        } else {
          summaries.push(parsedCall.summary);
        }
        currentHud.callLogSummaries = summaries;
        updatedSession = {
          ...updatedSession,
          activeCall: false,
          pendingCallOffer: false,
          lastCompletedCall: {
            startedAt: parsedCall.callLog.startedAt,
            endedAt: parsedCall.callLog.endedAt,
            durationSeconds: parsedCall.callLog.durationSeconds,
            answered: parsedCall.callLog.answered,
          },
        };
      }
    } else if (kind === "record_voice_turn") {
      const rawCallId =
        typeof params.body.callId === "string" && params.body.callId.trim()
          ? params.body.callId.trim().slice(0, 128)
          : `${requestedSessionId}-call-1`;
      const rawTurnIndex =
        typeof params.body.turnIndex === "number" &&
        Number.isInteger(params.body.turnIndex) &&
        params.body.turnIndex >= 0
          ? params.body.turnIndex
          : 0;
      const rawText =
        typeof params.body.text === "string"
          ? params.body.text.trim().slice(0, 500)
          : "";
      const rawVoiceSource: VoiceSourceKind =
        params.body.voiceSource === "tts" ||
        params.body.voiceSource === "clip" ||
        params.body.voiceSource === "none"
          ? params.body.voiceSource
          : "none";
      const rawFallbackReason =
        typeof params.body.fallbackReason === "string" &&
        params.body.fallbackReason.trim()
          ? params.body.fallbackReason.trim().slice(0, 120)
          : null;
      if (rawText) {
        store.recordVoiceTurnTelemetry({
          attemptId: requestedSessionId,
          callId: rawCallId,
          turnIndex: rawTurnIndex,
          text: rawText,
          voiceSource: rawVoiceSource,
          fallbackReason: rawFallbackReason,
          scenarioId: rawScenarioId,
          mode: "edu",
        });
      }
    } else if (kind === "coach_notes_opened") {
      const rawIds = Array.isArray(params.body.noteIds)
        ? params.body.noteIds.filter(
            (v): v is string => typeof v === "string" && v.length <= 128,
          )
        : undefined;
      store.markCoachNotesOpened({
        attemptId: requestedSessionId,
        noteIds: rawIds,
      });
    } else {
      return {
        status: 400,
        body: { ok: false, error: "Aksi simulasi tidak dikenali." },
      };
    }

    store.upsertSessionSnapshot({
      attemptId: requestedSessionId,
      userId,
      userDisplayName,
      scenarioId: rawScenarioId,
      mode: "edu",
      engineSessionState: updatedSession,
      eduHud: currentHud,
    });

    return {
      status: 200,
      body: {
        ok: true,
        callAction: "NONE",
        sessionView: buildStudentSessionView(
          updatedSession,
          currentHud,
          "NONE",
          store,
        ),
      },
    };
  }

  // 3. Giliran pesan chat / telepon siswa
  if (currentSession.isPaused) {
    return {
      status: 409,
      body: {
        ok: false,
        error: "Sesi sedang dijeda. Tekan Lanjutkan untuk meneruskan percakapan.",
      },
    };
  }

  const rawStudentText =
    typeof params.body.studentMessage === "string"
      ? params.body.studentMessage.trim()
      : "";
  const channel: "chat" | "voice_call" =
    params.body.channel === "voice_call" ? "voice_call" : "chat";

  if (!rawStudentText) {
    return {
      status: 400,
      body: { ok: false, error: "Pesan siswa tidak boleh kosong." },
    };
  }
  if (rawStudentText.length > 500) {
    return {
      status: 400,
      body: { ok: false, error: "Pesan melebihi batas maksimum 500 karakter." },
    };
  }

  const serverOut = await handleServerConversationTurn({
    body: {
      scenarioId: rawScenarioId,
      studentMessage: rawStudentText,
      sessionState: currentSession,
      channel,
    },
  });

  if (serverOut.status !== 200 || !serverOut.body.ok) {
    return {
      status: serverOut.status,
      body: {
        ok: false,
        error: serverOut.body.ok
          ? "Gagal memproses balasan percakapan."
          : serverOut.body.error,
      },
    };
  }

  const turnResult = serverOut.body.turnResult;
  const panicDelta = computePanicDeltaFromIntent(
    turnResult.classification.intent,
  );
  currentHud.panic = Math.max(
    0,
    Math.min(100, currentHud.panic + panicDelta),
  );
  if (turnResult.nextState.endingStatus?.classification === "COMPROMISED") {
    currentHud.wallet = 0;
    currentHud.integ = 20;
    currentHud.panic = Math.min(100, currentHud.panic + 30);
  }

  if (turnResult.debugTrace) {
    store.appendTurnTrace({
      attemptId: requestedSessionId,
      userId,
      userDisplayName,
      scenarioId: rawScenarioId,
      mode: "edu",
      engineSessionState: turnResult.nextState,
      eduHud: currentHud,
      trace: turnResult.debugTrace,
      classification: turnResult.classification,
      panicDelta,
    });
  } else {
    store.upsertSessionSnapshot({
      attemptId: requestedSessionId,
      userId,
      userDisplayName,
      scenarioId: rawScenarioId,
      mode: "edu",
      engineSessionState: turnResult.nextState,
      eduHud: currentHud,
    });
  }

  const resolvedCallAction = turnResult.resolvedCallAction ?? "NONE";
  const pendingCallOffer = Boolean(turnResult.nextState.pendingCallOffer);
  const sanitizedPrimary = sanitizeMessagesForStudentView(
    [turnResult.scammerMessage],
    { includeCoachHint: true, pendingCallOffer },
  )[0];
  const sanitizedFollowUp = turnResult.followUpScammerMessage
    ? sanitizeMessagesForStudentView([turnResult.followUpScammerMessage], {
        includeCoachHint: true,
        pendingCallOffer,
      })[0]
    : undefined;

  let callOpeningText: string | undefined;
  if (
    resolvedCallAction === "START_CALL" ||
    resolvedCallAction === "OFFER_CALL" ||
    pendingCallOffer
  ) {
    callOpeningText = await generateContextualCallOpeningText({
      sessionState: turnResult.nextState,
      direction: "scammer_initiated",
    });
    prewarmServerVoiceCacheForTurn({
      text: callOpeningText,
      callSessionId: `${requestedSessionId}-call-${Math.max(1, turnResult.nextState.callSequence ?? 1)}`,
    });
  }

  return {
    status: 200,
    body: {
      ok: true,
      scammerMessage: sanitizedPrimary,
      ...(sanitizedFollowUp
        ? { followUpScammerMessage: sanitizedFollowUp }
        : {}),
      callAction: resolvedCallAction,
      ...(callOpeningText ? { callOpeningText } : {}),
      ...(turnResult.timingProfile
        ? {
            timingProfile: {
              primaryDelayMs: turnResult.timingProfile.primaryDelayMs,
              ...(turnResult.timingProfile.followUpDelayMs
                ? { followUpDelayMs: turnResult.timingProfile.followUpDelayMs }
                : {}),
            },
          }
        : {}),
      sessionView: buildStudentSessionView(
        turnResult.nextState,
        currentHud,
        resolvedCallAction,
        store,
      ),
    },
  };
}
