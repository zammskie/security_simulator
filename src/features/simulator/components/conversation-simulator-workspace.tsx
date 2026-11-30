"use client";

import {
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AlertCircle, Send } from "lucide-react";
import {
  type ApkTrapSessionModel,
  advanceApkTrapToPermissions,
  cancelApkTrapBeforeDisclosure,
  closeApkDisclosureModal,
  completeApkTrapInstallation,
  createApkTrapSessionModel,
  openApkTrapModal,
} from "../../sim/apk-trap";
import { ApkTrapModal } from "../../sim/apk-trap-modal";
import {
  type PreSynthesizedVoicePacket,
  getCallAudioSingleton,
} from "../../sim/call-audio";
import type { SimMode } from "../../sim/score";
import { cn } from "../../../lib/cn";
import type { TurnDebugTrace } from "../contracts/ai-conversation-contracts";
import type { SimulatorSessionState } from "../contracts/engine-contracts";
import type { AICallAction } from "../engine/call-action-policy";
import type { ScenarioId } from "../engine/types";
import { ConversationOrchestrator } from "../runtime/conversation-orchestrator";
import {
  formatFinalWalletSummaryLine,
  getScenarioPreChatBriefingConfig,
  resolvePreChatBriefingView,
} from "../scenarios/pre-chat-briefing";
import { getScenarioById } from "../scenarios/registry";
import { PreChatBriefingSheet } from "./pre-chat-briefing-sheet";
import {
  buildEduAttemptReport,
  reportEduAttempt,
} from "./report-edu-attempt";
import { SimulatorCompanionPanel } from "./simulator-companion-panel";
import { SimulatorHudBar } from "./simulator-hud-bar";
import { SimulatorMessageFeed } from "./simulator-message-feed";
import { SimulatorStatusTimeline } from "./simulator-status-timeline";
import { SimulatorTurnDebugPanel } from "./simulator-turn-debug-panel";

function getActiveSessionStorageKey(scenarioId: ScenarioId): string {
  return `sim-active-session:${scenarioId}`;
}

interface PersistedActiveSimulatorSnapshot {
  session: SimulatorSessionState;
  apkTrap: ApkTrapSessionModel;
}

