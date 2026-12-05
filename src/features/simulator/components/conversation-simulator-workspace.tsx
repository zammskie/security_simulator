"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import {
  type ApkTrapSessionModel,
  advanceApkTrapToPermissions,
  cancelApkTrapBeforeDisclosure,
  closeApkDisclosureModal,
  completeApkTrapInstallation,
  createApkTrapSessionModel,
  openApkTrapModal,
  openTextCompromiseDisclosure,
} from "../../sim/apk-trap";
import { ApkTrapModal } from "../../sim/apk-trap-modal";
import { MinimizedCallBar } from "../../sim/minimized-call-bar";
import {
  type PreSynthesizedVoicePacket,
  getCallAudioSingleton,
} from "../../sim/call-audio";
import type {
  CommittedCallSessionPayload,
  ResolvedVoiceTurnTelemetry,
} from "../../sim/incoming-call-player";
import type { SimMode } from "../../sim/score";
import { getScenarioAttachmentMeta } from "../../sim/scenario-meta";
import { computeHumanChatPacingMs } from "../../sim/turn-guardrails";
import { cn } from "../../../lib/cn";
import type { AICallAction } from "../engine/call-action-policy";
import type { ScenarioId } from "../engine/types";
import type {
  ApkStep,
  SafeFieldMetadata,
} from "../screen-context/screen-context-schema";
import type {
  StudentConversationHttpError,
  StudentConversationHttpSuccess,
  StudentConversationSessionView,
} from "../runtime/student-conversation-http";
import {
  formatFinalWalletSummaryLine,
  getScenarioPreChatBriefingConfig,
  resolvePreChatBriefingView,
} from "../scenarios/pre-chat-briefing";
import { getScenarioById } from "../scenarios/registry";
import { ChatComposerBar } from "./chat-composer-bar";
import { PreChatBriefingSheet } from "./pre-chat-briefing-sheet";
import { reportEduAttempt } from "./report-edu-attempt";
import { SimulatedDataFormStage } from "./simulated-data-form-stage";
import { SimulatorCompanionPanel } from "./simulator-companion-panel";
import { SimulatorHudBar } from "./simulator-hud-bar";
import { useSimulationCallContext } from "./simulation-call-context";
import { useScreenContextSync } from "./use-screen-context-sync";
import {
  type FeedMessageItem,
  SimulatorMessageFeed,
} from "./simulator-message-feed";
import {
  MAX_ACTIVE_SESSION_IDLE_MS,
  getActiveSessionStorageKey,
  purgeLegacyUnscopedSimulatorStorage,
} from "./active-session-storage";

/**
 * Pemberitahuan privasi simulasi: teks balasan dikirim ke penyedia layanan suara
 * dan suara penipu dihasilkan komputer (bukan rekaman manusia).
 */
interface PersistedActiveSimulatorSnapshotV3 {
  userId: string;
  savedAtMs: number;
  sessionView: StudentConversationSessionView;
  apkTrap: ApkTrapSessionModel;
}

