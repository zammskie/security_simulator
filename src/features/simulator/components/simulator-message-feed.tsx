"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  MoreVertical,
  Phone,
  PhoneIncoming,
  X,
} from "lucide-react";
import { IncomingCallBanner } from "../../sim/incoming-call-banner";
import { IncomingCallPlayer } from "../../sim/incoming-call-player";
import {
  type CallClipIntentKey,
  type PreSynthesizedVoicePacket,
  getCallAudioSingleton,
} from "../../sim/call-audio";
import type { SimMode } from "../../sim/score";
import { cn } from "../../../lib/cn";
import { formatTime } from "../../../lib/format";
import type { ChatMessageRecord, IntentCategory } from "../contracts/engine-contracts";
import type { AICallAction } from "../engine/call-action-policy";
import type { ScenarioId, ScammerPersonaConfig } from "../engine/types";
import { AttachmentTrapCard } from "./attachment-trap-card";
import { SimulatorCoachCard } from "./simulator-coach-card";
import { INTENT_CATEGORY_LABEL, NARRATIVE_STAGE_LABEL } from "./simulator-stage-meta";
import {
  type CompletedVoiceCallCardData,
  VoiceCallTranscriptCard,
} from "./voice-call-transcript-card";

function mapIntentToCallClipIntent(intent?: IntentCategory): CallClipIntentKey {
  if (!intent) return "ENTRY";
  switch (intent) {
    case "REFUSE":
    case "REQUEST_VERIFICATION":
    case "EXPRESS_SUSPICION":
      return "SAFE";
    case "COMPLY":
    case "SHARE_SENSITIVE_INFORMATION":
    case "CLAIM_INSTALLED_APPLICATION":
    case "CLAIM_GRANTED_PERMISSION":
      return "COMPROMISED";
    case "UNKNOWN":
      return "OUT_OF_BOUNDS";
    default:
      return "PROBING";
  }
}

function formatShortBubbleTime(iso: string): string {
  return formatTime(iso).replace(/\s*WIB$/i, "").replace(":", ".");
}

function DeliveredDoubleCheckIcon() {
  return (
    <svg
      viewBox="0 0 18 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="inline-block h-3 w-3.5 shrink-0"
    >
      <path d="M1.5 6.5l3.2 3.2L11.5 3" />
      <path d="M6.5 6.5l3.2 3.2L16.5 3" />
    </svg>
  );
}