export function ConversationSimulatorWorkspace({
  scenarioId,
  voiceConfigured = false,
  initialMode = "edu",
  isDevEnvironment = process.env.NODE_ENV === "development",
  onNavigateBack,
}: {
  scenarioId: ScenarioId;
  voiceConfigured?: boolean;
  initialMode?: SimMode;
  isDevEnvironment?: boolean;
  onNavigateBack?: () => void;
}) {
  const pkg = getScenarioById(scenarioId);
  const orchestrator = useMemo(() => new ConversationOrchestrator(), []);
  const runtime = orchestrator.getRuntime();
  const canShowDevDebug =
    Boolean(isDevEnvironment) && process.env.NODE_ENV !== "production";

  const preChatConfig = getScenarioPreChatBriefingConfig(pkg);
  const scenarioInitialWallet = preChatConfig.initialWalletBalance;

  /**
   * Sesi bernilai `null` sampai siswa menekan tombol "Mulai" pada Kartu Pengantar
   * (kecuali saat memulihkan sesi yang sedang berjalan setelah refresh halaman).
   */
  const [session, setSession] = useState<SimulatorSessionState | null>(null);
  const [apkTrap, setApkTrap] = useState(() =>
    createApkTrapSessionModel(initialMode, scenarioInitialWallet),
  );
  const [highlightWalletOnce, setHighlightWalletOnce] = useState(false);
  const [debugTurnHistory, setDebugTurnHistory] = useState<TurnDebugTrace[]>([]);
  const [lastCallAction, setLastCallAction] = useState<AICallAction>("NONE");
  const [lastVoicePacket, setLastVoicePacket] =
    useState<PreSynthesizedVoicePacket | null>(null);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isVoiceCallActive, setIsVoiceCallActive] = useState(false);
  const [isVoiceCallResponding, setIsVoiceCallResponding] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  /** Mode diagnostik pengembang disembunyikan secara default dari tampilan siswa. */
  const [debugMode, setDebugMode] = useState(false);

  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      orchestrator.cancelPendingTurn();
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
      }
    };
  }, [orchestrator]);

  // Pulihkan sesi aktif saat halaman di-refresh di tengah percakapan (tanpa memunculkan kartu pengantar lagi)
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(
        getActiveSessionStorageKey(scenarioId),
      );
      if (!raw) return undefined;
      const parsed = JSON.parse(raw) as Partial<PersistedActiveSimulatorSnapshot>;
      if (
        parsed.session &&
        parsed.session.scenarioId === scenarioId &&
        parsed.session.status === "IN_PROGRESS"
      ) {
        runtime.syncSession(parsed.session);
        const restoredSession = parsed.session;
        const restoredApk = parsed.apkTrap;
        const restoreTimer = setTimeout(() => {
          setSession((curr) => curr ?? restoredSession);
          if (restoredApk) {
            setApkTrap({
              ...restoredApk,
              initialWallet:
                restoredApk.initialWallet ?? scenarioInitialWallet,
            });
          }
        }, 0);
        return () => clearTimeout(restoreTimer);
      }
    } catch {
      // Abaikan bila sessionStorage tidak tersedia
    }
    return undefined;
  }, [runtime, scenarioId, scenarioInitialWallet]);

  // Simpan state sesi yang sedang berjalan ke sessionStorage; bersihkan saat sesi berakhir
  useEffect(() => {
    if (!session) return;
    const storageKey = getActiveSessionStorageKey(scenarioId);
    try {
      if (session.status === "IN_PROGRESS") {
        const snapshot: PersistedActiveSimulatorSnapshot = {
          session,
          apkTrap,
        };
        window.sessionStorage.setItem(storageKey, JSON.stringify(snapshot));
      } else {
        window.sessionStorage.removeItem(storageKey);
      }
    } catch {
      // Abaikan bila sessionStorage penuh atau dibatasi
    }
  }, [session, apkTrap, scenarioId]);

  // Catat ringkasan simulasi Mode Edukasi ke server (untuk Beranda dan Riwayat siswa)
  const lastEduReportKeyRef = useRef("");
  useEffect(() => {
    if (!session || apkTrap.mode !== "edu") return;
    const report = buildEduAttemptReport(session);
    if (!report) return;
    const key = `${report.sessionId}|${report.status}|${report.turnCount}|${report.evidenceInspected}`;
    if (key === lastEduReportKeyRef.current) return;
    lastEduReportKeyRef.current = key;
    reportEduAttempt(report);
  }, [session, apkTrap.mode]);

  function handleAdvanceToPermissions() {
    setApkTrap((prev) => advanceApkTrapToPermissions(prev));
  }

  function triggerInitialWalletHighlight() {
    if (highlightTimerRef.current) {
      clearTimeout(highlightTimerRef.current);
    }
    setHighlightWalletOnce(true);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightWalletOnce(false);
    }, 600);
  }

  function handleConfirmStartFromBriefing() {
    const startTimestampIso = new Date().toISOString();
    const started = runtime.startSession({
      scenarioId,
      timestamp: startTimestampIso,
    });
    const nextApkTrap = createApkTrapSessionModel(
      apkTrap.mode,
      scenarioInitialWallet,
    );
    try {
      const snapshot: PersistedActiveSimulatorSnapshot = {
        session: started,
        apkTrap: nextApkTrap,
      };
      window.sessionStorage.setItem(
        getActiveSessionStorageKey(scenarioId),
        JSON.stringify(snapshot),
      );
    } catch {
      // Abaikan bila sessionStorage dibatasi
    }
    setSession(started);
    setApkTrap(nextApkTrap);
    triggerInitialWalletHighlight();
  }

  if (!pkg) {
    return null;
  }

  const isBriefingOpen = session === null;
  const isInactive = !session || session.status !== "IN_PROGRESS";
  const briefingView = resolvePreChatBriefingView(pkg, apkTrap.mode);

  function submitStudentTurnByChannel(
    rawText: string,
    channel: "chat" | "voice_call",
  ) {
    if (!session) return;
    const trimmed = rawText.trim();
    if (
      !trimmed ||
      isInactive ||
      isTyping ||
      isVoiceCallResponding ||
      orchestrator.isBusy()
    ) {
      return;
    }

    if (channel === "chat") {
      setInputText("");
      getCallAudioSingleton().unlockOnUserGesture();
    } else {
      setLastVoicePacket(null);
    }
    setErrorMessage(null);

    void orchestrator.executeServerTurnAsync({
      sessionId: session.sessionId,
      studentText: trimmed,
      channel,
      callbacks: {
        onStudentMessageAppended: (optimisticState) => {
          setSession(optimisticState);
        },
        onTypingStateChange: (typing) => {
          if (channel === "voice_call") {
            setIsVoiceCallResponding(typing);
          } else {
            setIsTyping(typing);
          }
        },
        onPrimaryScammerMessageDelivered: (intermediateState) => {
          setSession(intermediateState);
        },
        onTurnCompleted: (turnResult) => {
          setSession(turnResult.nextState);
          setLastCallAction(turnResult.resolvedCallAction ?? "NONE");
          setLastVoicePacket(turnResult.voicePacket ?? null);
          if (canShowDevDebug && turnResult.debugTrace) {
            setDebugTurnHistory((prev) => [...prev, turnResult.debugTrace!]);
          }
          setIsTyping(false);
          setIsVoiceCallResponding(false);
          if (turnResult.nextState.endingStatus?.classification === "COMPROMISED") {
            setApkTrap((prev) => ({
              ...prev,
              node: "N3C",
              ended: true,
              compromised: true,
              hud: {
                ...prev.hud,
                wallet: 0,
                integ: 20,
                panic: Math.min(100, prev.hud.panic + 30),
              },
            }));
          }
        },
        onError: (err, rollbackState) => {
          setIsTyping(false);
          setIsVoiceCallResponding(false);
          if (rollbackState) {
            setSession(rollbackState);
          }
          if (channel === "chat") {
            setInputText((prev) => prev || trimmed);
          }
          setErrorMessage(err.message);
        },
      },
    });
  }

  function submitStudentText(rawText: string) {
    submitStudentTurnByChannel(rawText, "chat");
  }

  function submitVoiceCallTurn(rawText: string) {
    submitStudentTurnByChannel(rawText, "voice_call");
  }

  function handleInspectSenderProfile() {
    if (!session) return;
    if (!isInactive) {
      const updatedSession = runtime.recordAction({
        sessionId: session.sessionId,
        action: {
          type: "INSPECT_EVIDENCE",
          evidenceId: "profile",
          evidenceLabel: `Profil pengirim ${pkg?.scammerPersona.contactLabel ?? ""}`,
        },
      });
      setSession(updatedSession);
    }
    setApkTrap((prev) => {
      if (prev.inspectedClues.profile) return prev;
      return {
        ...prev,
        inspectedClues: { ...prev.inspectedClues, profile: 1 },
        hud: { ...prev.hud, pts: prev.hud.pts + 10 },
      };
    });
  }

  function handleOpenApkFile(filename: string) {
    if (!session || isInactive) return;
    const updatedSession = runtime.recordAction({
      sessionId: session.sessionId,
      action: { type: "OPEN_ATTACHMENT", filename },
    });
    setSession(updatedSession);
    setApkTrap((prev) => openApkTrapModal(prev, filename));
  }

  function handleInspectApkFile(filename: string) {
    if (!session) return;
    if (!isInactive) {
      const updatedSession = runtime.recordAction({
        sessionId: session.sessionId,
        action: {
          type: "INSPECT_EVIDENCE",
          evidenceId: "file",
          evidenceLabel: `Properti berkas ${filename}`,
        },
      });
      setSession(updatedSession);
    }
    setApkTrap((prev) => {
      if (prev.inspectedClues.file) return prev;
      return {
        ...prev,
        inspectedClues: { ...prev.inspectedClues, file: 1 },
        hud: { ...prev.hud, pts: prev.hud.pts + 10 },
      };
    });
  }

  function handleCancelApkModal() {
    const cancelledStage = apkTrap.modalStage;
    setApkTrap((prev) => cancelApkTrapBeforeDisclosure(prev));
    if (session && !isInactive) {
      const updatedSession = runtime.recordAction({
        sessionId: session.sessionId,
        action: {
          type: "RECORD_SIMULATED_ACTION",
          actionType:
            cancelledStage === "STAGE_1_LOADING_LURE"
              ? "CANCEL_APK_AT_STAGE_1"
              : "CANCEL_APK_AT_STAGE_2",
          actionLabel:
            cancelledStage === "STAGE_1_LOADING_LURE"
              ? "Membatalkan pembukaan Foto-Paket.apk pada Tahap 1 (layar muat)"
              : "Membatalkan pemasangan Foto-Paket.apk pada Tahap 2 (permintaan izin)",
        },
      });
      setSession(updatedSession);
    }
  }

  function handleConfirmApkInstall() {
    orchestrator.cancelPendingTurn();
    setIsTyping(false);
    setApkTrap((prev) => completeApkTrapInstallation(prev));
    if (session && !isInactive) {
      const turnRes = runtime.sendMessage({
        sessionId: session.sessionId,
        studentText: "oke aku buka filenya",
      });
      setSession(turnRes.nextState);
      if (canShowDevDebug && turnRes.debugTrace) {
        setDebugTurnHistory((prev) => [...prev, turnRes.debugTrace!]);
      }
    }
  }

  function handleRejectIncomingCall() {
    if (!session || isInactive) return;
    setLastCallAction("NONE");
    const updatedSession = runtime.recordAction({
      sessionId: session.sessionId,
      action: {
        type: "RECORD_SIMULATED_ACTION",
        actionType: "REJECT_VOICE_CALL_SAFE",
        actionLabel:
          "Menolak panggilan telepon dari pengirim mencurigakan (Respons Aman)",
      },
    });
    setSession(updatedSession);
    setApkTrap((prev) => ({
      ...prev,
      hud: {
        ...prev.hud,
        panic: Math.max(0, prev.hud.panic - 10),
        pts: prev.hud.pts + 5,
      },
    }));
  }

  function handleSendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitStudentText(inputText);
  }

  /**
   * Tombol "Ulangi" membersihkan sesi aktif dan memunculkan kembali Kartu Pengantar
   * (percobaan baru baru dibuat ketika siswa menekan "Mulai").
   */
  function handleRestartSession() {
    orchestrator.cancelPendingTurn();
    if (session && session.status === "IN_PROGRESS" && apkTrap.mode === "edu") {
      reportEduAttempt({
        sessionId: session.sessionId,
        scenarioId: session.scenarioId,
        status: "abandoned",
        turnCount: session.studentMessages.length,
        evidenceInspected: Math.min(
          10,
          new Set(session.evidenceInspectionHistory).size,
        ),
      });
    }
    try {
      window.sessionStorage.removeItem(getActiveSessionStorageKey(scenarioId));
    } catch {
      // Abaikan
    }
    setSession(null);
    setApkTrap((prev) =>
      createApkTrapSessionModel(prev.mode, scenarioInitialWallet),
    );
    setHighlightWalletOnce(false);
    setDebugTurnHistory([]);
    setLastCallAction("NONE");
    setLastVoicePacket(null);
    setInputText("");
    setIsTyping(false);
    setIsVoiceCallActive(false);
    setIsVoiceCallResponding(false);
    setErrorMessage(null);
  }

  function handlePauseOrExitSession() {
    if (!session || isInactive) return;
    orchestrator.cancelPendingTurn();
    setIsTyping(false);
    const abandoned = runtime.recordAction({
      sessionId: session.sessionId,
      action: { type: "ABANDON_SESSION" },
    });
    setSession(abandoned);
  }

  function handleFinishEarly() {
    if (!session || isInactive) return;
    orchestrator.cancelPendingTurn();
    setIsTyping(false);
    const finished = runtime.finishSession({
      sessionId: session.sessionId,
      classification: "SAFE",
      summary:
        "Kamu mengakhiri percakapan dan memilih tidak menindaklanjuti permintaan pengirim.",
    });
    setSession(finished);
  }

  const cancelledCount = apkTrap.decisions.filter(
    (d) => d.action === "CANCELLED_STAGE_1" || d.action === "CANCELLED_STAGE_2",
  ).length;

  const companionProps = {
    mode: apkTrap.mode,
    persona: pkg.scammerPersona,
    isSenderInspected: Boolean(apkTrap.inspectedClues.profile),
    isFileInspected: Boolean(apkTrap.inspectedClues.file),
    isInactive,
    canShowDevDebug,
    debugMode,
    onChangeMode: (nextMode: SimMode) =>
      setApkTrap((prev) => ({ ...prev, mode: nextMode })),
    onInspectSender: handleInspectSenderProfile,
    onRestart: handleRestartSession,
    onFinishEarly: handleFinishEarly,
    onPause: handlePauseOrExitSession,
    onToggleDebug: () => setDebugMode((prev) => !prev),
  };

  return (
    <section
      aria-label={`Ruang Simulasi ${pkg.scenarioId}`}
      className="space-y-4"
    >
      {/* Kartu Pengantar muncul sebelum pesan pertama Andi dikirim */}
      {isBriefingOpen && (
        <PreChatBriefingSheet
          view={briefingView}
          backHref="/student/scenarios"
          onStart={handleConfirmStartFromBriefing}
          onBack={onNavigateBack}
        />
      )}

      {/* Tata Letak Dua Area di Website & Satu Kolom 100dvh di HP */}
      <div className="mx-auto flex w-full max-w-[1030px] items-start justify-center gap-5">
        <div className="flex h-dvh w-full max-w-[680px] flex-1 flex-col overflow-hidden bg-surface md:h-[calc(100dvh-6.5rem)] md:min-h-[610px] md:max-h-[790px] md:rounded-[28px] md:border md:border-line md:shadow-xs">
          <SimulatorMessageFeed
            scenarioId={scenarioId}
            mode={apkTrap.mode}
            persona={pkg.scammerPersona}
            messages={session ? session.allMessages : []}
            isTyping={isTyping}
            voiceCallEscalationRequested={
              session ? session.voiceCallEscalationRequested : false
            }
            lastCallAction={lastCallAction}
            pendingCallOffer={Boolean(session?.pendingCallOffer)}
            voiceCallStarted={Boolean(session?.voiceCallStarted)}
            debugMode={debugMode}
            isSessionActive={!isInactive}
            sessionId={session?.sessionId ?? `pending-${scenarioId.toLowerCase()}`}
            voiceConfigured={voiceConfigured}
            lastVoicePacket={lastVoicePacket}
            lastDetectedIntent={
              session?.detectedIntents[session.detectedIntents.length - 1]?.intent
            }
            apkCancelledCount={cancelledCount}
            isVoiceCallResponding={isVoiceCallResponding}
            hudSlot={
              !isBriefingOpen ? (
                <SimulatorHudBar
                  mode={apkTrap.mode}
                  hud={apkTrap.hud}
                  decisions={apkTrap.decisions}
                  isEnded={isInactive}
                  highlightWallet={highlightWalletOnce}
                />
              ) : null
            }
            mobileOptionsSlot={
              <SimulatorCompanionPanel {...companionProps} compact />
            }
            onInspectSenderProfile={handleInspectSenderProfile}
            onOpenAttachmentFile={handleOpenApkFile}
            onInspectAttachmentFile={handleInspectApkFile}
            onRejectCall={handleRejectIncomingCall}
            onCallActiveChange={setIsVoiceCallActive}
            onSubmitCallReply={(text) => submitVoiceCallTurn(text)}
            onCallTimeout={() =>
              submitVoiceCallTurn("Halo? Saya masih bingung maksudnya pak.")
            }
          />

          {errorMessage && (
            <div
              role="alert"
              className="flex items-center gap-2 border-t border-danger-fg/30 bg-danger-soft px-4 py-2 text-xs text-danger-fg"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {session?.endingStatus && (
            <div
              data-session-ending-summary="true"
              className={cn(
                "border-t px-4 py-3 text-xs",
                apkTrap.mode === "exam"
                  ? "border-line bg-surface-2 text-fg"
                  : session.endingStatus.classification === "COMPROMISED"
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
              <p className="mt-1 leading-relaxed text-fg-muted">
                {apkTrap.mode === "exam"
                  ? "Jawaban dan keputusanmu sudah dicatat untuk penilaian akhir."
                  : session.endingStatus.summary}
              </p>
              <p
                data-wallet-final-summary="true"
                className="num-tabular mt-1.5 font-semibold text-fg"
              >
                {formatFinalWalletSummaryLine(
                  apkTrap.initialWallet,
                  apkTrap.hud.wallet,
                )}
              </p>
            </div>
          )}

          {/* Kotak Input Menempel di Bawah */}
          <form
            onSubmit={handleSendMessage}
            className="border-t border-line bg-surface px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom,0px))] sm:px-4"
          >
            <div className="flex items-center gap-2.5">
              <label htmlFor="simulator-free-text-input" className="sr-only">
                Ketik balasanmu
              </label>
              <input
                id="simulator-free-text-input"
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={isBriefingOpen || isInactive || isTyping || isVoiceCallActive}
                placeholder={
                  isBriefingOpen
                    ? "Tekan Mulai pada pengantar untuk membuka percakapan..."
                    : isInactive
                      ? "Percakapan selesai. Ketuk Ulangi untuk mencoba lagi."
                      : isVoiceCallActive
                        ? "Sedang di dalam panggilan telepon..."
                        : "Ketik balasanmu"
                }
                className="min-h-11 min-w-0 flex-1 rounded-full border border-transparent bg-surface-2 px-4 py-2.5 text-sm text-fg placeholder:text-fg-subtle transition-colors focus:border-brand focus:bg-surface focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                aria-label="Kirim pesan"
                disabled={
                  isBriefingOpen ||
                  isInactive ||
                  isTyping ||
                  isVoiceCallActive ||
                  inputText.trim().length === 0
                }
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand text-brand-ink shadow-2xs transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>

            <p className="sr-only">
              Privasi: pesan dikirim ke AI & teks balasan dikirim ke penyedia layanan suara;
              suara dihasilkan komputer (bukan rekaman manusia).
            </p>
          </form>
        </div>

        {/* Panel Samping Website (>= lg) */}
        <aside className="hidden w-[315px] shrink-0 lg:block">
          <SimulatorCompanionPanel {...companionProps} />
        </aside>
      </div>

      {canShowDevDebug && session && (
        <div className="mx-auto max-w-[1030px] space-y-4 px-3 md:px-0">
          {debugMode && <SimulatorStatusTimeline session={session} />}
          {scenarioId === "SC-01" && (
            <SimulatorTurnDebugPanel
              turns={debugTurnHistory}
              isDevEnvironment={canShowDevDebug}
            />
          )}
        </div>
      )}

      <ApkTrapModal
        stage={apkTrap.modalStage}
        mode={apkTrap.mode}
        filename={apkTrap.activeFilename}
        initialWallet={apkTrap.initialWallet}
        finalWallet={apkTrap.hud.wallet}
        onAdvanceToPermissions={handleAdvanceToPermissions}
        onConfirmInstall={handleConfirmApkInstall}
        onCancel={handleCancelApkModal}
        onFinishDisclosure={() =>
          setApkTrap((prev) => closeApkDisclosureModal(prev))
        }
      />
    </section>
  );
}
