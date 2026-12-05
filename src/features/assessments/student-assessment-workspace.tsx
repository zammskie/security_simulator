"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { type ApkTrapStage } from "../sim/apk-trap";
import { ApkTrapModal } from "../sim/apk-trap-modal";
import { MinimizedCallBar } from "../sim/minimized-call-bar";
import {
  type PreSynthesizedVoicePacket,
  getCallAudioSingleton,
} from "../sim/call-audio";
import type {
  CommittedCallSessionPayload,
  ResolvedVoiceTurnTelemetry,
} from "../sim/incoming-call-player";
import { getScenarioAttachmentMeta } from "../sim/scenario-meta";
import { computeHumanChatPacingMs } from "../sim/turn-guardrails";
import type { AICallAction } from "../simulator/engine/call-action-policy";
import type { ScenarioId } from "../simulator/engine/types";
import type {
  ApkStep,
  SafeFieldMetadata,
} from "../simulator/screen-context/screen-context-schema";
import {
  getScenarioPreChatBriefingConfig,
  resolvePreChatBriefingView,
} from "../simulator/scenarios/pre-chat-briefing";
import { getScenarioById } from "../simulator/scenarios/registry";
import { ChatComposerBar } from "../simulator/components/chat-composer-bar";
import { PreChatBriefingSheet } from "../simulator/components/pre-chat-briefing-sheet";
import { SimulatedDataFormStage } from "../simulator/components/simulated-data-form-stage";
import { SimulatorCompanionPanel } from "../simulator/components/simulator-companion-panel";
import { SimulatorHudBar } from "../simulator/components/simulator-hud-bar";
import { useSimulationCallContext } from "../simulator/components/simulation-call-context";
import { useScreenContextSync } from "../simulator/components/use-screen-context-sync";
import {
  type FeedMessageItem,
  SimulatorMessageFeed,
} from "../simulator/components/simulator-message-feed";
import type { SanitizedStudentAssessmentRuntimeView } from "../../types";
import { AssessmentSubmittedCard } from "./assessment-submitted-card";

export const TEACHER_ASSESSMENT_BRIEFING_STATEMENT =
  "Ini asesmen dari gurumu. Tidak ada petunjuk selama percakapan, kamu hanya bisa mengerjakan satu kali, dan hasilnya akan dibuka oleh gurumu.";