export function ConversationSimulatorWorkspace({
  scenarioId,
  userId = "anon-student",
  voiceConfigured = true,
  initialMode = "edu",
  onNavigateBack,
}: {
  scenarioId: ScenarioId;
  userId?: string;
  voiceConfigured?: boolean;
  initialMode?: SimMode;
  onNavigateBack?: () => void;
}) {
  const pkg = getScenarioById(scenarioId);
  const preChatConfig = getScenarioPreChatBriefingConfig(pkg);
  const scenarioInitialWallet = preChatConfig.initialWalletBalance;

  const [sessionView, setSessionView] =
    useState<StudentConversationSessionView | null>(null);
  const [apkTrap, setApkTrap] = useState(() =>
    createApkTrapSessionModel(initialMode, scenarioInitialWallet),
  );
  const [pendingStudentMsg, setPendingStudentMsg] =
    useState<FeedMessageItem | null>(null);
  const [highlightWalletOnce, setHighlightWalletOnce] = useState(false);
  const [lastCallAction, setLastCallAction] = useState<AICallAction>("NONE");
  const [lastVoicePacket, setLastVoicePacket] =
    useState<PreSynthesizedVoicePacket | null>(null);
  const [serverCallOpeningText, setServerCallOpeningText] = useState<
    string | undefined
  >(undefined);
  const [seenCoachNoteIds, setSeenCoachNoteIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [inputText, setInputText] = useState("");
  const [isStarting, setIsStarting] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [isVoiceCallActive, setIsVoiceCallActive] = useState(false);
  const [isVoiceCallResponding, setIsVoiceCallResponding] = useState(false);
  const [callNudgeSeq, setCallNudgeSeq] = useState(0);
  const [isApkStageFocused, setIsApkStageFocused] = useState(false);
  const [isFormStageFocused, setIsFormStageFocused] = useState(false);
  const [guidedApkStep, setGuidedApkStep] = useState<ApkStep | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [studentSendScrollTrigger, setStudentSendScrollTrigger] = useState(0);

  const { miniSnapshot, callStatus, setActiveScreen, resetCallUiState } =
    useSimulationCallContext();

  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const isSendingRef = useRef(false);
  const lastEduReportKeyRef = useRef("");

  function cancelInFlightTurn() {
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    isSendingRef.current = false;
  }

  useEffect(() => {
    return () => {
      cancelInFlightTurn();
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  // Pulihkan sesi aktif HANYA jika milik akun siswa yang sama, belum kedaluwarsa, dan masih aktif di server
  useEffect(() => {
    purgeLegacyUnscopedSimulatorStorage();
    const storageKey = getActiveSessionStorageKey(scenarioId, userId);
    let cancelled = false;

    try {
      const raw = window.sessionStorage.getItem(storageKey);
      if (!raw) return undefined;
      const parsed = JSON.parse(raw) as Partial<PersistedActiveSimulatorSnapshotV3>;
      const isFreshSameUser =
        parsed.userId === userId &&
        typeof parsed.savedAtMs === "number" &&
        Date.now() - parsed.savedAtMs <= MAX_ACTIVE_SESSION_IDLE_MS &&
        parsed.sessionView &&
        parsed.sessionView.scenarioId === scenarioId &&
        (parsed.sessionView.uiStatus === "IN_PROGRESS" ||
          parsed.sessionView.uiStatus === "PAUSED");

      if (!isFreshSameUser || !parsed.sessionView) {
        window.sessionStorage.removeItem(storageKey);
        return undefined;
      }

      const restoredView: StudentConversationSessionView = {
        ...parsed.sessionView,
        callAction: "NONE",
      };
      const restoredApk = parsed.apkTrap;

      const t = setTimeout(() => {
        if (cancelled) return;
        setLastCallAction("NONE");
        setSessionView((curr) => curr ?? restoredView);
        if (restoredApk) {
          setApkTrap({
            ...restoredApk,
            initialWallet: restoredApk.initialWallet ?? scenarioInitialWallet,
          });
        }
        setFocusTrigger((n) => n + 1);
      }, 0);

      void fetch("/api/simulator/conversation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "resume",
          scenarioId,
          sessionId: restoredView.sessionId,
        }),
      })
        .then(async (res) => {
          if (cancelled) return;
          const data = (await res.json()) as
            | StudentConversationHttpSuccess
            | StudentConversationHttpError;
          if (!res.ok || !data.ok) {
            window.sessionStorage.removeItem(storageKey);
            setLastCallAction("NONE");
            setSessionView(null);
            return;
          }
          setLastCallAction("NONE");
          applySessionViewUpdate({
            ...data.sessionView,
            callAction: "NONE",
          });
        })
        .catch(() => {
          // Pertahankan tampilan lokal sementara bila jaringan lambat
        });

      return () => {
        cancelled = true;
        clearTimeout(t);
      };
    } catch {
      // Abaikan bila sessionStorage dibatasi
    }
    return undefined;
  }, [scenarioId, userId, scenarioInitialWallet]);

  // Simpan state tampilan yang sudah disanitasi ke sessionStorage per akun (tanpa menyimpan pemicu telepon aktif)
  useEffect(() => {
    if (!sessionView) return;
    const storageKey = getActiveSessionStorageKey(scenarioId, userId);
    try {
      if (
        sessionView.uiStatus === "IN_PROGRESS" ||
        sessionView.uiStatus === "PAUSED"
      ) {
        const snapshot: PersistedActiveSimulatorSnapshotV3 = {
          userId,
          savedAtMs: Date.now(),
          sessionView: {
            ...sessionView,
            callAction: "NONE",
          },
          apkTrap,
        };
        window.sessionStorage.setItem(storageKey, JSON.stringify(snapshot));
      } else {
        window.sessionStorage.removeItem(storageKey);
      }
    } catch {
      // Abaikan bila sessionStorage penuh
    }
  }, [sessionView, apkTrap, scenarioId, userId]);

  // Laporkan ringkasan Mode Edukasi untuk Beranda & Riwayat siswa
  useEffect(() => {
    if (!sessionView || apkTrap.mode !== "edu") return;
    const studentTurnCount = sessionView.messages.filter(
      (m) => m.sender === "student",
    ).length;
    if (
      studentTurnCount === 0 &&
      (sessionView.uiStatus === "IN_PROGRESS" ||
        sessionView.uiStatus === "PAUSED")
    ) {
      return;
    }

    const status: "in_progress" | "completed" | "abandoned" =
      sessionView.uiStatus === "IN_PROGRESS" ||
        sessionView.uiStatus === "PAUSED"
        ? "in_progress"
        : sessionView.uiStatus === "ABANDONED"
          ? "abandoned"
          : "completed";
    const outcome: "aman" | "terjebak" | undefined =
      status === "completed"
        ? sessionView.endingSummary?.isCompromised
          ? "terjebak"
          : "aman"
        : undefined;

    const coachTexts = (sessionView.coachNotes ?? []).map((n) => n.text);
    const key = `${sessionView.sessionId}|${status}|${outcome ?? ""}|${studentTurnCount}|${sessionView.inspectedClues.length}|${coachTexts.length}`;
    if (key === lastEduReportKeyRef.current) return;
    lastEduReportKeyRef.current = key;
    reportEduAttempt({
      sessionId: sessionView.sessionId,
      scenarioId: sessionView.scenarioId,
      status,
      turnCount: studentTurnCount,
      evidenceInspected: Math.min(10, sessionView.inspectedClues.length),
      outcome,
      coachNotes: coachTexts,
    });
  }, [sessionView, apkTrap.mode]);

  const scenarioFormConfig = pkg?.formConfiguration ?? null;
  const isApkStageOpen = apkTrap.modalStage !== "CLOSED";
  const showInlineApkStage = isApkStageOpen && isApkStageFocused;
  const showInlineFormStage = Boolean(
    scenarioFormConfig && isFormStageFocused && !showInlineApkStage,
  );
  const activeScreenSurface = showInlineFormStage
    ? "form"
    : showInlineApkStage
      ? "apk_install"
      : "chat";

  useEffect(() => {
    setActiveScreen(activeScreenSurface);
  }, [activeScreenSurface, setActiveScreen]);

  const {
    enqueueSafeEvent,
    recordApkRefused,
    recordApkAppOpened,
    requestFakeUiHelp,
    drainForTurn,
  } =
    useScreenContextSync({
      mode: "edu",
      scenarioId,
      sessionId: sessionView?.sessionId ?? null,
      isSessionActive: sessionView?.uiStatus === "IN_PROGRESS",
      isCallLive:
        callStatus === "ACTIVE_FULL" || callStatus === "ACTIVE_MINI",
      activeScreen: activeScreenSurface,
      apkStage: apkTrap.modalStage,
      guidedApkStep,
      onProactiveOfferReceived: (payload) => {
        if (payload.sessionView) {
          applySessionViewUpdate(payload.sessionView);
        }
        setLastCallAction(payload.callAction);
      },
    });

  const combinedMessages = useMemo<FeedMessageItem[]>(() => {
    const base: FeedMessageItem[] = sessionView
      ? sessionView.messages.map((m) => ({
        ...m,
        deliveryStatus: "delivered" as const,
      }))
      : [];
    if (pendingStudentMsg) {
      return [...base, pendingStudentMsg];
    }
    return base;
  }, [sessionView, pendingStudentMsg]);

  if (!pkg) {
    return null;
  }

  const isBriefingOpen = sessionView === null;
  const isPaused = sessionView?.uiStatus === "PAUSED";
  const isEnded = Boolean(
    sessionView &&
    (sessionView.uiStatus === "COMPLETED" ||
      sessionView.uiStatus === "ABANDONED"),
  );
  const isInactive = isBriefingOpen || isPaused || isEnded;
  const briefingView = resolvePreChatBriefingView(pkg, apkTrap.mode);

  function triggerInitialWalletHighlight() {
    if (highlightTimerRef.current) {
      clearTimeout(highlightTimerRef.current);
    }
    setHighlightWalletOnce(true);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightWalletOnce(false);
    }, 600);
  }

  function applySessionViewUpdate(nextView: StudentConversationSessionView) {
    setSessionView(nextView);
    setApkTrap((prev) => ({
      ...prev,
      hud: {
        wallet: nextView.hud.wallet,
        integ: nextView.hud.integ,
        panic: nextView.hud.panic,
        pts: nextView.hud.pts,
      },
      inspectedClues: {
        ...prev.inspectedClues,
        ...(nextView.inspectedClues.includes("profile") ? { profile: 1 } : {}),
        ...(nextView.inspectedClues.includes("file") ? { file: 1 } : {}),
        ...(nextView.inspectedClues.includes("link") ? { link: 1 } : {}),
      },
      ...(nextView.endingSummary?.isCompromised
        ? { ended: true, compromised: true, node: "N3C" as const }
        : {}),
    }));
  }

  async function postUiAction(
    kind: string,
    extraPayload?: Record<string, unknown>,
  ) {
    if (!sessionView) return;
    try {
      const res = await fetch("/api/simulator/conversation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ui_action",
          kind,
          scenarioId,
          sessionId: sessionView.sessionId,
          ...(extraPayload ?? {}),
        }),
      });
      const data = (await res.json()) as
        | StudentConversationHttpSuccess
        | StudentConversationHttpError;
      if (res.ok && data.ok) {
        applySessionViewUpdate(data.sessionView);
      }
    } catch {
      // Abaikan gangguan ringan pada aksi UI sekunder
    }
  }

  async function handleRequestCallOpening(
    initiator: "student" | "scammer",
    callSessionId: string,
  ): Promise<string | null> {
    if (!sessionView) return null;
    try {
      const res = await fetch("/api/simulator/conversation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start_call",
          initiator,
          callSessionId,
          scenarioId,
          sessionId: sessionView.sessionId,
        }),
      });
      const data = (await res.json()) as
        | StudentConversationHttpSuccess
        | StudentConversationHttpError;
      if (res.ok && data.ok) {
        applySessionViewUpdate(data.sessionView);
        if (data.callOpeningText) {
          setServerCallOpeningText(data.callOpeningText);
          return data.callOpeningText;
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  async function handleRequestProactiveNudge() {
    if (!sessionView || sessionView.uiStatus !== "IN_PROGRESS") return;
    if (isSendingRef.current || isVoiceCallResponding) return;
    const prevCount = sessionView.messages.filter(
      (m) => m.channel === "voice_call" && m.sender === "scammer",
    ).length;
    try {
      const pendingScreenEvents = drainForTurn();
      const res = await fetch("/api/simulator/conversation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "call_nudge",
          scenarioId,
          sessionId: sessionView.sessionId,
          ...(pendingScreenEvents.length > 0
            ? { screenEvents: pendingScreenEvents }
            : {}),
        }),
      });
      const data = (await res.json()) as
        | StudentConversationHttpSuccess
        | StudentConversationHttpError;
      if (res.ok && data.ok) {
        const nextCount = data.sessionView.messages.filter(
          (m) => m.channel === "voice_call" && m.sender === "scammer",
        ).length;
        applySessionViewUpdate(data.sessionView);
        if (nextCount > prevCount) {
          setCallNudgeSeq((n) => n + 1);
        }
      }
    } catch {
      // Abaikan gangguan jaringan ringan untuk dorongan proaktif
    }
  }

  function handleRecordVoiceTurn(info: ResolvedVoiceTurnTelemetry) {
    void postUiAction("record_voice_turn", {
      callId: info.callId,
      turnIndex: info.turnIndex,
      text: info.text,
      voiceSource: info.voiceSource,
      ...(info.fallbackReason ? { fallbackReason: info.fallbackReason } : {}),
    });
  }

  function handleCommitCallSession(payload: CommittedCallSessionPayload) {
    void postUiAction("commit_call_log", { callLog: payload });
  }

  function handleMarkCoachNotesViewed() {
    const notes = sessionView?.coachNotes ?? [];
    if (notes.length === 0) return;
    const unreadIds = notes
      .filter((n) => !seenCoachNoteIds.has(n.id))
      .map((n) => n.id);
    if (unreadIds.length === 0) return;
    setSeenCoachNoteIds((prev) => {
      const next = new Set(prev);
      for (const id of unreadIds) next.add(id);
      return next;
    });
    void postUiAction("coach_notes_opened", { noteIds: unreadIds });
  }

  async function handleConfirmStartFromBriefing() {
    if (isStarting) return;
    setIsStarting(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/simulator/conversation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          scenarioId,
        }),
      });
      const data = (await res.json()) as
        | StudentConversationHttpSuccess
        | StudentConversationHttpError;
      if (!res.ok || !data.ok) {
        setErrorMessage(
          !data.ok ? data.error : "Gagal membuka sesi simulasi. Silakan coba lagi.",
        );
        return;
      }
      const nextApkTrap = createApkTrapSessionModel(
        apkTrap.mode,
        scenarioInitialWallet,
      );
      setApkTrap(nextApkTrap);
      setPendingStudentMsg(null);
      setSeenCoachNoteIds(new Set());
      setLastCallAction("NONE");
      setLastVoicePacket(null);
      setServerCallOpeningText(undefined);
      setSessionView(data.sessionView);
      triggerInitialWalletHighlight();
      setFocusTrigger((n) => n + 1);
    } catch {
      setErrorMessage("Koneksi ke server terputus. Coba tekan Mulai kembali.");
    } finally {
      setIsStarting(false);
    }
  }

  function submitStudentTurnByChannel(
    rawText: string,
    channel: "chat" | "voice_call",
    isRetry = false,
    timeout = false,
  ) {
    if (!sessionView || sessionView.uiStatus !== "IN_PROGRESS") return;
    const trimmed = rawText.trim().slice(0, 200);
    if (!timeout && !trimmed) {
      setFocusTrigger((n) => n + 1);
      return;
    }

    // Jika sedang menunggu balasan sebelumnya: JANGAN kirim ganda dan JANGAN hapus draf ketikan baru!
    if (isSendingRef.current || isTyping || isVoiceCallResponding) {
      setFocusTrigger((n) => n + 1);
      return;
    }

    isSendingRef.current = true;
    const abortController = new AbortController();
    abortRef.current = abortController;
    const startedMs = Date.now();

    if (channel === "chat") {
      if (!isRetry || inputText.trim() === trimmed) {
        setInputText("");
      }
      getCallAudioSingleton().unlockOnUserGesture();
      setPendingStudentMsg({
        id: `opt-student-${startedMs}`,
        sender: "student",
        text: trimmed,
        timestamp: new Date().toISOString(),
        channel: "chat",
        deliveryStatus: "sending",
      });
      setIsTyping(false);
      setStudentSendScrollTrigger((n) => n + 1);
      setFocusTrigger((n) => n + 1);
    } else {
      setLastVoicePacket(null);
      setIsVoiceCallResponding(true);
    }
    setErrorMessage(null);

    void (async () => {
      try {
        const pendingScreenEvents = drainForTurn();
        const res = await fetch("/api/simulator/conversation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "turn",
            scenarioId,
            sessionId: sessionView.sessionId,
            studentMessage: trimmed,
            channel,
            ...(timeout ? { timeout: true } : {}),
            ...(pendingScreenEvents.length > 0
              ? { screenEvents: pendingScreenEvents }
              : {}),
          }),
          signal: abortController.signal,
        });

        if (abortController.signal.aborted) return;

        const data = (await res.json()) as
          | StudentConversationHttpSuccess
          | StudentConversationHttpError;

        if (!res.ok || !data.ok) {
          throw new Error(
            !data.ok
              ? data.error
              : "Gagal mengirim pesan. Silakan coba lagi.",
          );
        }

        // Server menerima pesan -> ubah centang 1 menjadi centang 2 seketika!
        if (channel === "chat") {
          setPendingStudentMsg((prev) =>
            prev ? { ...prev, deliveryStatus: "delivered" } : null,
          );
        }

        if (channel === "chat" && data.callAction !== "START_CALL") {
          const reducedMotion =
            typeof window !== "undefined" &&
            typeof window.matchMedia === "function" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          const replyText = data.scammerMessage?.text ?? "";
          const { readPauseMs, typingDurationMs } = computeHumanChatPacingMs(
            replyText,
            reducedMotion,
          );

          if (readPauseMs > 0) {
            await new Promise<void>((resolve) => {
              typingTimerRef.current = setTimeout(() => {
                typingTimerRef.current = null;
                resolve();
              }, readPauseMs);
            });
          }

          if (abortController.signal.aborted) return;

          if (typingDurationMs > 0) {
            setIsTyping(true);
            await new Promise<void>((resolve) => {
              typingTimerRef.current = setTimeout(() => {
                typingTimerRef.current = null;
                resolve();
              }, typingDurationMs);
            });
          }
        }

        if (abortController.signal.aborted) return;

        isSendingRef.current = false;
        abortRef.current = null;
        setPendingStudentMsg(null);
        setIsTyping(false);
        setIsVoiceCallResponding(false);
        setLastCallAction(data.callAction);
        setLastVoicePacket(data.voicePacket ?? null);
        if (data.callOpeningText) {
          setServerCallOpeningText(data.callOpeningText);
        }
        applySessionViewUpdate(data.sessionView);
        if (data.sessionView.endingSummary?.isCompromised) {
          setApkTrap((prev) => openTextCompromiseDisclosure(prev));
          setIsApkStageFocused(true);
        }
        if (channel === "chat") {
          setFocusTrigger((n) => n + 1);
        }
      } catch (err) {
        if (abortController.signal.aborted) return;
        isSendingRef.current = false;
        abortRef.current = null;
        setIsTyping(false);
        setIsVoiceCallResponding(false);

        if (channel === "chat") {
          setPendingStudentMsg((prev) =>
            prev
              ? { ...prev, deliveryStatus: "failed" }
              : {
                id: `opt-failed-${Date.now()}`,
                sender: "student",
                text: trimmed,
                timestamp: new Date().toISOString(),
                channel: "chat",
                deliveryStatus: "failed",
              },
          );
          // Kembalikan draf jika kolom masih kosong & pertahankan fokus
          setInputText((prev) => prev || trimmed);
          setFocusTrigger((n) => n + 1);
        } else {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : "Gagal mengirim balasan telepon.",
          );
        }
      }
    })();
  }

  function handleRetryFailedMessage(_msgId: string, failedText: string) {
    setPendingStudentMsg(null);
    submitStudentTurnByChannel(failedText, "chat", true);
  }

  function handleInspectSenderProfile() {
    setApkTrap((prev) => {
      if (prev.inspectedClues.profile) return prev;
      return {
        ...prev,
        inspectedClues: { ...prev.inspectedClues, profile: 1 },
        hud: { ...prev.hud, pts: prev.hud.pts + 10 },
      };
    });
    void postUiAction("inspect_profile");
  }

  function handleOpenApkFile(filename: string) {
    if (isInactive) return;
    if (scenarioFormConfig && !filename.toLowerCase().endsWith(".apk")) {
      setIsFormStageFocused(true);
      void postUiAction("open_apk");
      return;
    }
    setApkTrap((prev) =>
      prev.modalStage === "CLOSED" ? openApkTrapModal(prev, filename) : prev,
    );
    if (filename.toLowerCase().endsWith(".apk")) {
      setGuidedApkStep((prev) => prev ?? "opened");
    } else {
      setGuidedApkStep(null);
    }
    setIsApkStageFocused(true);
    void postUiAction("open_apk");
  }

  function handleOpenSimForm() {
    if (isInactive || !scenarioFormConfig) return;
    setIsFormStageFocused(true);
    void postUiAction("open_apk");
  }

  function handleCancelSimForm() {
    setIsFormStageFocused(false);
    setFocusTrigger((n) => n + 1);
  }

  function handleSubmitSimFormMetadata(submittedFields: SafeFieldMetadata[]) {
    if (isInactive) return;
    cancelInFlightTurn();
    setIsTyping(false);
    setPendingStudentMsg(null);
    setIsFormStageFocused(false);
    const hasHighRisk = submittedFields.some(
      (field) => field.risk === "tinggi" && field.status === "terisi",
    );
    if (hasHighRisk) {
      setApkTrap((prev) => completeApkTrapInstallation(prev));
      setIsApkStageFocused(true);
    }
    void postUiAction("submit_sim_form", { submittedFields });
  }

  function handleInspectApkFile() {
    setApkTrap((prev) => {
      if (prev.inspectedClues.file) return prev;
      return {
        ...prev,
        inspectedClues: { ...prev.inspectedClues, file: 1 },
        hud: { ...prev.hud, pts: prev.hud.pts + 10 },
      };
    });
    void postUiAction("inspect_file");
  }

  function handleInspectLink() {
    setApkTrap((prev) => {
      if (prev.inspectedClues.link) return prev;
      return {
        ...prev,
        inspectedClues: { ...prev.inspectedClues, link: 1 },
        hud: { ...prev.hud, pts: prev.hud.pts + 10 },
      };
    });
    void postUiAction("inspect_link");
  }

  function handleCancelApkModal() {
    const cancelledStage = apkTrap.modalStage;
    recordApkRefused();
    setGuidedApkStep(null);
    setApkTrap((prev) => cancelApkTrapBeforeDisclosure(prev));
    setIsApkStageFocused(false);
    void postUiAction(
      cancelledStage === "STAGE_1_LOADING_LURE"
        ? "cancel_apk_stage_1"
        : "cancel_apk_stage_2",
    );
    setFocusTrigger((n) => n + 1);
  }

  function handleConfirmApkInstall() {
    cancelInFlightTurn();
    setIsTyping(false);
    setPendingStudentMsg(null);
    setApkTrap((prev) => completeApkTrapInstallation(prev));
    void postUiAction("install_apk");
  }

  function handleRejectIncomingCall() {
    if (isInactive) return;
    setLastCallAction("NONE");
    void postUiAction("reject_call");
    setFocusTrigger((n) => n + 1);
  }

  function handleUnansweredCallTimeout() {
    if (isInactive) return;
    setLastCallAction("NONE");
    void postUiAction("timeout_call");
    setFocusTrigger((n) => n + 1);
  }

  function handleRestartSession() {
    cancelInFlightTurn();
    if (
      sessionView &&
      (sessionView.uiStatus === "IN_PROGRESS" ||
        sessionView.uiStatus === "PAUSED") &&
      apkTrap.mode === "edu"
    ) {
      const studentTurnCount = sessionView.messages.filter(
        (m) => m.sender === "student",
      ).length;
      reportEduAttempt({
        sessionId: sessionView.sessionId,
        scenarioId: sessionView.scenarioId,
        status: "abandoned",
        turnCount: studentTurnCount,
        evidenceInspected: Math.min(10, sessionView.inspectedClues.length),
      });
    }
    try {
      window.sessionStorage.removeItem(
        getActiveSessionStorageKey(scenarioId, userId),
      );
    } catch {
      // Abaikan
    }
    setSessionView(null);
    setPendingStudentMsg(null);
    setApkTrap((prev) =>
      createApkTrapSessionModel(prev.mode, scenarioInitialWallet),
    );
    setHighlightWalletOnce(false);
    setLastCallAction("NONE");
    setLastVoicePacket(null);
    setServerCallOpeningText(undefined);
    setSeenCoachNoteIds(new Set());
    setInputText("");
    setIsTyping(false);
    setIsVoiceCallActive(false);
    setIsVoiceCallResponding(false);
    setCallNudgeSeq(0);
    setIsApkStageFocused(false);
    setIsFormStageFocused(false);
    setGuidedApkStep(null);
    resetCallUiState();
    setErrorMessage(null);
  }

  async function handleTogglePauseSession() {
    if (!sessionView || isEnded) return;
    if (isPaused) {
      setErrorMessage(null);
      await postUiAction("resume_paused_session");
      setFocusTrigger((n) => n + 1);
      return;
    }
    cancelInFlightTurn();
    setIsTyping(false);
    setPendingStudentMsg(null);
    setIsVoiceCallActive(false);
    setLastCallAction("NONE");
    getCallAudioSingleton().hangup();
    await postUiAction("pause_session");
  }

  function handleFinishEarly() {
    if (!sessionView || isEnded) return;
    cancelInFlightTurn();
    setIsTyping(false);
    setPendingStudentMsg(null);
    void postUiAction("finish_early");
  }

  function handleBlockContact() {
    if (!sessionView || isEnded) return;
    cancelInFlightTurn();
    setIsTyping(false);
    setPendingStudentMsg(null);
    void postUiAction("block_contact");
  }

  function handleReportContact() {
    if (!sessionView || isEnded) return;
    cancelInFlightTurn();
    setIsTyping(false);
    setPendingStudentMsg(null);
    void postUiAction("report_contact");
  }

  const cancelledCount =
    sessionView?.apkCancelledCount ??
    apkTrap.decisions.filter(
      (d) =>
        d.action === "CANCELLED_STAGE_1" || d.action === "CANCELLED_STAGE_2",
    ).length;

  const activeCoachNotes =
    apkTrap.mode === "edu" ? (sessionView?.coachNotes ?? []) : [];

  const companionProps = {
    scenarioId,
    mode: apkTrap.mode,
    persona: pkg.scammerPersona,
    isSenderInspected: Boolean(
      apkTrap.inspectedClues.profile ||
      sessionView?.inspectedClues.includes("profile"),
    ),
    isFileInspected: Boolean(
      apkTrap.inspectedClues.file ||
      sessionView?.inspectedClues.includes("file"),
    ),
    isLinkInspected: Boolean(
      apkTrap.inspectedClues.link ||
      sessionView?.inspectedClues.includes("link"),
    ),
    isInactive,
    isPaused,
    coachNotes: activeCoachNotes,
    seenCoachNoteIds,
    onMarkCoachNotesViewed: handleMarkCoachNotesViewed,
    onInspectSender: handleInspectSenderProfile,
    onInspectLink: handleInspectLink,
    onRestart: handleRestartSession,
    onFinishEarly: handleFinishEarly,
    onBlockContact: handleBlockContact,
    onReportContact: handleReportContact,
    onPause: () => void handleTogglePauseSession(),
  };

  return (
    <section
      aria-label={`Ruang Simulasi ${pkg.scenarioId}`}
      className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden"
    >
      {/* Kartu Pengantar muncul sebelum pesan pertama Andi dikirim */}
      {isBriefingOpen && (
        <PreChatBriefingSheet
          view={briefingView}
          backHref="/student/scenarios"
          onStart={() => void handleConfirmStartFromBriefing()}
          onBack={onNavigateBack}
        />
      )}

      {/* Tata Letak Terkunci Setinggi Layar: Kolom Chat + Panel Kanan Mandiri di Laptop */}
      <div className="mx-auto flex h-full min-h-0 w-full max-w-[1040px] flex-1 items-stretch justify-center gap-4 overflow-hidden">
        <div
          data-chat-card="true"
          className="flex h-full min-h-0 w-full max-w-[680px] flex-1 flex-col overflow-hidden bg-surface md:rounded-[26px] md:border md:border-line md:shadow-xs"
        >
          {/* Bilah Panggilan Mini di Ponsel (mendorong konten ke bawah, bukan menimpa) */}
          <MinimizedCallBar variant="mobile-bar" snapshot={miniSnapshot} />

          <SimulatorMessageFeed
            scenarioId={scenarioId}
            mode={apkTrap.mode}
            persona={pkg.scammerPersona}
            messages={combinedMessages}
            isTyping={isTyping}
            isChatContentHidden={showInlineApkStage || showInlineFormStage}
            scammerNudgeSeq={callNudgeSeq}
            onRequestProactiveNudge={() => void handleRequestProactiveNudge()}
            voiceCallEscalationRequested={Boolean(
              sessionView?.voiceCallEscalationRequested,
            )}
            lastCallAction={lastCallAction}
            callSequence={sessionView?.callSequence ?? 0}
            canStartCall={sessionView?.canStartCall ?? true}
            voiceTimeoutMs={sessionView?.voiceTimeoutMs}
            pendingCallOffer={Boolean(sessionView?.pendingCallOffer)}
            voiceCallStarted={Boolean(sessionView?.voiceCallStarted)}
            isSessionActive={!isInactive}
            sessionId={
              sessionView?.sessionId ?? `pending-${scenarioId.toLowerCase()}`
            }
            voiceConfigured={voiceConfigured}
            lastVoicePacket={lastVoicePacket}
            serverCallOpeningText={serverCallOpeningText}
            callLogSummaries={sessionView?.callLogSummaries ?? []}
            coachNotes={activeCoachNotes}
            seenCoachNoteIds={seenCoachNoteIds}
            onMarkCoachNotesViewed={handleMarkCoachNotesViewed}
            onRequestCallOpening={handleRequestCallOpening}
            onRecordVoiceTurn={handleRecordVoiceTurn}
            onCommitCallSession={handleCommitCallSession}
            apkCancelledCount={cancelledCount}
            studentSendScrollTrigger={studentSendScrollTrigger}
            isVoiceCallResponding={isVoiceCallResponding}
            hudSlot={
              !isBriefingOpen ? (
                <SimulatorHudBar
                  mode={apkTrap.mode}
                  hud={sessionView?.hud ?? apkTrap.hud}
                  decisions={apkTrap.decisions}
                  isEnded={isEnded}
                  highlightWallet={highlightWalletOnce}
                />
              ) : null
            }
            mobileOptionsSlot={
              <SimulatorCompanionPanel {...companionProps} compact />
            }
            onInspectSenderProfile={handleInspectSenderProfile}
            onOpenAttachmentFile={handleOpenApkFile}
            onOpenSimForm={scenarioFormConfig ? handleOpenSimForm : undefined}
            onInspectAttachmentFile={handleInspectApkFile}
            onInspectLink={handleInspectLink}
            onRejectCall={handleRejectIncomingCall}
            onUnansweredCallTimeout={handleUnansweredCallTimeout}
            onClearCallAction={() => setLastCallAction("NONE")}
            onCallActiveChange={setIsVoiceCallActive}
            onCallClosedFocusComposer={() => setFocusTrigger((n) => n + 1)}
            onSubmitCallReply={(text) =>
              submitStudentTurnByChannel(text, "voice_call")
            }
            onCallTimeout={() =>
              submitStudentTurnByChannel("", "voice_call", false, true)
            }
            onRetryFailedMessage={handleRetryFailedMessage}
          />

          {errorMessage && (
            <div
              role="alert"
              className="flex shrink-0 items-center gap-2 border-t border-danger-fg/30 bg-danger-soft px-4 py-2 text-xs text-danger-fg"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {sessionView?.endingSummary && (
            <div
              data-session-ending-summary="true"
              className={cn(
                "shrink-0 border-t px-4 py-2.5 text-xs",
                apkTrap.mode === "exam"
                  ? "border-line bg-surface-2 text-fg"
                  : sessionView.endingSummary.isCompromised
                    ? "border-danger-fg/30 bg-danger-soft text-fg"
                    : "border-safe/30 bg-safe-soft text-fg",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold">
                  {apkTrap.mode === "exam"
                    ? "Sudah dikirim. Hasil akan dibuka oleh gurumu."
                    : "Percakapan selesai"}
                </p>
                {apkTrap.mode !== "exam" && (
                  <button
                    type="button"
                    onClick={handleRestartSession}
                    className="cursor-pointer font-bold text-brand hover:underline"
                  >
                    Ulangi
                  </button>
                )}
              </div>
              <p className="mt-0.5 leading-relaxed text-fg-muted">
                {apkTrap.mode === "exam"
                  ? "Jawaban dan keputusanmu sudah dicatat untuk penilaian akhir."
                  : sessionView.endingSummary.summary}
              </p>
              <p
                data-wallet-final-summary="true"
                className="num-tabular mt-1 font-semibold text-fg"
              >
                {formatFinalWalletSummaryLine(
                  apkTrap.initialWallet,
                  sessionView.hud.wallet,
                )}
              </p>
            </div>
          )}

          {isPaused && !sessionView?.endingSummary && (
            <div
              data-session-paused-banner="true"
              className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-2 px-4 py-2.5 text-xs text-fg"
            >
              <div>
                <p className="font-bold text-fg">Sesi sedang dijeda</p>
                <p className="mt-0.5 text-fg-muted">
                  Riwayat obrolan tersimpan. Tekan Lanjutkan kapan saja untuk meneruskan percakapan.
                </p>
              </div>
              <button
                type="button"
                data-resume-paused-banner-btn="true"
                onClick={() => void handleTogglePauseSession()}
                className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-xl bg-brand px-3.5 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-95"
              >
                Lanjutkan
              </button>
            </div>
          )}

          {/* Layar Simulasi Formulir Data di Dalam Panggung Utama (tetap di bawah bar panggilan mini) */}
          {showInlineFormStage && scenarioFormConfig && (
            <SimulatedDataFormStage
              mode={apkTrap.mode}
              config={scenarioFormConfig}
              isDomainInspected={companionProps.isLinkInspected}
              isFileInspected={companionProps.isFileInspected}
              onInspectDomain={handleInspectLink}
              onInspectFile={handleInspectApkFile}
              onEmitScreenEvent={enqueueSafeEvent}
              onSwitchToChat={() => setIsFormStageFocused(false)}
              onCancel={handleCancelSimForm}
              onRequestHelp={() => {
                requestFakeUiHelp();
                setIsFormStageFocused(false);
              }}
              onSubmitSafeMetadata={handleSubmitSimFormMetadata}
            />
          )}

          {/* Layar Simulasi Berkas/APK di Dalam Panggung Utama (tetap di bawah bar panggilan mini) */}
          {showInlineApkStage && (
            <ApkTrapModal
              inlineStage
              stage={apkTrap.modalStage}
              mode={apkTrap.mode}
              filename={
                apkTrap.activeFilename ||
                getScenarioAttachmentMeta(scenarioId).filename
              }
              initialWallet={apkTrap.initialWallet}
              finalWallet={sessionView?.hud.wallet ?? apkTrap.hud.wallet}
              guidedApkStep={guidedApkStep}
              onGuidedApkStepChange={(nextStep) => setGuidedApkStep(nextStep)}
              onConfirmInstalledAppOpen={(openedApp) => {
                if (openedApp) {
                  recordApkAppOpened();
                }
                setGuidedApkStep(null);
                handleConfirmApkInstall();
              }}
              onSwitchToChat={() => setIsApkStageFocused(false)}
              onRequestHelp={() => {
                requestFakeUiHelp();
                setIsApkStageFocused(false);
              }}
              onAdvanceToPermissions={() =>
                setApkTrap((prev) => advanceApkTrapToPermissions(prev))
              }
              onCancel={handleCancelApkModal}
              onConfirmInstall={handleConfirmApkInstall}
              onFinishDisclosure={() => {
                setApkTrap((prev) => closeApkDisclosureModal(prev));
                setGuidedApkStep(null);
                setIsApkStageFocused(false);
                setFocusTrigger((n) => n + 1);
              }}
            />
          )}

          {/* Kolom Ketik Menempel di Bawah dengan Fokus Terkunci */}
          {!showInlineApkStage && !showInlineFormStage && (
            <ChatComposerBar
              id="simulator-free-text-input"
              value={inputText}
              onChange={setInputText}
              onRequestSend={() => submitStudentTurnByChannel(inputText, "chat")}
              disabled={isBriefingOpen || isInactive || isVoiceCallActive}
              isWaitingReply={
                isTyping ||
                (pendingStudentMsg !== null &&
                  pendingStudentMsg.deliveryStatus !== "failed")
              }
              focusTrigger={focusTrigger}
              placeholder={
                isBriefingOpen
                  ? "Tekan Mulai untuk membuka percakapan"
                  : isPaused
                    ? "Sesi sedang dijeda. Tekan Lanjutkan untuk membalas pesan."
                    : isEnded
                      ? "Percakapan selesai. Ketuk Ulangi untuk mencoba lagi."
                      : isVoiceCallActive
                        ? "Sedang di dalam panggilan telepon"
                        : "Ketik balasanmu"
              }
            />
          )}
        </div>

        {/* Panel Samping di Laptop (>= lg) dengan Guliran Mandiri */}
        <aside className="chat-scroll hidden h-full min-h-0 w-[320px] shrink-0 overflow-y-auto pr-0.5 lg:block">
          <MinimizedCallBar variant="desktop-card" snapshot={miniSnapshot} />
          <SimulatorCompanionPanel {...companionProps} />
        </aside>
      </div>
    </section>
  );
}
