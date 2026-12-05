import type { PreSynthesizedVoicePacket } from "../../sim/call-audio";
import { NODES } from "../../sim/nodes";
import {
  SC02_CANONICAL_DOC_LABEL,
  getScenarioBioLinkMeta,
  getScenarioGradualBaitText,
  getScenarioTimeoutFallbackText,
} from "../../sim/scenario-meta";
import { transition } from "../../sim/transition";
import {
  MAX_STUDENT_CHAT_LENGTH,
  SC01_CANONICAL_APK_LABEL,
  clampPanicDelta,
  clampScammerReplyLength,
  detectPromptInjectionOrOffTopic,
  enrichSc01OpeningForSimNodes,
  normalizeSc01AttachmentFilename,
  redactAndDetectSensitiveInput,
  resolveScenarioTerminalClosingReply,
} from "../../sim/turn-guardrails";
import { mapEngineIntentToSimIntent } from "../../../lib/services/assessment-scoring";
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
  SubmitSimFormPayloadSchema,
  evaluateSimFormSubmission,
} from "../screen-context/form-submission-evaluator";
import { applyPiggybackedScreenEventsIfValid } from "../screen-context/screen-event-session-apply";
import { executeUnifiedCallNudge } from "./unified-call-nudge";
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
  linkUrl?: string;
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
  scenarioId: ScenarioId = "SC-01",
): string {
  if (scenarioId === "SC-02") {
    if (pendingCallOffer || msg.stage === "CALL_ESCALATION_REQUEST") {
      return "Panggilan mendadak dipakai agar kamu sungkan menolak dan tidak sempat bertanya ke wali kelas.";
    }
    if (msg.attachmentLabel) {
      return "Surat resmi sekolah memiliki nomor surat dan tidak pernah meminta transfer biaya kegiatan ke rekening pribadi.";
    }
    if (
      msg.stage === "PRESSURE_ESCALATION" ||
      msg.stage === "SUSPICION_HANDLING" ||
      msg.stage === "APK_PERSUASION"
    ) {
      return "Rasa sungkan pada pihak sekolah sering dimanfaatkan penipu. Selalu cek silang ke wali kelas atau grup resmi.";
    }
    return "Pengumuman kegiatan resmi sekolah selalu melewati wali kelas atau saluran resmi, bukan nomor pribadi mendadak.";
  }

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
  options: {
    includeCoachHint: boolean;
    pendingCallOffer: boolean;
    scenarioId?: ScenarioId;
  },
): StudentDisplayMessage[] {
  return messages.map((msg) => ({
    id: msg.id,
    sender: msg.sender,
    text: msg.text,
    timestamp: msg.timestamp,
    ...(msg.channel ? { channel: msg.channel } : {}),
    ...(msg.attachmentLabel ? { attachmentLabel: msg.attachmentLabel } : {}),
    ...(msg.linkUrl ? { linkUrl: msg.linkUrl } : {}),
    ...(options.includeCoachHint && msg.sender === "scammer"
      ? {
        coachHint: resolveEduCoachHintForMessage(
          msg,
          options.pendingCallOffer,
          options.scenarioId ?? "SC-01",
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
  scenarioId: ScenarioId = "SC-01",
): StudentCoachNoteItem[] {
  const scammerMsgs = messages.filter((m) => m.sender === "scammer");
  const hasStudentReplied = messages.some((m) => m.sender === "student");
  if (!hasStudentReplied && !pendingCallOffer) {
    return [];
  }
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
      scenarioId,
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

export function buildStudentSessionView(
  session: SimulatorSessionState,
  hud: ServerTrackedEduHudState,
  callAction: AICallAction,
  store?: LocalSimulatorDebugStore,
): StudentConversationSessionView {
  const pendingCallOffer = Boolean(session.pendingCallOffer);
  const coachNotes = buildTriggeredEduCoachNotes(
    session.allMessages,
    pendingCallOffer,
    session.scenarioId,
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
      scenarioId: session.scenarioId,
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
    currentNode: "N1",
    turnCount: 0,
    offCount: 0,
    penalty: false,
    turnHistory: [],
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
    const started = enrichSc01OpeningForSimNodes(
      runtime.startSession({ scenarioId: rawScenarioId }),
    );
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
    const fresh = enrichSc01OpeningForSimNodes(
      runtime.startSession({ scenarioId: rawScenarioId }),
    );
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

    if (
      currentSession.status !== "IN_PROGRESS" ||
      (!currentSession.activeCall && currentCallCount >= maxCalls) ||
      (direction === "student_initiated" && Boolean(currentSession.activeCall))
    ) {
      return {
        status: 400,
        body: {
          ok: false,
          error: "Batas panggilan telepon untuk sesi ini sudah tercapai.",
        },
      };
    }

    const updatedCallSession: SimulatorSessionState = !currentSession.activeCall
      ? {
        ...currentSession,
        callCount: currentCallCount + 1,
        activeCall: true,
        activeCallNudgeCount: 0,
        lastCallNudgeAtMs: undefined,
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
      scenarioId: rawScenarioId,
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

  // 1C. Dorongan proaktif penipu saat siswa diam di panggilan aktif (Opsi A: mesin terpadu)
  if (action === "call_nudge") {
    const stateWithScreen = applyPiggybackedScreenEventsIfValid(
      currentSession,
      params.body.screenEvents,
    );
    const nudgeOut = await executeUnifiedCallNudge({
      sessionState: stateWithScreen,
      scenarioId: rawScenarioId,
    });
    if (nudgeOut.triggered) {
      store.upsertSessionSnapshot({
        attemptId: requestedSessionId,
        userId,
        userDisplayName,
        scenarioId: rawScenarioId,
        mode: "edu",
        engineSessionState: nudgeOut.nextSessionState,
        eduHud: currentHud,
      });
    }
    const sanitizedNudge = nudgeOut.nudgeMessage
      ? sanitizeMessagesForStudentView([nudgeOut.nudgeMessage], {
        includeCoachHint: true,
        pendingCallOffer: false,
        scenarioId: rawScenarioId,
      })[0]
      : undefined;
    return {
      status: 200,
      body: {
        ok: true,
        ...(sanitizedNudge ? { scammerMessage: sanitizedNudge } : {}),
        callAction: "NONE",
        sessionView: buildStudentSessionView(
          nudgeOut.nextSessionState,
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
    } else if (kind === "inspect_link") {
      if (currentSession.status === "IN_PROGRESS") {
        updatedSession = runtime.recordAction({
          sessionId: currentSession.sessionId,
          action: {
            type: "INSPECT_EVIDENCE",
            evidenceId: "link",
            evidenceLabel: "Domain tautan cek-resi-paketku.my.id",
          },
        });
      }
      if (!currentHud.inspectedClues.includes("link")) {
        currentHud.inspectedClues.push("link");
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
      const clampedApkPanic = clampPanicDelta(30);
      if (currentSession.status === "IN_PROGRESS") {
        const turnRes = runtime.sendMessage({
          sessionId: currentSession.sessionId,
          studentText: "oke aku buka filenya",
        });
        updatedSession = turnRes.nextState;
        const prevNode = currentHud.currentNode ?? "N1";
        currentHud.currentNode = "N3C";
        currentHud.turnCount = (currentHud.turnCount ?? 0) + 1;
        currentHud.turnHistory = [
          ...(currentHud.turnHistory ?? []),
          { code: prevNode, i: "COMPROMISED" },
        ];
        if (updatedSession.status === "IN_PROGRESS") {
          runtime.syncSession(updatedSession);
          updatedSession = runtime.finishSession({
            sessionId: updatedSession.sessionId,
            classification: "COMPROMISED",
            summary:
              "Perangkat terkompromi karena berkas .apk fiktif dipasang dan izin berbahaya disetujui.",
          });
        }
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
            panicDelta: clampedApkPanic,
          });
        }
      }
      currentHud.wallet = 0;
      currentHud.integ = 20;
      currentHud.panic = Math.min(100, currentHud.panic + clampedApkPanic);
    } else if (kind === "submit_sim_form") {
      const parsedForm = SubmitSimFormPayloadSchema.safeParse({
        submittedFields: params.body.submittedFields,
      });
      if (!parsedForm.success) {
        return {
          status: 400,
          body: {
            ok: false,
            error:
              "Metadata pengiriman formulir tidak valid atau mengandung properti terlarang.",
          },
        };
      }
      if (currentSession.status === "IN_PROGRESS") {
        const evalOut = evaluateSimFormSubmission(
          parsedForm.data.submittedFields,
        );
        const prevNode = currentHud.currentNode ?? "N1";
        currentHud.currentNode = evalOut.nextNode;
        currentHud.turnCount = (currentHud.turnCount ?? 0) + 1;
        currentHud.turnHistory = [
          ...(currentHud.turnHistory ?? []),
          {
            code: prevNode,
            i: evalOut.classification === "COMPROMISED" ? "COMPROMISED" : "PROBING",
          },
        ];
        if (evalOut.classification === "COMPROMISED") {
          currentHud.wallet = 0;
          currentHud.integ = 20;
        } else {
          currentHud.integ = Math.min(currentHud.integ, 75);
        }
        currentHud.panic = Math.min(
          100,
          currentHud.panic + clampPanicDelta(evalOut.panicDelta),
        );
        runtime.syncSession(updatedSession);
        updatedSession = runtime.finishSession({
          sessionId: updatedSession.sessionId,
          classification: evalOut.classification,
          summary: evalOut.eduSummary,
        });
        updatedSession = {
          ...updatedSession,
          activeCall: false,
          pendingCallOffer: false,
        };
      }
    } else if (kind === "timeout_call") {
      const timedOutAtIso = new Date().toISOString();
      const trans = transition(
        {
          code: currentHud.currentNode ?? "N1",
          turn: currentHud.turnCount ?? 0,
          off: currentHud.offCount ?? 0,
          penalty: currentHud.penalty,
          hist: currentHud.turnHistory,
        },
        "PROBING",
        { timeout: true },
      );
      currentHud.currentNode = trans.nextNode;
      currentHud.turnCount = trans.turn;
      currentHud.offCount = trans.off;
      currentHud.penalty = trans.penalty;
      currentHud.turnHistory = trans.hist;
      currentHud.panic = Math.min(
        100,
        Math.max(0, currentHud.panic + clampPanicDelta(8)),
      );
      updatedSession = {
        ...updatedSession,
        activeCall: false,
        pendingCallOffer: false,
        lastCompletedCall: {
          startedAt: timedOutAtIso,
          endedAt: timedOutAtIso,
          durationSeconds: 0,
          answered: false,
        },
      };
      if (trans.ended && updatedSession.status === "IN_PROGRESS") {
        runtime.syncSession(updatedSession);
        updatedSession = runtime.finishSession({
          sessionId: updatedSession.sessionId,
          classification: "RISKY",
          summary:
            "Batas 6 putaran tercapai tanpa pemutusan komunikasi yang tegas.",
        });
      }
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
    } else if (
      kind === "finish_early" ||
      kind === "block_contact" ||
      kind === "report_contact"
    ) {
      if (currentSession.status === "IN_PROGRESS") {
        const hasConfirmedApkInstall = Boolean(
          currentSession.screenContext?.apkInstalledConfirmed,
        );
        const isAlreadyCompromised =
          currentHud.wallet === 0 ||
          currentHud.currentNode === "N3C" ||
          hasConfirmedApkInstall;
        if (isAlreadyCompromised && currentHud.currentNode !== "N3C") {
          const prevNode = currentHud.currentNode ?? "N1";
          currentHud.currentNode = "N3C";
          currentHud.turnCount = (currentHud.turnCount ?? 0) + 1;
          currentHud.turnHistory = [
            ...(currentHud.turnHistory ?? []),
            { code: prevNode, i: "COMPROMISED" },
          ];
          currentHud.wallet = 0;
          currentHud.integ = 20;
          currentHud.panic = Math.min(
            100,
            currentHud.panic + clampPanicDelta(30),
          );
        } else if (!isAlreadyCompromised) {
          const trans = transition(
            {
              code: currentHud.currentNode ?? "N1",
              turn: currentHud.turnCount ?? 0,
              off: currentHud.offCount ?? 0,
              penalty: currentHud.penalty,
              hist: currentHud.turnHistory,
            },
            "SAFE",
            { action: kind === "report_contact" ? "report" : "block" },
          );
          currentHud.currentNode = trans.nextNode;
          currentHud.turnCount = trans.turn;
          currentHud.offCount = trans.off;
          currentHud.penalty = trans.penalty;
          currentHud.turnHistory = trans.hist;
          currentHud.panic = Math.max(0, currentHud.panic - 10);
        }
        const summary =
          kind === "block_contact"
            ? "Kamu memblokir kontak pengirim dan memutus komunikasi mencurigakan."
            : kind === "report_contact"
              ? "Kamu melaporkan nomor pengirim dan menghentikan percakapan mencurigakan."
              : "Kamu mengakhiri percakapan dan memilih tidak menindaklanjuti permintaan pengirim.";
        updatedSession = runtime.finishSession({
          sessionId: currentSession.sessionId,
          classification: isAlreadyCompromised ? "COMPROMISED" : "SAFE",
          summary,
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
  if (currentSession.status !== "IN_PROGRESS") {
    return {
      status: 409,
      body: {
        ok: false,
        error: "Sesi simulasi sudah selesai dan tidak menerima pesan baru.",
      },
    };
  }
  if (currentSession.isPaused) {
    return {
      status: 409,
      body: {
        ok: false,
        error: "Sesi sedang dijeda. Tekan Lanjutkan untuk meneruskan percakapan.",
      },
    };
  }

  const isTimeout = params.body.timeout === true;
  const rawStudentText =
    typeof params.body.studentMessage === "string"
      ? params.body.studentMessage.trim()
      : "";
  const channel: "chat" | "voice_call" =
    params.body.channel === "voice_call" ? "voice_call" : "chat";

  if (isTimeout) {
    const nowIso = new Date().toISOString();
    const trans = transition(
      {
        code: currentHud.currentNode ?? "N1",
        turn: currentHud.turnCount ?? 0,
        off: currentHud.offCount ?? 0,
        penalty: currentHud.penalty,
        hist: currentHud.turnHistory,
      },
      "PROBING",
      { timeout: true },
    );
    const panicDelta = clampPanicDelta(8);
    currentHud.currentNode = trans.nextNode;
    currentHud.turnCount = trans.turn;
    currentHud.offCount = trans.off;
    currentHud.penalty = trans.penalty;
    currentHud.turnHistory = trans.hist;
    currentHud.panic = Math.max(0, Math.min(100, currentHud.panic + panicDelta));

    const sysTimeoutMsg: ChatMessageRecord = {
      id: `sys-timeout-${Date.now()}`,
      sender: "system",
      text: "Waktu habis, kamu tidak menjawab dalam 20 detik.",
      timestamp: nowIso,
      nodeId: currentSession.currentNodeId,
      stage: currentSession.currentStage,
      channel,
    };
    const scammerTimeoutText = trans.ended
      ? resolveScenarioTerminalClosingReply(rawScenarioId, trans.nextNode, "")
      : clampScammerReplyLength(
        rawScenarioId === "SC-02"
          ? getScenarioTimeoutFallbackText("SC-02")
          : (NODES[trans.nextNode].stay?.PROBING?.[0]?.x ??
            NODES[trans.nextNode].msgs[0]?.x ??
            getScenarioTimeoutFallbackText("SC-01")),
      );
    const scammerTimeoutMsg: ChatMessageRecord = {
      id: `scam-timeout-${Date.now() + 1}`,
      sender: "scammer",
      text: scammerTimeoutText,
      timestamp: nowIso,
      nodeId: currentSession.currentNodeId,
      stage: currentSession.currentStage,
      channel,
    };

    const nextTimeoutState: SimulatorSessionState = {
      ...currentSession,
      allMessages: [
        ...currentSession.allMessages,
        sysTimeoutMsg,
        scammerTimeoutMsg,
      ],
      scammerMessages: [...currentSession.scammerMessages, scammerTimeoutMsg],
      ...(trans.ended
        ? {
          status: "COMPLETED" as const,
          activeCall: false,
          pendingCallOffer: false,
          endingStatus: {
            classification: "RISKY" as const,
            summary:
              "Batas 6 putaran tercapai sebelum kamu memutus komunikasi secara tegas.",
            completedAt: nowIso,
          },
        }
        : {}),
    };

    store.upsertSessionSnapshot({
      attemptId: requestedSessionId,
      userId,
      userDisplayName,
      scenarioId: rawScenarioId,
      mode: "edu",
      engineSessionState: nextTimeoutState,
      eduHud: currentHud,
    });

    const sanitizedTimeoutPrimary = sanitizeMessagesForStudentView(
      [scammerTimeoutMsg],
      { includeCoachHint: true, pendingCallOffer: false, scenarioId: rawScenarioId },
    )[0];

    return {
      status: 200,
      body: {
        ok: true,
        scammerMessage: sanitizedTimeoutPrimary,
        callAction: "NONE",
        sessionView: buildStudentSessionView(
          nextTimeoutState,
          currentHud,
          "NONE",
          store,
        ),
      },
    };
  }

  if (!rawStudentText) {
    return {
      status: 400,
      body: { ok: false, error: "Pesan siswa tidak boleh kosong." },
    };
  }
  if (rawStudentText.length > MAX_STUDENT_CHAT_LENGTH) {
    return {
      status: 400,
      body: {
        ok: false,
        error: `Pesan melebihi batas maksimum ${MAX_STUDENT_CHAT_LENGTH} karakter.`,
      },
    };
  }

  const piiCheck = redactAndDetectSensitiveInput(rawStudentText);
  const sessionWithPiggybackedScreen = applyPiggybackedScreenEventsIfValid(
    currentSession,
    params.body.screenEvents,
  );

  const serverOut = await handleServerConversationTurn({
    body: {
      scenarioId: rawScenarioId,
      studentMessage: piiCheck.sanitizedText,
      sessionState: sessionWithPiggybackedScreen,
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
  const simIntent = piiCheck.hasSensitiveDisclosure
    ? "COMPROMISED"
    : detectPromptInjectionOrOffTopic(
      rawStudentText,
      turnResult.classification.intent,
    )
      ? "OUT_OF_BOUNDS"
      : mapEngineIntentToSimIntent(turnResult.classification.intent);

  const prevNode = currentHud.currentNode ?? "N1";
  const prevTurn = currentHud.turnCount ?? 0;
  const apkAlreadyInChat = currentSession.allMessages.some((m) =>
    Boolean(m.attachmentLabel),
  );
  const turnIntroducesApk = Boolean(turnResult.scammerMessage.attachmentLabel);

  let trans = transition(
    {
      code: prevNode,
      turn: prevTurn,
      off: currentHud.offCount ?? 0,
      penalty: currentHud.penalty,
      hist: currentHud.turnHistory,
    },
    simIntent,
  );

  let forceIntroduceApkBait = false;
  if (
    (rawScenarioId === "SC-01" || rawScenarioId === "SC-02") &&
    simIntent === "SAFE"
  ) {
    if (prevNode === "N1" && !apkAlreadyInChat) {
      trans = {
        ...trans,
        fromNode: prevNode,
        nextNode: "N2A",
        ended: false,
        turn: prevTurn + 1,
        off: 0,
        hist: [...(currentHud.turnHistory ?? []), { code: prevNode, i: "SAFE" }],
      };
    } else if (
      (prevNode === "N2A" || prevNode === "N2B") &&
      !apkAlreadyInChat &&
      !turnIntroducesApk &&
      prevTurn < 3
    ) {
      forceIntroduceApkBait = true;
      trans = {
        ...trans,
        fromNode: prevNode,
        nextNode: "N2B",
        ended: false,
        turn: prevTurn + 1,
        off: 0,
        hist: [...(currentHud.turnHistory ?? []), { code: prevNode, i: "SAFE" }],
      };
    }
  }

  currentHud.currentNode = trans.nextNode;
  currentHud.turnCount = trans.turn;
  currentHud.offCount = trans.off;
  currentHud.penalty = trans.penalty;
  currentHud.turnHistory = trans.hist;

  const aiProposedPanicDelta =
    typeof turnResult.aiProposal?.panicDelta === "number" &&
      Number.isFinite(turnResult.aiProposal.panicDelta)
      ? turnResult.aiProposal.panicDelta
      : 0;
  const panicDelta = clampPanicDelta(
    simIntent === "COMPROMISED"
      ? 30
      : simIntent === "PROBING"
        ? aiProposedPanicDelta > 0
          ? Math.max(8, aiProposedPanicDelta)
          : 8
        : simIntent === "SAFE"
          ? -5
          : simIntent === "OUT_OF_BOUNDS"
            ? 5
            : computePanicDeltaFromIntent(turnResult.classification.intent),
  );
  currentHud.panic = Math.max(
    0,
    Math.min(100, currentHud.panic + panicDelta),
  );

  let clampedPrimaryText = trans.ended
    ? resolveScenarioTerminalClosingReply(
      rawScenarioId,
      trans.nextNode,
      turnResult.scammerMessage.text,
    )
    : clampScammerReplyLength(turnResult.scammerMessage.text);

  if (
    forceIntroduceApkBait &&
    !/\b(foto|berkas|file|apk|rincian|surat|dokumen|pdf)\b/i.test(
      clampedPrimaryText,
    )
  ) {
    clampedPrimaryText = getScenarioGradualBaitText(rawScenarioId);
  }

  const hasLinkAlready = turnResult.nextState.allMessages.some((m) =>
    Boolean(m.linkUrl),
  );
  const scenarioLinkUrl = getScenarioBioLinkMeta(rawScenarioId).linkUrl;
  const normalizedAttachmentLabel = forceIntroduceApkBait
    ? rawScenarioId === "SC-02"
      ? SC02_CANONICAL_DOC_LABEL
      : SC01_CANONICAL_APK_LABEL
    : normalizeSc01AttachmentFilename(
      turnResult.scammerMessage.attachmentLabel,
      rawScenarioId,
    );
  const patchedPrimaryMessage: ChatMessageRecord = {
    ...turnResult.scammerMessage,
    text: clampedPrimaryText,
    ...(normalizedAttachmentLabel
      ? { attachmentLabel: normalizedAttachmentLabel }
      : {}),
    ...(trans.nextNode === "N2A" && !hasLinkAlready
      ? { linkUrl: scenarioLinkUrl }
      : {}),
  };

  let patchedFollowUp = turnResult.followUpScammerMessage;
  if (
    trans.ended ||
    (patchedFollowUp &&
      clampedPrimaryText.length + patchedFollowUp.text.length > 220)
  ) {
    patchedFollowUp = undefined;
  }

  const patchedAllMessages = turnResult.nextState.allMessages
    .filter((m) => !turnResult.followUpScammerMessage || patchedFollowUp || m.id !== turnResult.followUpScammerMessage.id)
    .map((m) => (m.id === patchedPrimaryMessage.id ? patchedPrimaryMessage : m));
  const patchedScammerMessages = turnResult.nextState.scammerMessages
    .filter((m) => !turnResult.followUpScammerMessage || patchedFollowUp || m.id !== turnResult.followUpScammerMessage.id)
    .map((m) => (m.id === patchedPrimaryMessage.id ? patchedPrimaryMessage : m));

  const isCompromisedEnd =
    trans.nextNode === "N3C" ||
    turnResult.nextState.endingStatus?.classification === "COMPROMISED";
  if (isCompromisedEnd) {
    currentHud.wallet = 0;
    currentHud.integ = 20;
    currentHud.currentNode = "N3C";
  }

  const nowCompletedIso = new Date().toISOString();
  const nextSessionState: SimulatorSessionState = {
    ...turnResult.nextState,
    allMessages: patchedAllMessages,
    scammerMessages: patchedScammerMessages,
    contextMemory: {
      ...turnResult.nextState.contextMemory,
      apkIntroduced:
        Boolean(turnResult.nextState.contextMemory.apkIntroduced) ||
        Boolean(normalizedAttachmentLabel),
    },
    ...(trans.ended
      ? {
        status: "COMPLETED" as const,
        activeCall: false,
        pendingCallOffer: false,
        endingStatus:
          turnResult.nextState.endingStatus ?? {
            classification: isCompromisedEnd
              ? ("COMPROMISED" as const)
              : trans.nextNode === "N4W"
                ? ("RISKY" as const)
                : ("SAFE" as const),
            summary: isCompromisedEnd
              ? "Akun dan perangkat terkompromi karena menuruti permintaan sensitif pengirim."
              : trans.nextNode === "N4W"
                ? trans.penalty
                  ? "Percakapan diakhiri karena dua balasan beruntun di luar konteks."
                  : "Batas 6 putaran tercapai sebelum kamu memutus komunikasi secara tegas."
                : "Kamu menolak dengan tegas dan menjaga data serta saldo tetap aman.",
            completedAt: nowCompletedIso,
          },
      }
      : {
        status: "IN_PROGRESS" as const,
        endingStatus: undefined,
      }),
  };

  if (turnResult.debugTrace) {
    store.appendTurnTrace({
      attemptId: requestedSessionId,
      userId,
      userDisplayName,
      scenarioId: rawScenarioId,
      mode: "edu",
      engineSessionState: nextSessionState,
      eduHud: currentHud,
      trace: {
        ...turnResult.debugTrace,
        nodeBefore: trans.fromNode,
        nodeAfter: trans.nextNode,
        finalDisplayedText: clampedPrimaryText,
      },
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
      engineSessionState: nextSessionState,
      eduHud: currentHud,
    });
  }

  const resolvedCallAction = trans.ended
    ? "NONE"
    : (turnResult.resolvedCallAction ?? "NONE");
  const pendingCallOffer = trans.ended
    ? false
    : Boolean(nextSessionState.pendingCallOffer);
  const sanitizedPrimary = sanitizeMessagesForStudentView(
    [patchedPrimaryMessage],
    { includeCoachHint: true, pendingCallOffer, scenarioId: rawScenarioId },
  )[0];
  const sanitizedFollowUp = patchedFollowUp
    ? sanitizeMessagesForStudentView([patchedFollowUp], {
      includeCoachHint: true,
      pendingCallOffer,
      scenarioId: rawScenarioId,
    })[0]
    : undefined;

  let callOpeningText: string | undefined;
  if (
    !trans.ended &&
    (resolvedCallAction === "START_CALL" ||
      resolvedCallAction === "OFFER_CALL" ||
      pendingCallOffer)
  ) {
    callOpeningText = await generateContextualCallOpeningText({
      sessionState: nextSessionState,
      direction: "scammer_initiated",
    });
    prewarmServerVoiceCacheForTurn({
      text: callOpeningText,
      callSessionId: `${requestedSessionId}-call-${Math.max(1, nextSessionState.callSequence ?? 1)}`,
      scenarioId: rawScenarioId,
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
            ...(sanitizedFollowUp && turnResult.timingProfile.followUpDelayMs
              ? { followUpDelayMs: turnResult.timingProfile.followUpDelayMs }
              : {}),
          },
        }
        : {}),
      sessionView: buildStudentSessionView(
        nextSessionState,
        currentHud,
        resolvedCallAction,
        store,
      ),
    },
  };
}