export function StudentAssessmentWorkspace({
  scenarioId,
  sessionId,
  sessionTitle,
  closesAt,
  initialRuntimeView,
  voiceConfigured = true,
}: {
  scenarioId: ScenarioId;
  sessionId: string;
  sessionTitle: string;
  closesAt: string;
  initialRuntimeView: SanitizedStudentAssessmentRuntimeView | null;
  voiceConfigured?: boolean;
}) {
  const router = useRouter();
  const pkg = getScenarioById(scenarioId);
  const preChatCfg = getScenarioPreChatBriefingConfig(pkg);

  const [runtimeView, setRuntimeView] =
    useState<SanitizedStudentAssessmentRuntimeView | null>(initialRuntimeView);
  const [pendingStudentMsg, setPendingStudentMsg] =
    useState<FeedMessageItem | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [typingIndicatorVisible, setTypingIndicatorVisible] = useState(false);
  const [isVoiceCallActive, setIsVoiceCallActive] = useState(false);
  const [isVoiceCallResponding, setIsVoiceCallResponding] = useState(false);
  const [lastCallAction, setLastCallAction] = useState<AICallAction>("NONE");
  const [lastVoicePacket, setLastVoicePacket] =
    useState<PreSynthesizedVoicePacket | null>(null);
  const [serverCallOpeningText, setServerCallOpeningText] = useState<
    string | undefined
  >(undefined);
  const [apkModalStage, setApkModalStage] = useState<ApkTrapStage>("CLOSED");
  const [isApkStageFocused, setIsApkStageFocused] = useState(false);
  const [isFormStageFocused, setIsFormStageFocused] = useState(false);
  const [guidedApkStep, setGuidedApkStep] = useState<ApkStep | null>(null);
  const [callNudgeSeq, setCallNudgeSeq] = useState(0);
  const [apkFilename, setApkFilename] = useState(
    () => getScenarioAttachmentMeta(scenarioId).filename,
  );

  const { miniSnapshot, callStatus, setActiveScreen } =
    useSimulationCallContext();
  const [highlightWalletOnce, setHighlightWalletOnce] = useState(false);
  const [inputText, setInputText] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [studentSendScrollTrigger, setStudentSendScrollTrigger] = useState(0);

  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pacingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sendingLockRef = useRef(false);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      if (pacingTimerRef.current) clearTimeout(pacingTimerRef.current);
    };
  }, []);

  // Pantau batas waktu sesi: jika lewat closesAt saat sedang mengerjakan, tutup otomatis lewat server
  useEffect(() => {
    if (!runtimeView || runtimeView.status !== "in_progress") return undefined;
    const interval = setInterval(() => {
      if (Date.now() > Date.parse(closesAt)) {
        void fetch(
          `/api/assessments/attempts/${encodeURIComponent(runtimeView.attemptId)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "inspect_evidence" }),
          },
        )
          .then((r) => r.json())
          .then((data: { runtimeView?: SanitizedStudentAssessmentRuntimeView }) => {
            if (data.runtimeView) setRuntimeView(data.runtimeView);
          })
          .catch(() => { });
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [runtimeView, closesAt]);

  const scenarioFormConfig = pkg?.formConfiguration ?? null;
  const showInlineApkStage = apkModalStage !== "CLOSED" && isApkStageFocused;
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
      mode: "exam",
      scenarioId,
      sessionId: runtimeView?.attemptId ?? null,
      isSessionActive: runtimeView?.status === "in_progress",
      isCallLive:
        callStatus === "ACTIVE_FULL" || callStatus === "ACTIVE_MINI",
      activeScreen: activeScreenSurface,
      apkStage: apkModalStage,
      guidedApkStep,
      onProactiveOfferReceived: (payload) => {
        if (payload.runtimeView) {
          setRuntimeView(payload.runtimeView);
        }
        setLastCallAction(payload.callAction);
      },
    });

  const combinedMessages = useMemo<FeedMessageItem[]>(() => {
    const base: FeedMessageItem[] = runtimeView
      ? runtimeView.messages.map((m) => ({
        ...m,
        deliveryStatus: "delivered" as const,
      }))
      : [];
    if (pendingStudentMsg) {
      return [...base, pendingStudentMsg];
    }
    return base;
  }, [runtimeView, pendingStudentMsg]);

  if (!pkg) return null;

  // Jika percobaan sudah selesai dikirim / ditutup otomatis -> tampilkan layar sederhana tanpa skor & tanpa Coach Note
  if (runtimeView && runtimeView.status !== "in_progress") {
    return (
      <div className="h-full overflow-y-auto py-4">
        <AssessmentSubmittedCard
          sessionTitle={sessionTitle}
          endedAt={runtimeView.endedAt}
          autoClosed={runtimeView.status === "auto_closed"}
        />
      </div>
    );
  }

  const baseBriefing = resolvePreChatBriefingView(pkg, "exam");
  const assessmentBriefingView = {
    ...baseBriefing,
    modeFootnote: TEACHER_ASSESSMENT_BRIEFING_STATEMENT,
  };

  async function handleStartAssessment() {
    if (isStarting) return;
    setIsStarting(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/assessments/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        runtimeView?: SanitizedStudentAssessmentRuntimeView;
      };
      if (!res.ok || !data.ok || !data.runtimeView) {
        setErrorMessage(data.error ?? "Gagal memulai percobaan asesmen.");
        setIsStarting(false);
        return;
      }
      setRuntimeView(data.runtimeView);
      setHighlightWalletOnce(true);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = setTimeout(
        () => setHighlightWalletOnce(false),
        600,
      );
      setFocusTrigger((n) => n + 1);
    } catch {
      setErrorMessage("Koneksi ke server terputus. Coba tekan Mulai kembali.");
    } finally {
      setIsStarting(false);
    }
  }

  async function postAttemptAction(
    payload: Record<string, unknown>,
    options?: { deferViewApply?: boolean },
  ) {
    if (!runtimeView) return null;
    const res = await fetch(
      `/api/assessments/attempts/${encodeURIComponent(runtimeView.attemptId)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      runtimeView?: SanitizedStudentAssessmentRuntimeView;
      lastCallAction?: AICallAction;
      callOpeningText?: string;
      voicePacket?: PreSynthesizedVoicePacket | null;
    };
    if (!res.ok || !data.ok || !data.runtimeView) {
      throw new Error(data.error ?? "Gagal mengirim tindakan asesmen.");
    }
    if (!options?.deferViewApply) {
      setRuntimeView(data.runtimeView);
      if (data.lastCallAction) setLastCallAction(data.lastCallAction);
      if (data.callOpeningText) setServerCallOpeningText(data.callOpeningText);
      setLastVoicePacket(data.voicePacket ?? null);
    }
    return data;
  }

  async function submitTurn(
    rawText: string,
    channel: "chat" | "voice_call",
    timeout = false,
    isRetry = false,
  ) {
    if (!runtimeView || runtimeView.status !== "in_progress") return;
    const trimmed = rawText.trim().slice(0, 200);
    if (!timeout && !trimmed) {
      setFocusTrigger((n) => n + 1);
      return;
    }

    if (sendingLockRef.current || isSending || isVoiceCallResponding) {
      setFocusTrigger((n) => n + 1);
      return;
    }

    sendingLockRef.current = true;
    const startedMs = Date.now();

    if (channel === "chat") {
      if (!isRetry || inputText.trim() === trimmed) {
        setInputText("");
      }
      getCallAudioSingleton().unlockOnUserGesture();
      setPendingStudentMsg({
        id: `opt-exam-${startedMs}`,
        sender: "student",
        text: trimmed,
        timestamp: new Date().toISOString(),
        channel: "chat",
        deliveryStatus: "sending",
      });
      setIsSending(true);
      setStudentSendScrollTrigger((n) => n + 1);
      setFocusTrigger((n) => n + 1);
    } else {
      setIsVoiceCallResponding(true);
    }
    setErrorMessage(null);

    try {
      const pendingScreenEvents = drainForTurn();
      const data = await postAttemptAction(
        {
          action: "send_message",
          studentText: trimmed,
          channel,
          timeout,
          ...(pendingScreenEvents.length > 0
            ? { screenEvents: pendingScreenEvents }
            : {}),
        },
        { deferViewApply: channel === "chat" },
      );

      if (channel === "chat" && data?.runtimeView) {
        setPendingStudentMsg((prev) =>
          prev ? { ...prev, deliveryStatus: "delivered" } : null,
        );

        if (data.lastCallAction !== "START_CALL") {
          const reducedMotion =
            typeof window !== "undefined" &&
            typeof window.matchMedia === "function" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          const lastScammerMsg = [...data.runtimeView.messages]
            .reverse()
            .find((m) => m.sender === "scammer");
          const { readPauseMs, typingDurationMs } = computeHumanChatPacingMs(
            lastScammerMsg?.text ?? "",
            reducedMotion,
          );

          if (readPauseMs > 0) {
            await new Promise<void>((resolve) => {
              pacingTimerRef.current = setTimeout(() => {
                pacingTimerRef.current = null;
                resolve();
              }, readPauseMs);
            });
          }

          if (typingDurationMs > 0) {
            setTypingIndicatorVisible(true);
            await new Promise<void>((resolve) => {
              pacingTimerRef.current = setTimeout(() => {
                pacingTimerRef.current = null;
                resolve();
              }, typingDurationMs);
            });
          }
        }

        setTypingIndicatorVisible(false);
        setRuntimeView(data.runtimeView);
        if (data.lastCallAction) setLastCallAction(data.lastCallAction);
        if (data.callOpeningText) setServerCallOpeningText(data.callOpeningText);
        setLastVoicePacket(data.voicePacket ?? null);
      }

      setPendingStudentMsg(null);
      if (channel === "chat") {
        setFocusTrigger((n) => n + 1);
      }
    } catch (err) {
      setTypingIndicatorVisible(false);
      if (channel === "chat") {
        setPendingStudentMsg((prev) =>
          prev
            ? { ...prev, deliveryStatus: "failed" }
            : {
              id: `opt-exam-failed-${Date.now()}`,
              sender: "student",
              text: trimmed,
              timestamp: new Date().toISOString(),
              channel: "chat",
              deliveryStatus: "failed",
            },
        );
        setInputText((prev) => prev || trimmed);
        setFocusTrigger((n) => n + 1);
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : "Gagal mengirim pesan.",
        );
      }
    } finally {
      sendingLockRef.current = false;
      setIsSending(false);
      setTypingIndicatorVisible(false);
      setIsVoiceCallResponding(false);
    }
  }

  async function handleRequestProactiveNudge() {
    if (!runtimeView || runtimeView.status !== "in_progress") return;
    if (sendingLockRef.current || isVoiceCallResponding) return;
    const prevCount = runtimeView.messages.filter(
      (m) => m.channel === "voice_call" && m.sender === "scammer",
    ).length;
    try {
      const pendingScreenEvents = drainForTurn();
      const out = await postAttemptAction({
        action: "call_nudge",
        ...(pendingScreenEvents.length > 0
          ? { screenEvents: pendingScreenEvents }
          : {}),
      });
      if (out?.runtimeView) {
        const nextCount = out.runtimeView.messages.filter(
          (m) => m.channel === "voice_call" && m.sender === "scammer",
        ).length;
        if (nextCount > prevCount) {
          setCallNudgeSeq((n) => n + 1);
        }
      }
    } catch {
      // Abaikan gangguan jaringan ringan untuk dorongan proaktif
    }
  }

  const isBriefingOpen = runtimeView === null;
  const currentWallet =
    runtimeView?.currentWallet ?? preChatCfg.initialWalletBalance;
  const inspectedSet = new Set(runtimeView?.inspectedClues ?? []);

  const companionProps = {
    scenarioId,
    mode: "exam" as const,
    persona: pkg.scammerPersona,
    isSenderInspected: inspectedSet.has("profile"),
    isFileInspected: inspectedSet.has("file"),
    isLinkInspected: inspectedSet.has("link"),
    isInactive: isBriefingOpen,
    onInspectSender: () => {
      if (!isBriefingOpen) {
        void postAttemptAction({ action: "inspect_evidence", clue: "profile" });
      }
    },
    onInspectLink: () => {
      if (!isBriefingOpen) {
        void postAttemptAction({ action: "inspect_evidence", clue: "link" });
      }
    },
    onFinishEarly: () => {
      if (!isBriefingOpen) {
        void postAttemptAction({ action: "finish_early" });
      }
    },
    onBlockContact: () => {
      if (!isBriefingOpen) {
        void postAttemptAction({ action: "block_contact" });
      }
    },
    onReportContact: () => {
      if (!isBriefingOpen) {
        void postAttemptAction({ action: "report_contact" });
      }
    },
  };

  return (
    <section
      aria-label={`Tugas ${sessionTitle}`}
      className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden"
    >
      {isBriefingOpen && (
        <PreChatBriefingSheet
          view={assessmentBriefingView}
          backHref="/student/scenarios"
          onStart={() => void handleStartAssessment()}
          onBack={() => router.push("/student/scenarios")}
        />
      )}

      <div className="mx-auto flex h-full min-h-0 w-full max-w-[1040px] flex-1 items-stretch justify-center gap-4 overflow-hidden">
        <div
          data-chat-card="true"
          className="flex h-full min-h-0 w-full max-w-[680px] flex-1 flex-col overflow-hidden bg-surface md:rounded-[26px] md:border md:border-line md:shadow-xs"
        >
          <MinimizedCallBar variant="mobile-bar" snapshot={miniSnapshot} />

          <SimulatorMessageFeed
            scenarioId={scenarioId}
            mode="exam"
            persona={pkg.scammerPersona}
            messages={combinedMessages}
            isTyping={typingIndicatorVisible}
            isChatContentHidden={showInlineApkStage || showInlineFormStage}
            scammerNudgeSeq={callNudgeSeq}
            onRequestProactiveNudge={() => void handleRequestProactiveNudge()}
            voiceCallEscalationRequested={false}
            lastCallAction={lastCallAction}
            callSequence={runtimeView?.callSequence ?? 0}
            canStartCall={runtimeView?.canStartCall ?? true}
            voiceTimeoutMs={runtimeView?.voiceTimeoutMs}
            pendingCallOffer={Boolean(runtimeView?.pendingCallOffer)}
            voiceCallStarted={Boolean(runtimeView?.voiceCallStarted)}
            isSessionActive={!isBriefingOpen}
            sessionId={runtimeView?.attemptId ?? `pending-${sessionId}`}
            voiceConfigured={voiceConfigured}
            lastVoicePacket={lastVoicePacket}
            serverCallOpeningText={serverCallOpeningText}
            callLogSummaries={runtimeView?.callLogSummaries ?? []}
            onRequestCallOpening={async (initiator, callSessionId) => {
              try {
                const out = await postAttemptAction({
                  action: "start_call",
                  initiator,
                  callSessionId,
                });
                return out?.callOpeningText ?? null;
              } catch {
                return null;
              }
            }}
            onRecordVoiceTurn={(info: ResolvedVoiceTurnTelemetry) => {
              void postAttemptAction({
                action: "record_voice_turn",
                callId: info.callId,
                turnIndex: info.turnIndex,
                text: info.text,
                voiceSource: info.voiceSource,
                ...(info.fallbackReason
                  ? { fallbackReason: info.fallbackReason }
                  : {}),
              }).catch(() => { });
            }}
            onCommitCallSession={(payload: CommittedCallSessionPayload) => {
              void postAttemptAction({
                action: "commit_call_log",
                callLog: payload,
              }).catch(() => { });
            }}
            studentSendScrollTrigger={studentSendScrollTrigger}
            isVoiceCallResponding={isVoiceCallResponding}
            hudSlot={
              !isBriefingOpen ? (
                <SimulatorHudBar
                  mode="exam"
                  hud={{
                    wallet: currentWallet,
                    integ: currentWallet === 0 ? 20 : 100,
                  }}
                  decisions={[]}
                  isEnded={false}
                  highlightWallet={highlightWalletOnce}
                />
              ) : null
            }
            mobileOptionsSlot={
              <SimulatorCompanionPanel {...companionProps} compact />
            }
            onInspectSenderProfile={() =>
              void postAttemptAction({
                action: "inspect_evidence",
                clue: "profile",
              })
            }
            onOpenAttachmentFile={(filename) => {
              if (scenarioFormConfig && !filename.toLowerCase().endsWith(".apk")) {
                setIsFormStageFocused(true);
                return;
              }
              setApkFilename(filename);
              setApkModalStage((prev) =>
                prev === "CLOSED" ? "STAGE_1_LOADING_LURE" : prev,
              );
              if (filename.toLowerCase().endsWith(".apk")) {
                setGuidedApkStep((prev) => prev ?? "opened");
              } else {
                setGuidedApkStep(null);
              }
              setIsApkStageFocused(true);
            }}
            onOpenSimForm={
              scenarioFormConfig
                ? () => setIsFormStageFocused(true)
                : undefined
            }
            onInspectAttachmentFile={() =>
              void postAttemptAction({
                action: "inspect_evidence",
                clue: "file",
              })
            }
            onInspectLink={() =>
              void postAttemptAction({
                action: "inspect_evidence",
                clue: "link",
              })
            }
            onRejectCall={() => {
              setLastCallAction("NONE");
              void postAttemptAction({ action: "reject_call" });
              setFocusTrigger((n) => n + 1);
            }}
            onUnansweredCallTimeout={() => {
              setLastCallAction("NONE");
              void postAttemptAction({ action: "timeout_call" });
              setFocusTrigger((n) => n + 1);
            }}
            onClearCallAction={() => setLastCallAction("NONE")}
            onCallActiveChange={setIsVoiceCallActive}
            onCallClosedFocusComposer={() => setFocusTrigger((n) => n + 1)}
            onSubmitCallReply={(text) => void submitTurn(text, "voice_call")}
            onCallTimeout={() => void submitTurn("", "voice_call", true)}
            onRetryFailedMessage={(_id, text) => {
              setPendingStudentMsg(null);
              void submitTurn(text, "chat", false, true);
            }}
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

          {showInlineFormStage && scenarioFormConfig && (
            <SimulatedDataFormStage
              mode="exam"
              config={scenarioFormConfig}
              isDomainInspected={companionProps.isLinkInspected}
              isFileInspected={companionProps.isFileInspected}
              onInspectDomain={() =>
                void postAttemptAction({
                  action: "inspect_evidence",
                  clue: "link",
                })
              }
              onInspectFile={() =>
                void postAttemptAction({
                  action: "inspect_evidence",
                  clue: "file",
                })
              }
              onEmitScreenEvent={enqueueSafeEvent}
              onSwitchToChat={() => setIsFormStageFocused(false)}
              onCancel={() => {
                setIsFormStageFocused(false);
                setFocusTrigger((n) => n + 1);
              }}
              onRequestHelp={() => {
                requestFakeUiHelp();
                setIsFormStageFocused(false);
              }}
              onSubmitSafeMetadata={(submittedFields: SafeFieldMetadata[]) => {
                setIsFormStageFocused(false);
                void postAttemptAction({
                  action: "submit_sim_form",
                  submittedFields,
                });
              }}
            />
          )}

          {showInlineApkStage && (
            <ApkTrapModal
              inlineStage
              stage={apkModalStage}
              mode="exam"
              filename={apkFilename}
              initialWallet={preChatCfg.initialWalletBalance}
              finalWallet={0}
              guidedApkStep={guidedApkStep}
              onGuidedApkStepChange={(nextStep) => setGuidedApkStep(nextStep)}
              onConfirmInstalledAppOpen={(openedApp) => {
                if (openedApp) {
                  recordApkAppOpened();
                }
                setGuidedApkStep(null);
                setApkModalStage("STAGE_3_DISCLOSURE");
                void postAttemptAction({ action: "install_apk" });
              }}
              onSwitchToChat={() => setIsApkStageFocused(false)}
              onRequestHelp={() => {
                requestFakeUiHelp();
                setIsApkStageFocused(false);
              }}
              onAdvanceToPermissions={() => setApkModalStage("STAGE_2_PERMISSIONS")}
              onCancel={() => {
                recordApkRefused();
                setGuidedApkStep(null);
                setApkModalStage("CLOSED");
                setIsApkStageFocused(false);
                setFocusTrigger((n) => n + 1);
              }}
              onConfirmInstall={() => {
                setGuidedApkStep(null);
                setApkModalStage("STAGE_3_DISCLOSURE");
                void postAttemptAction({ action: "install_apk" });
              }}
              onFinishDisclosure={() => {
                setGuidedApkStep(null);
                setApkModalStage("CLOSED");
                setIsApkStageFocused(false);
                setFocusTrigger((n) => n + 1);
              }}
            />
          )}

          {!showInlineApkStage && !showInlineFormStage && (
            <ChatComposerBar
              id="assessment-free-text-input"
              value={inputText}
              onChange={setInputText}
              onRequestSend={() => void submitTurn(inputText, "chat")}
              disabled={isBriefingOpen || isVoiceCallActive}
              isWaitingReply={isSending}
              focusTrigger={focusTrigger}
              placeholder={
                isBriefingOpen
                  ? "Tekan Mulai untuk membuka percakapan"
                  : isVoiceCallActive
                    ? "Sedang di dalam panggilan telepon"
                    : "Ketik balasanmu"
              }
            />
          )}
        </div>

        <aside className="chat-scroll hidden h-full min-h-0 w-[320px] shrink-0 overflow-y-auto pr-0.5 lg:block">
          <MinimizedCallBar variant="desktop-card" snapshot={miniSnapshot} />
          <SimulatorCompanionPanel {...companionProps} />
        </aside>
      </div>
    </section>
  );
}