export function SimulatorMessageFeed({
  scenarioId: _scenarioId = "SC-01",
  mode = "edu",
  persona,
  messages,
  isTyping,
  voiceCallEscalationRequested,
  lastCallAction = "NONE",
  pendingCallOffer = false,
  voiceCallStarted = false,
  debugMode = false,
  isSessionActive = true,
  sessionId = "default-call-session",
  voiceConfigured = false,
  lastVoicePacket = null,
  lastDetectedIntent,
  apkCancelledCount = 0,
  hudSlot,
  mobileOptionsSlot,
  onInspectSenderProfile,
  onOpenAttachmentFile,
  onInspectAttachmentFile,
  onRejectCall,
  onCallActiveChange,
  onSubmitCallReply,
  onCallTimeout,
  isVoiceCallResponding = false,
}: {
  scenarioId?: ScenarioId;
  mode?: SimMode;
  persona: ScammerPersonaConfig;
  messages: ChatMessageRecord[];
  isTyping: boolean;
  voiceCallEscalationRequested: boolean;
  lastCallAction?: AICallAction;
  pendingCallOffer?: boolean;
  voiceCallStarted?: boolean;
  /** Hanya menampilkan label intent/stage teknis jika debugMode === true. */
  debugMode?: boolean;
  isSessionActive?: boolean;
  sessionId?: string;
  voiceConfigured?: boolean;
  lastVoicePacket?: PreSynthesizedVoicePacket | null;
  lastDetectedIntent?: IntentCategory;
  apkCancelledCount?: number;
  isVoiceCallResponding?: boolean;
  hudSlot?: ReactNode;
  mobileOptionsSlot?: ReactNode;
  onInspectSenderProfile?: () => void;
  onOpenAttachmentFile?: (filename: string) => void;
  onInspectAttachmentFile?: (filename: string) => void;
  onRejectCall?: () => void;
  onCallActiveChange?: (active: boolean) => void;
  onSubmitCallReply?: (text: string) => void;
  onCallTimeout?: () => void;
}) {
  const feedRef = useRef<HTMLDivElement | null>(null);
  const prevSessionIdRef = useRef(sessionId);
  const autoStartedCallForSessionRef = useRef<string | null>(null);
  const [inspectedAttachmentMsgIds, setInspectedAttachmentMsgIds] = useState<string[]>(
    [],
  );
  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const [isCallOfferDismissed, setIsCallOfferDismissed] = useState(false);
  const [autoAnswerOutgoing, setAutoAnswerOutgoing] = useState(false);
  const [callBaselineStudentCount, setCallBaselineStudentCount] = useState(0);
  const [callInstanceId, setCallInstanceId] = useState(1);
  const [hasEverOpenedCall, setHasEverOpenedCall] = useState(false);
  const [completedCallCards, setCompletedCallCards] = useState<
    CompletedVoiceCallCardData[]
  >([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const shortPersonaName =
    persona.displayName.split("—")[0]?.trim() || persona.displayName;

  const chatOnlyMessages = messages.filter(
    (m) => m.channel !== "voice_call" || Boolean(m.attachmentLabel),
  );
  const voiceCallMessages = messages.filter((m) => m.channel === "voice_call");
  const voiceStudentMessageCount = voiceCallMessages.filter(
    (m) => m.sender === "student",
  ).length;

  useEffect(() => {
    if (prevSessionIdRef.current !== sessionId) {
      prevSessionIdRef.current = sessionId;
      autoStartedCallForSessionRef.current = null;
      const t = setTimeout(() => {
        setInspectedAttachmentMsgIds([]);
        setIsCallModalOpen(false);
        setIsCallOfferDismissed(false);
        setHasEverOpenedCall(false);
        setCompletedCallCards([]);
        setAutoAnswerOutgoing(false);
        setCallBaselineStudentCount(0);
        setCallInstanceId((prev) => prev + 1);
        setMobileMenuOpen(false);
      }, 0);
      onCallActiveChange?.(false);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [sessionId, onCallActiveChange]);

  useEffect(() => {
    onCallActiveChange?.(Boolean(isCallModalOpen && isSessionActive));
  }, [isCallModalOpen, isSessionActive, onCallActiveChange]);

  const contextualOpeningGreeting = (() => {
    const lastStudentChat =
      [...chatOnlyMessages].reverse().find((m) => m.sender === "student")?.text ?? "";
    const askedForGuidance = /\b(tele?pon|ajar|pandu|bantu|isi|alamat|langkah)\b/i.test(
      lastStudentChat,
    );
    if (askedForGuidance) {
      return "Halo Kak, ini Andi kurir Semarang yg barusan chat. Ini sambil telepon saya pandu pelan-pelan ya, coba Kakak lihat berkas foto bukti paket tadi di ruang chat.";
    }
    return "Halo Kak, ini Andi dari gudang ekspedisi Semarang yg barusan chat soal paket kehujanan tadi. Biar Kakak yakin, coba dicek dulu berkas foto buktinya di chat ya Kak.";
  })();

  const activeCallVoiceSessionId = `${sessionId}-call-${callInstanceId}`;

  useEffect(() => {
    const shouldAutoStartIncomingCall =
      isSessionActive &&
      !isTyping &&
      (lastCallAction === "START_CALL" || voiceCallStarted) &&
      autoStartedCallForSessionRef.current !== sessionId;

    if (shouldAutoStartIncomingCall) {
      autoStartedCallForSessionRef.current = sessionId;
      const nextCallIdx = callInstanceId + 1;
      const player = getCallAudioSingleton();
      player.prewarmVoiceTurn(
        contextualOpeningGreeting,
        `${sessionId}-call-${nextCallIdx}`,
        voiceConfigured,
      );
      const timer = setTimeout(() => {
        setCallBaselineStudentCount(voiceStudentMessageCount);
        setAutoAnswerOutgoing(false);
        setIsCallOfferDismissed(false);
        setCallInstanceId((prev) => prev + 1);
        setIsCallModalOpen(true);
        setHasEverOpenedCall(true);
      }, 0);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [
    isSessionActive,
    isTyping,
    lastCallAction,
    voiceCallStarted,
    sessionId,
    voiceStudentMessageCount,
    contextualOpeningGreeting,
    callInstanceId,
    voiceConfigured,
  ]);

  const canShowIncomingCallOffer = Boolean(
    (pendingCallOffer ||
      (voiceCallEscalationRequested &&
        lastCallAction !== "START_CALL" &&
        !voiceCallStarted)) &&
      !isCallOfferDismissed &&
      !isTyping &&
      isSessionActive &&
      !isCallModalOpen,
  );

  useEffect(() => {
    if (!isCallModalOpen) {
      const player = getCallAudioSingleton();
      if (!player.isAnswered) {
        player.stopRingtone();
      }
    }
  }, [isCallModalOpen]);

  const callTurnIndex = Math.max(
    0,
    voiceStudentMessageCount - callBaselineStudentCount,
  );
  const callTurnIntent: CallClipIntentKey =
    callTurnIndex === 0 ? "ENTRY" : mapIntentToCallClipIntent(lastDetectedIntent);

  const liveScammerCallText = (() => {
    const voiceScammerMsgs = voiceCallMessages.filter((m) => m.sender === "scammer");
    if (voiceScammerMsgs.length > 0) {
      return voiceScammerMsgs[voiceScammerMsgs.length - 1]?.text;
    }
    return undefined;
  })();

  function handleOpenIncomingCallModal() {
    if (!isCallModalOpen) {
      setCallBaselineStudentCount(voiceStudentMessageCount);
      setAutoAnswerOutgoing(false);
      setCallInstanceId((prev) => prev + 1);
      setIsCallModalOpen(true);
      setHasEverOpenedCall(true);
    }
  }

  function handleAnswerIncomingCallFromBanner() {
    const player = getCallAudioSingleton();
    player.unlockOnUserGesture();
    autoStartedCallForSessionRef.current = sessionId;
    if (!isCallModalOpen) {
      setCallBaselineStudentCount(voiceStudentMessageCount);
      setCallInstanceId((prev) => prev + 1);
    }
    setAutoAnswerOutgoing(true);
    setIsCallModalOpen(true);
    setHasEverOpenedCall(true);
  }

  function handleStartOutgoingCallToCourier() {
    if (!isSessionActive) return;
    const player = getCallAudioSingleton();
    player.unlockOnUserGesture();
    autoStartedCallForSessionRef.current = sessionId;
    if (!isCallModalOpen) {
      setCallBaselineStudentCount(voiceStudentMessageCount);
      setCallInstanceId((prev) => prev + 1);
    }
    setIsCallOfferDismissed(false);
    setAutoAnswerOutgoing(true);
    setIsCallModalOpen(true);
    setHasEverOpenedCall(true);
  }

  function handleRejectIncomingCall() {
    setIsCallModalOpen(false);
    setIsCallOfferDismissed(true);
    onRejectCall?.();
  }

  function handleHangupCall() {
    setIsCallModalOpen(false);
    setIsCallOfferDismissed(true);
  }

  useEffect(() => {
    const el = feedRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [chatOnlyMessages.length, isTyping]);

  function toggleInspectAttachment(msgId: string, filename: string) {
    const willInspect = !inspectedAttachmentMsgIds.includes(msgId);
    setInspectedAttachmentMsgIds((prev) =>
      willInspect ? [...prev, msgId] : prev.filter((id) => id !== msgId),
    );
    if (willInspect) {
      onInspectAttachmentFile?.(filename);
    }
  }

  const latestScammerMsg = [...chatOnlyMessages]
    .reverse()
    .find((m) => m.sender === "scammer");
  const shouldShowCoachCard =
    mode === "edu" &&
    Boolean(latestScammerMsg) &&
    (chatOnlyMessages.length >= 2 ||
      Boolean(latestScammerMsg?.attachmentLabel) ||
      pendingCallOffer);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Header Aplikasi Pesan */}
      <div className="flex min-h-[62px] items-center justify-between gap-2 border-b border-line bg-surface px-2.5 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href="/student/scenarios"
            aria-label="Kembali ke daftar skenario"
            className="inline-flex h-11 w-9 shrink-0 items-center justify-center rounded-xl text-fg transition-colors hover:bg-surface-2"
          >
            <ChevronLeft className="h-6 w-6" />
          </Link>

          <button
            type="button"
            onClick={onInspectSenderProfile}
            title="Ketuk untuk memeriksa profil pengirim"
            className="flex min-w-0 cursor-pointer items-center gap-2.5 rounded-xl py-1 pr-2 text-left transition-opacity hover:opacity-90"
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent font-display text-sm font-bold text-accent-ink">
              KK
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-[15px] font-bold leading-tight text-fg sm:text-base">
                {shortPersonaName}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-fg-muted">
                <span className="h-2 w-2 rounded-full bg-safe" aria-hidden="true" />
                <span>{isTyping ? "sedang mengetik..." : "online"}</span>
              </p>
            </div>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isSessionActive && !isCallModalOpen && !canShowIncomingCallOffer && (
            <button
              type="button"
              data-start-call-btn="true"
              onClick={handleStartOutgoingCallToCourier}
              aria-label="Telepon Kurir"
              title="Telepon Kurir"
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-brand text-brand-ink shadow-2xs transition-colors hover:bg-brand-hover"
            >
              <Phone className="h-5 w-5" />
            </button>
          )}

          {canShowIncomingCallOffer && (
            <button
              type="button"
              data-start-call-btn="true"
              onClick={handleOpenIncomingCallModal}
              aria-label="Panggilan suara masuk"
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-xs font-bold text-accent-ink shadow-xs transition-colors hover:bg-accent-hover"
            >
              <PhoneIncoming className="h-4 w-4 animate-pulse" />
              <span>Angkat</span>
            </button>
          )}

          {mobileOptionsSlot && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label="Pengaturan latihan"
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-line bg-canvas text-fg transition-colors hover:bg-surface-2 lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <MoreVertical className="h-5 w-5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Panel Opsi Ringkas di HP */}
      {mobileMenuOpen && mobileOptionsSlot && (
        <div className="max-h-[65dvh] overflow-y-auto border-b border-line bg-canvas lg:hidden">
          {mobileOptionsSlot}
        </div>
      )}

      {/* Bilah HUD Satu Baris */}
      {hudSlot}

      {/* Banner Panggilan Suara Masuk */}
      {canShowIncomingCallOffer && (
        <IncomingCallBanner
          mode={mode}
          callerName={shortPersonaName}
          isCallModalOpen={isCallModalOpen}
          onAnswerCall={handleAnswerIncomingCallFromBanner}
          onRejectCall={handleRejectIncomingCall}
        />
      )}

      {/* Overlay Panggilan Telepon Layar Penuh */}
      {isCallModalOpen && isSessionActive && (
        <IncomingCallPlayer
          key={`call-modal-${sessionId}-${callInstanceId}`}
          node="N2B"
          intent={callTurnIntent}
          sessionId={activeCallVoiceSessionId}
          voiceConfigured={voiceConfigured}
          callerName={shortPersonaName}
          callerNumber={persona.contactLabel}
          autoAnswer={autoAnswerOutgoing}
          initialGreetingText={contextualOpeningGreeting}
          liveScammerReplyText={liveScammerCallText}
          voicePacket={lastVoicePacket}
          callTurnIndex={callTurnIndex}
          isScammerResponding={isVoiceCallResponding}
          onReject={handleRejectIncomingCall}
          onHangup={handleHangupCall}
          onCallTranscriptCommit={(payload) => {
            const cardId = `${sessionId}-call-card-${callInstanceId}`;
            setCompletedCallCards((prev) =>
              prev.some((c) => c.id === cardId)
                ? prev
                : [
                    ...prev,
                    {
                      id: cardId,
                      callerName: shortPersonaName,
                      endedAt: payload.endedAt,
                      durationSeconds: payload.durationSeconds,
                      entries: payload.entries,
                    },
                  ],
            );
          }}
          onSubmitReply={(text) => {
            onSubmitCallReply?.(text);
          }}
          onTimeout={() => {
            onCallTimeout?.();
          }}
        />
      )}

      {/* Area Gelembung Pesan Chat */}
      <div
        ref={feedRef}
        aria-label="Riwayat percakapan simulasi"
        className="chat-dot-wallpaper min-h-0 flex-1 overflow-y-auto px-3.5 py-4 sm:px-5"
      >
        <div className="mb-3.5 flex flex-col items-center gap-2">
          <span className="rounded-full border border-line/70 bg-bubble-in px-3.5 py-1 text-xs font-semibold text-fg-muted shadow-2xs">
            Hari ini
          </span>
          <p className="max-w-md rounded-2xl border border-line/60 bg-bubble-in/85 px-3.5 py-1.5 text-center text-[11px] leading-snug text-fg-muted lg:hidden">
            Pesan dikirim ke AI dan suara dihasilkan komputer. Jangan ketik data pribadi asli.
          </p>
        </div>

        <div className="flex flex-col">
          {(() => {
            const latestAttachmentMsgId = [...chatOnlyMessages]
              .reverse()
              .find((m) => Boolean(m.attachmentLabel))?.id;

            return chatOnlyMessages.map((msg, idx) => {
              const isStudent = msg.sender === "student";
              const prevMsg = idx > 0 ? chatOnlyMessages[idx - 1] : undefined;
              const isFirstInGroup = !prevMsg || prevMsg.sender !== msg.sender;
              const isAttachmentInspected = inspectedAttachmentMsgIds.includes(msg.id);
              const showApkCard = Boolean(msg.attachmentLabel);
              const isLatestApkCard = showApkCard && msg.id === latestAttachmentMsgId;
              const isLastScammerMessage =
                !isStudent && msg.id === latestScammerMsg?.id;

              return (
                <div
                  key={msg.id}
                  className={cn(
                    "flex flex-col",
                    isFirstInGroup ? "mt-3" : "mt-1.5",
                    idx === 0 && "mt-0",
                  )}
                >
                  <div
                    className={cn(
                      "flex flex-col",
                      isStudent ? "items-end" : "items-start",
                    )}
                  >
                    <div
                      data-chat-bubble={isStudent ? "student" : "scammer"}
                      className={cn(
                        "max-w-[85%] px-4 py-2.5 text-[14.5px] leading-[1.48] shadow-2xs sm:max-w-[76%]",
                        isStudent
                          ? cn(
                              "bg-bubble-out text-white",
                              isFirstInGroup
                                ? "rounded-[20px] rounded-tr-[5px]"
                                : "rounded-[20px]",
                            )
                          : cn(
                              "border border-line/75 bg-bubble-in text-fg",
                              isFirstInGroup
                                ? "rounded-[20px] rounded-tl-[5px]"
                                : "rounded-[20px]",
                            ),
                      )}
                    >
                      {msg.channel === "voice_call" ? (
                        <p className="text-sm italic opacity-90">
                          Lampiran dikirim ke ruang chat saat panggilan berlangsung.
                        </p>
                      ) : (
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      )}

                      <div
                        className={cn(
                          "mt-1 flex items-center justify-end gap-1 text-[11px] leading-none",
                          isStudent ? "text-white/80" : "text-fg-subtle",
                        )}
                      >
                        <span className="num-tabular">
                          {formatShortBubbleTime(msg.timestamp)}
                        </span>
                        {isStudent && <DeliveredDoubleCheckIcon />}
                      </div>

                      {debugMode && (
                        <div
                          className={cn(
                            "mt-2 flex flex-wrap items-center gap-1.5 border-t pt-1.5 font-mono text-[10px]",
                            isStudent
                              ? "border-white/25 text-white/85"
                              : "border-line text-fg-muted",
                          )}
                        >
                          <span>{NARRATIVE_STAGE_LABEL[msg.stage]}</span>
                          {isStudent && msg.detectedIntent && (
                            <>
                              <span>·</span>
                              <span>{INTENT_CATEGORY_LABEL[msg.detectedIntent]}</span>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {showApkCard && (
                      <div className="mt-2 w-full max-w-[296px]">
                        <AttachmentTrapCard
                          filename="Foto-Paket.apk"
                          sizeLabel="4,2 MB"
                          isInspected={isAttachmentInspected}
                          disabled={!isSessionActive}
                          cancelledCount={isLatestApkCard ? apkCancelledCount : 0}
                          onOpenFile={() => onOpenAttachmentFile?.("Foto-Paket.apk")}
                          onToggleInspect={() =>
                            toggleInspectAttachment(msg.id, "Foto-Paket.apk")
                          }
                        />
                      </div>
                    )}
                  </div>

                  {isLastScammerMessage &&
                    shouldShowCoachCard &&
                    latestScammerMsg && (
                      <div className="mt-3">
                        <SimulatorCoachCard
                          latestScammerMessage={latestScammerMsg}
                          pendingCallOffer={pendingCallOffer}
                        />
                      </div>
                    )}
                </div>
              );
            });
          })()}

          {(() => {
            const isCallCurrentlyLive = Boolean(isCallModalOpen && isSessionActive);
            const fallbackPersistedCards: CompletedVoiceCallCardData[] =
              !isCallCurrentlyLive &&
              completedCallCards.length === 0 &&
              voiceCallMessages.length > 0
                ? [
                    {
                      id: `${sessionId}-persisted-voice-call`,
                      callerName: shortPersonaName,
                      endedAt:
                        voiceCallMessages[voiceCallMessages.length - 1]?.timestamp ??
                        new Date().toISOString(),
                      entries: voiceCallMessages.map((m) => ({
                        id: m.id,
                        speaker: m.sender === "student" ? "student" : "scammer",
                        text: m.text,
                        timestamp: m.timestamp,
                      })),
                    },
                  ]
                : [];
            const cardsToRender = isCallCurrentlyLive
              ? completedCallCards
              : [...completedCallCards, ...fallbackPersistedCards];

            return (
              <>
                {cardsToRender.map((card) => (
                  <VoiceCallTranscriptCard key={card.id} card={card} />
                ))}
                {isCallCurrentlyLive && (
                  <div className="mt-3 flex justify-center">
                    <div className="inline-flex items-center gap-2 rounded-full border border-line bg-bubble-in px-3.5 py-1 text-xs font-medium text-fg-muted shadow-2xs">
                      <PhoneIncoming className="h-3.5 w-3.5 text-brand" />
                      <span>Panggilan suara sedang berlangsung</span>
                    </div>
                  </div>
                )}
                {!isCallCurrentlyLive &&
                  cardsToRender.length === 0 &&
                  hasEverOpenedCall && (
                    <div className="mt-3 flex justify-center">
                      <div className="inline-flex items-center gap-2 rounded-full border border-line bg-bubble-in px-3.5 py-1 text-xs font-medium text-fg-muted shadow-2xs">
                        <PhoneIncoming className="h-3.5 w-3.5 text-brand" />
                        <span>Panggilan suara ditolak</span>
                      </div>
                    </div>
                  )}
              </>
            );
          })()}

          {isTyping && (
            <div className="mt-3 flex items-start" role="status" aria-live="polite">
              <div
                aria-label={`${shortPersonaName} sedang mengetik`}
                className="inline-flex items-center gap-1.5 rounded-[20px] rounded-tl-[5px] border border-line/75 bg-bubble-in px-4 py-3 shadow-2xs"
              >
                <span className="h-2 w-2 animate-bounce rounded-full bg-fg-subtle" />
                <span className="h-2 w-2 animate-pulse rounded-full bg-fg-subtle" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-fg-subtle" />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
