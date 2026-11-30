"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Send } from "lucide-react";
import {
  type ApkTrapStage,
} from "../sim/apk-trap";
import { ApkTrapModal } from "../sim/apk-trap-modal";
import {
  type PreSynthesizedVoicePacket,
  getCallAudioSingleton,
} from "../sim/call-audio";
import type { AICallAction } from "../simulator/engine/call-action-policy";
import type { ScenarioId } from "../simulator/engine/types";
import {
  getScenarioPreChatBriefingConfig,
  resolvePreChatBriefingView,
} from "../simulator/scenarios/pre-chat-briefing";
import { getScenarioById } from "../simulator/scenarios/registry";
import { PreChatBriefingSheet } from "../simulator/components/pre-chat-briefing-sheet";
import { SimulatorCompanionPanel } from "../simulator/components/simulator-companion-panel";
import { SimulatorHudBar } from "../simulator/components/simulator-hud-bar";
import { SimulatorMessageFeed } from "../simulator/components/simulator-message-feed";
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
  voiceConfigured = false,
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
  const [isStarting, setIsStarting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isVoiceCallActive, setIsVoiceCallActive] = useState(false);
  const [isVoiceCallResponding, setIsVoiceCallResponding] = useState(false);
  const [lastCallAction, setLastCallAction] = useState<AICallAction>("NONE");
  const [lastVoicePacket, setLastVoicePacket] =
    useState<PreSynthesizedVoicePacket | null>(null);
  const [apkModalStage, setApkModalStage] = useState<ApkTrapStage>("CLOSED");
  const [apkFilename, setApkFilename] = useState("Foto-Paket.apk");
  const [highlightWalletOnce, setHighlightWalletOnce] = useState(false);
  const [inputText, setInputText] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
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
          .catch(() => {});
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [runtimeView, closesAt]);

  if (!pkg) return null;

  // Jika percobaan sudah selesai dikirim / ditutup otomatis -> tampilkan layar sederhana tanpa skor & tanpa Coach Note
  if (runtimeView && runtimeView.status !== "in_progress") {
    return (
      <AssessmentSubmittedCard
        sessionTitle={sessionTitle}
        endedAt={runtimeView.endedAt}
        autoClosed={runtimeView.status === "auto_closed"}
      />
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
    } catch {
      setErrorMessage("Koneksi ke server terputus. Coba tekan Mulai kembali.");
    } finally {
      setIsStarting(false);
    }
  }

  async function postAttemptAction(payload: Record<string, unknown>) {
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
      voicePacket?: PreSynthesizedVoicePacket | null;
    };
    if (!res.ok || !data.ok || !data.runtimeView) {
      throw new Error(data.error ?? "Gagal mengirim tindakan asesmen.");
    }
    setRuntimeView(data.runtimeView);
    if (data.lastCallAction) setLastCallAction(data.lastCallAction);
    setLastVoicePacket(data.voicePacket ?? null);
    return data;
  }

  async function submitTurn(
    rawText: string,
    channel: "chat" | "voice_call",
    timeout = false,
  ) {
    if (!runtimeView || runtimeView.status !== "in_progress") return;
    const trimmed = rawText.trim();
    if (!trimmed || isSending || isVoiceCallResponding) return;

    if (channel === "chat") {
      setInputText("");
      getCallAudioSingleton().unlockOnUserGesture();
      setIsSending(true);
    } else {
      setIsVoiceCallResponding(true);
    }
    setErrorMessage(null);

    try {
      await postAttemptAction({
        action: "send_message",
        studentText: trimmed,
        channel,
        timeout,
      });
    } catch (err) {
      if (channel === "chat") setInputText((prev) => prev || trimmed);
      setErrorMessage(err instanceof Error ? err.message : "Gagal mengirim pesan.");
    } finally {
      setIsSending(false);
      setIsVoiceCallResponding(false);
    }
  }

  function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void submitTurn(inputText, "chat");
  }

  const isBriefingOpen = runtimeView === null;
  const currentWallet =
    runtimeView?.currentWallet ?? preChatCfg.initialWalletBalance;
  const inspectedSet = new Set(runtimeView?.inspectedClues ?? []);

  const companionProps = {
    mode: "exam" as const,
    persona: pkg.scammerPersona,
    isSenderInspected: inspectedSet.has("profile"),
    isFileInspected: inspectedSet.has("file"),
    isInactive: isBriefingOpen,
    canShowDevDebug: false,
    debugMode: false,
    onInspectSender: () => {
      if (!isBriefingOpen) {
        void postAttemptAction({ action: "inspect_evidence", clue: "profile" });
      }
    },
    onFinishEarly: () => {
      if (!isBriefingOpen) {
        void postAttemptAction({ action: "finish_early" });
      }
    },
  };

  return (
    <section aria-label={`Asesmen ${sessionTitle}`} className="space-y-4">
      {isBriefingOpen && (
        <PreChatBriefingSheet
          view={assessmentBriefingView}
          backHref="/student/scenarios"
          onStart={() => void handleStartAssessment()}
          onBack={() => router.push("/student/scenarios")}
        />
      )}

      <div className="mx-auto flex w-full max-w-[1030px] items-start justify-center gap-5">
        <div className="flex h-dvh w-full max-w-[680px] flex-1 flex-col overflow-hidden bg-surface md:h-[calc(100dvh-6.5rem)] md:min-h-[610px] md:max-h-[790px] md:rounded-[28px] md:border md:border-line">
          <SimulatorMessageFeed
            scenarioId={scenarioId}
            mode="exam"
            persona={pkg.scammerPersona}
            messages={runtimeView ? runtimeView.messages : []}
            isTyping={isSending}
            voiceCallEscalationRequested={false}
            lastCallAction={lastCallAction}
            pendingCallOffer={Boolean(runtimeView?.pendingCallOffer)}
            voiceCallStarted={Boolean(runtimeView?.voiceCallStarted)}
            debugMode={false}
            isSessionActive={!isBriefingOpen}
            sessionId={runtimeView?.attemptId ?? `pending-${sessionId}`}
            voiceConfigured={voiceConfigured}
            lastVoicePacket={lastVoicePacket}
            isVoiceCallResponding={isVoiceCallResponding}
            hudSlot={
              !isBriefingOpen ? (
                <SimulatorHudBar
                  mode="exam"
                  hud={{
                    wallet: currentWallet,
                    integ: currentWallet === 0 ? 20 : 100,
                    panic: 0,
                    pts: 0,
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
              void postAttemptAction({ action: "inspect_evidence", clue: "profile" })
            }
            onOpenAttachmentFile={(filename) => {
              setApkFilename(filename);
              setApkModalStage("STAGE_1_LOADING_LURE");
            }}
            onInspectAttachmentFile={() =>
              void postAttemptAction({ action: "inspect_evidence", clue: "file" })
            }
            onRejectCall={() => {
              setLastCallAction("NONE");
              void postAttemptAction({ action: "reject_call" });
            }}
            onCallActiveChange={setIsVoiceCallActive}
            onSubmitCallReply={(text) => void submitTurn(text, "voice_call")}
            onCallTimeout={() =>
              void submitTurn(
                "Halo? Saya masih bingung maksudnya pak.",
                "voice_call",
                true,
              )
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

          <form
            onSubmit={handleFormSubmit}
            className="border-t border-line bg-surface px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom,0px))] sm:px-4"
          >
            <div className="flex items-center gap-2.5">
              <label htmlFor="assessment-free-text-input" className="sr-only">
                Ketik balasanmu
              </label>
              <input
                id="assessment-free-text-input"
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={isBriefingOpen || isSending || isVoiceCallActive}
                placeholder={
                  isBriefingOpen
                    ? "Tekan Mulai pada kartu pengantar asesmen..."
                    : isVoiceCallActive
                      ? "Sedang di dalam panggilan telepon..."
                      : "Ketik balasanmu"
                }
                className="min-h-11 min-w-0 flex-1 rounded-full border border-transparent bg-surface-2 px-4 py-2.5 text-sm text-fg placeholder:text-fg-subtle focus:border-brand focus:bg-surface focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                aria-label="Kirim pesan"
                disabled={
                  isBriefingOpen ||
                  isSending ||
                  isVoiceCallActive ||
                  inputText.trim().length === 0
                }
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand text-brand-ink hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>

        <aside className="hidden w-[315px] shrink-0 lg:block">
          <SimulatorCompanionPanel {...companionProps} />
        </aside>
      </div>

      <ApkTrapModal
        stage={apkModalStage}
        mode="exam"
        filename={apkFilename}
        initialWallet={preChatCfg.initialWalletBalance}
        finalWallet={currentWallet}
        onAdvanceToPermissions={() => setApkModalStage("STAGE_2_PERMISSIONS")}
        onConfirmInstall={() => {
          setApkModalStage("CLOSED");
          void postAttemptAction({ action: "install_apk" });
        }}
        onCancel={() => setApkModalStage("CLOSED")}
        onFinishDisclosure={() => setApkModalStage("CLOSED")}
      />
    </section>
  );
}
