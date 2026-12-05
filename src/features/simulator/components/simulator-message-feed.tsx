"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ChevronLeft,
  ExternalLink,
  Lightbulb,
  MoreVertical,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import {
  getScenarioActorShortName,
  getScenarioAttachmentMeta,
  getScenarioBioLinkMeta,
} from "../../sim/scenario-meta";
import { IncomingCallBanner } from "../../sim/incoming-call-banner";
import {
  type CommittedCallSessionPayload,
  IncomingCallPlayer,
  type ResolvedVoiceTurnTelemetry,
} from "../../sim/incoming-call-player";
import {
  type CallClipIntentKey,
  type PreSynthesizedVoicePacket,
  getCallAudioSingleton,
} from "../../sim/call-audio";
import { formatCallDuration } from "../../sim/call-speech-recognition";
import type { SimMode } from "../../sim/score";
import { cn } from "../../../lib/cn";
import { formatTime } from "../../../lib/format";
import type { SanitizedCallLogSummary } from "../../../lib/services/simulator-debug-store";
import type { IntentCategory, NarrativeStage } from "../contracts/engine-contracts";
import type { AICallAction } from "../engine/call-action-policy";
import type { ScenarioId, ScammerPersonaConfig } from "../engine/types";
import type {
  StudentCoachNoteItem,
  StudentDisplayMessage,
} from "../runtime/student-conversation-http";
import { AttachmentTrapCard } from "./attachment-trap-card";
import { CoachNotesList } from "./coach-notes-list";
import { useSimulationCallContext } from "./simulation-call-context";

export type MessageDeliveryStatus = "sending" | "delivered" | "failed";

export interface FeedMessageItem extends StudentDisplayMessage {
  deliveryStatus?: MessageDeliveryStatus;
  stage?: NarrativeStage;
  nodeId?: string;
}

export type ChronologicalTimelineItem =
  | {
      kind: "message";
      key: string;
      sortMs: number;
      orderIndex: number;
      message: FeedMessageItem;
    }
  | {
      kind: "call_log";
      key: string;
      sortMs: number;
      orderIndex: number;
      callStatus: "ongoing" | "answered" | "unanswered" | "unconnected";
      durationSeconds: number;
    };

export function buildChronologicalChatTimeline(params: {
  messages: readonly FeedMessageItem[];
  callLogs: readonly SanitizedCallLogSummary[];
  liveCall?: { id: string; startedAt: string } | null;
}): ChronologicalTimelineItem[] {
  const items: ChronologicalTimelineItem[] = [];
  let seq = 0;

  for (const msg of params.messages) {
    const parsed = Date.parse(msg.timestamp);
    items.push({
      kind: "message",
      key: `msg-${msg.id}`,
      sortMs: Number.isFinite(parsed) ? parsed : 0,
      orderIndex: seq++,
      message: msg,
    });
  }

  const renderedIds = new Set<string>();
  for (const log of params.callLogs) {
    renderedIds.add(log.id);
    const tsRaw = log.startedAt || log.endedAt;
    const parsed = Date.parse(tsRaw);
    const resolvedStatus: "answered" | "unanswered" | "unconnected" = log.status
      ? log.status
      : log.answered
        ? "answered"
        : "unanswered";
    items.push({
      kind: "call_log",
      key: `call-${log.id}`,
      sortMs: Number.isFinite(parsed) ? parsed : 0,
      orderIndex: seq++,
      callStatus: resolvedStatus,
      durationSeconds: log.durationSeconds,
    });
  }

  if (params.liveCall && !renderedIds.has(params.liveCall.id)) {
    const parsed = Date.parse(params.liveCall.startedAt);
    items.push({
      kind: "call_log",
      key: `call-${params.liveCall.id}`,
      sortMs: Number.isFinite(parsed) ? parsed : Date.now(),
      orderIndex: seq++,
      callStatus: "ongoing",
      durationSeconds: 0,
    });
  }

  return items.sort((a, b) => {
    if (a.sortMs !== b.sortMs) {
      return a.sortMs - b.sortMs;
    }
    return a.orderIndex - b.orderIndex;
  });
}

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

function SingleCheckIcon() {
  return (
    <svg
      viewBox="0 0 14 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-label="Mengirim"
      className="inline-block h-3 w-3 shrink-0"
    >
      <path d="M1.5 6.5l3.2 3.2L12.5 2.5" />
    </svg>
  );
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
      aria-label="Terkirim"
      className="inline-block h-3 w-3.5 shrink-0"
    >
      <path d="M1.5 6.5l3.2 3.2L11.5 3" />
      <path d="M6.5 6.5l3.2 3.2L16.5 3" />
    </svg>
  );
}

const NEAR_BOTTOM_THRESHOLD_PX = 76;

export function SimulatorMessageFeed({
  scenarioId: _scenarioId = "SC-01",
  mode = "edu",
  persona,
  messages,
  isTyping,
  voiceCallEscalationRequested,
  lastCallAction = "NONE",
  callSequence = 0,
  canStartCall = true,
  voiceTimeoutMs,
  pendingCallOffer = false,
  voiceCallStarted = false,
  isSessionActive = true,
  sessionId = "default-call-session",
  voiceConfigured = true,
  lastVoicePacket = null,
  serverCallOpeningText,
  callLogSummaries = [],
  coachNotes = [],
  seenCoachNoteIds,
  onMarkCoachNotesViewed,
  onRequestCallOpening,
  onRecordVoiceTurn,
  onCommitCallSession,
  lastDetectedIntent,
  apkCancelledCount = 0,
  studentSendScrollTrigger = 0,
  hudSlot,
  mobileOptionsSlot,
  onInspectSenderProfile,
  onOpenAttachmentFile,
  onOpenSimForm,
  onInspectAttachmentFile,
  onInspectLink,
  onRejectCall,
  onUnansweredCallTimeout,
  onClearCallAction,
  onCallActiveChange,
  onCallClosedFocusComposer,
  onSubmitCallReply,
  onCallTimeout,
  onRetryFailedMessage,
  isVoiceCallResponding = false,
  isChatContentHidden = false,
  scammerNudgeSeq = 0,
  onRequestProactiveNudge,
}: {
  scenarioId?: ScenarioId;
  mode?: SimMode;
  persona: ScammerPersonaConfig;
  messages: readonly FeedMessageItem[];
  isTyping: boolean;
  voiceCallEscalationRequested: boolean;
  lastCallAction?: AICallAction;
  callSequence?: number;
  canStartCall?: boolean;
  voiceTimeoutMs?: number;
  pendingCallOffer?: boolean;
  voiceCallStarted?: boolean;
  isSessionActive?: boolean;
  sessionId?: string;
  voiceConfigured?: boolean;
  lastVoicePacket?: PreSynthesizedVoicePacket | null;
  serverCallOpeningText?: string;
  callLogSummaries?: readonly SanitizedCallLogSummary[];
  coachNotes?: readonly StudentCoachNoteItem[];
  seenCoachNoteIds?: ReadonlySet<string>;
  onMarkCoachNotesViewed?: () => void;
  onRequestCallOpening?: (
    initiator: "student" | "scammer",
    callSessionId: string,
  ) => Promise<string | null>;
  onRecordVoiceTurn?: (info: ResolvedVoiceTurnTelemetry) => void;
  onCommitCallSession?: (payload: CommittedCallSessionPayload) => void;
  lastDetectedIntent?: IntentCategory;
  apkCancelledCount?: number;
  studentSendScrollTrigger?: number;
  isVoiceCallResponding?: boolean;
  hudSlot?: ReactNode;
  mobileOptionsSlot?: ReactNode;
  onInspectSenderProfile?: () => void;
  onOpenAttachmentFile?: (filename: string) => void;
  onOpenSimForm?: () => void;
  onInspectAttachmentFile?: (filename: string) => void;
  onInspectLink?: () => void;
  onRejectCall?: () => void;
  onUnansweredCallTimeout?: () => void;
  onClearCallAction?: () => void;
  onCallActiveChange?: (active: boolean) => void;
  onCallClosedFocusComposer?: () => void;
  onSubmitCallReply?: (text: string) => void;
  onCallTimeout?: () => void;
  onRetryFailedMessage?: (messageId: string, text: string) => void;
  isChatContentHidden?: boolean;
  scammerNudgeSeq?: number;
  onRequestProactiveNudge?: () => void;
}) {
  const {
    callStatus,
    setCallStatus,
    setMiniSnapshot,
    isUserRecentlyActive,
    minimizeCall,
    expandCall,
  } = useSimulationCallContext();
  const feedRef = useRef<HTMLDivElement | null>(null);
  const prevSessionIdRef = useRef(sessionId);
  const lastHandledCallSeqRef = useRef<number>(
    lastCallAction === "START_CALL" ? 0 : callSequence,
  );
  const legacyAutoStartedSessionRef = useRef<string | null>(null);
  const isNearBottomRef = useRef(true);
  const prevRenderedCountRef = useRef(0);

  const [inspectedAttachmentMsgIds, setInspectedAttachmentMsgIds] = useState<
    string[]
  >([]);
  const [inspectedLinkMsgIds, setInspectedLinkMsgIds] = useState<string[]>([]);
  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const [activeCallStartedAt, setActiveCallStartedAt] = useState<string | null>(
    null,
  );
  const [isCallOfferDismissed, setIsCallOfferDismissed] = useState(false);
  const [autoAnswerOutgoing, setAutoAnswerOutgoing] = useState(false);
  const [activeCallDirection, setActiveCallDirection] = useState<
    "student_initiated" | "scammer_initiated"
  >("scammer_initiated");
  const [resolvedOpeningText, setResolvedOpeningText] = useState<
    string | undefined
  >(serverCallOpeningText);
  const [isOpeningTextLoading, setIsOpeningTextLoading] = useState(false);
  const [callBaselineStudentCount, setCallBaselineStudentCount] = useState(0);
  const [callInstanceId, setCallInstanceId] = useState(1);
  const [localCallLogs, setLocalCallLogs] = useState<SanitizedCallLogSummary[]>(
    [],
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileCoachOpen, setMobileCoachOpen] = useState(false);
  const [hasUnreadBelow, setHasUnreadBelow] = useState(false);

  const shortPersonaName =
    persona.displayName.split("—")[0]?.trim() || persona.displayName;
  const eduInitials =
    shortPersonaName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] ?? "")
      .join("")
      .toUpperCase() || "KK";
  const actorShortName = getScenarioActorShortName(_scenarioId);
  const bioLinkMeta = getScenarioBioLinkMeta(_scenarioId);
  const resolvedSeenNotes = seenCoachNoteIds ?? new Set<string>();
  const hasUnreadCoachNotes =
    mode === "edu" && coachNotes.some((n) => !resolvedSeenNotes.has(n.id));

  const chatOnlyMessages = messages.filter(
    (m) => m.channel !== "voice_call" || Boolean(m.attachmentLabel),
  );
  const voiceCallMessages = messages.filter((m) => m.channel === "voice_call");
  const voiceStudentMessageCount = voiceCallMessages.filter(
    (m) => m.sender === "student",
  ).length;

  function scrollFeedToBottom(behavior: ScrollBehavior = "auto") {
    const el = feedRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    isNearBottomRef.current = true;
    setHasUnreadBelow(false);
  }

  function handleFeedScroll() {
    const el = feedRef.current;
    if (!el) return;
    const distanceFromBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom <= NEAR_BOTTOM_THRESHOLD_PX;
    isNearBottomRef.current = nearBottom;
    if (nearBottom) {
      setHasUnreadBelow(false);
    }
  }

  useEffect(() => {
    if (prevSessionIdRef.current !== sessionId) {
      prevSessionIdRef.current = sessionId;
      lastHandledCallSeqRef.current =
        lastCallAction === "START_CALL" ? 0 : callSequence;
      legacyAutoStartedSessionRef.current = null;
      isNearBottomRef.current = true;
      prevRenderedCountRef.current = 0;
      const t = setTimeout(() => {
        setInspectedAttachmentMsgIds([]);
        setIsCallModalOpen(false);
        setActiveCallStartedAt(null);
        setIsCallOfferDismissed(false);
        setLocalCallLogs([]);
        setAutoAnswerOutgoing(false);
        setActiveCallDirection("scammer_initiated");
        setResolvedOpeningText(undefined);
        setIsOpeningTextLoading(false);
        setCallBaselineStudentCount(0);
        setCallInstanceId((prev) => prev + 1);
        setMobileMenuOpen(false);
        setMobileCoachOpen(false);
        setHasUnreadBelow(false);
      }, 0);
      onCallActiveChange?.(false);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [sessionId, callSequence, lastCallAction, onCallActiveChange]);

  useEffect(() => {
    const isFullBlockingCall = Boolean(
      isCallModalOpen && isSessionActive && callStatus !== "ACTIVE_MINI",
    );
    onCallActiveChange?.(isFullBlockingCall);
  }, [isCallModalOpen, isSessionActive, callStatus, onCallActiveChange]);

  useEffect(() => {
    if (!isCallModalOpen || !isSessionActive) {
      setMiniSnapshot(null);
      if (
        callStatus === "RINGING" ||
        callStatus === "ACTIVE_FULL" ||
        callStatus === "ACTIVE_MINI"
      ) {
        setCallStatus("ENDED");
      }
    }
  }, [isCallModalOpen, isSessionActive, callStatus, setCallStatus, setMiniSnapshot]);

  useEffect(() => {
    if (studentSendScrollTrigger > 0) {
      scrollFeedToBottom("auto");
    }
  }, [studentSendScrollTrigger]);

  // Gabungkan ringkasan log panggilan lokal dan server tanpa duplikasi (server otoritatif)
  const mergedCallLogs: SanitizedCallLogSummary[] = (() => {
    const map = new Map<string, SanitizedCallLogSummary>();
    for (const item of localCallLogs) {
      map.set(item.id, item);
    }
    for (const item of callLogSummaries) {
      map.set(item.id, item);
    }
    return Array.from(map.values());
  })();

  useEffect(() => {
    const el = feedRef.current;
    if (!el) return undefined;
    const prevCount = prevRenderedCountRef.current;
    const currentCount = chatOnlyMessages.length;
    const lastMsg = chatOnlyMessages[currentCount - 1];
    prevRenderedCountRef.current = currentCount;

    if (isNearBottomRef.current) {
      el.scrollTo({ top: el.scrollHeight, behavior: "auto" });
      return undefined;
    }

    if (
      currentCount > prevCount &&
      lastMsg &&
      lastMsg.sender !== "student"
    ) {
      const t = setTimeout(() => setHasUnreadBelow(true), 0);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [chatOnlyMessages, isTyping, mergedCallLogs.length]);

  const fallbackContextualOpening = (() => {
    const hasApkSent = chatOnlyMessages.some((m) => Boolean(m.attachmentLabel));
    if (_scenarioId === "SC-02") {
      if (activeCallDirection === "student_initiated") {
        if (hasApkSent) {
          return "Halo, ini dari admin piket bagian kesiswaan yang tadi chat soal daftar praktik X BC 1. Kebetulan kamu telepon, coba sambil dicek lembar rincian peserta di ruang chat ya.";
        }
        return "Halo, ini dari admin piket bagian kesiswaan yang tadi chat soal rekap peserta praktik X BC 1. Kebetulan kamu telepon langsung, datanya harus segera masuk sore ini.";
      }
      return "Halo, ini dari bagian kesiswaan yang barusan chat soal praktik X BC 1. Kami telepon sebentar biar cepat jelas, coba dicek dulu lembar rinciannya di chat ya.";
    }
    if (activeCallDirection === "student_initiated") {
      if (hasApkSent) {
        return "Halo Kak, ini Andi yang tadi chat soal paket COD yang kehujanan. Kebetulan Kakak telepon, sambil nyambung coba Kakak cek berkas foto paket yang barusan saya kirim di chat ya.";
      }
      return "Halo Kak, ini Andi yang tadi chat soal paket COD di rumah Kakak. Kebetulan Kakak telepon langsung, label kertasnya luntur kehujanan jadi nanti coba cek foto kondisi paketnya di chat ya.";
    }
    return "Halo Kak, ini Andi dari gudang ekspedisi Semarang yang barusan chat soal paket kehujanan. Saya telepon sebentar biar jelas ya Kak, coba dicek dulu berkas foto buktinya di ruang chat.";
  })();

  const activeCallVoiceSessionId = `${sessionId}-call-${callInstanceId}`;

  function requestUnifiedOpeningForCall(
    initiator: "student" | "scammer",
    targetCallSessionId: string,
    preferExistingServerText: boolean,
  ) {
    if (preferExistingServerText && serverCallOpeningText) {
      setResolvedOpeningText(serverCallOpeningText);
      setIsOpeningTextLoading(false);
      return;
    }
    if (!onRequestCallOpening) {
      setResolvedOpeningText(undefined);
      setIsOpeningTextLoading(false);
      return;
    }
    setIsOpeningTextLoading(true);
    void onRequestCallOpening(initiator, targetCallSessionId)
      .then((text) => {
        if (text) {
          setResolvedOpeningText(text);
        }
      })
      .catch(() => {
        // Jatuh ke kalimat kontekstual lokal jika jaringan gagal
      })
      .finally(() => {
        setIsOpeningTextLoading(false);
      });
  }

  function computeNextCallStartedIso(): string {
    const lastChatTs = chatOnlyMessages[chatOnlyMessages.length - 1]?.timestamp;
    const minStartMs = lastChatTs ? Date.parse(lastChatTs) + 1 : 0;
    const resolvedMs = Math.max(
      Date.now(),
      Number.isFinite(minStartMs) ? minStartMs : 0,
    );
    return new Date(resolvedMs).toISOString();
  }

  useEffect(() => {
    const hasNewServerCallSeq =
      callSequence > 0 && callSequence > lastHandledCallSeqRef.current;
    const hasLegacyUnsequencedStart =
      callSequence === 0 &&
      legacyAutoStartedSessionRef.current !== sessionId;
    // HANYA mulai panggilan otomatis bila respons giliran aktif benar-benar mengirim START_CALL.
    // Dilarang memicu panggilan hanya karena voiceCallStarted===true dari riwayat/refresh sesi lama!
    const shouldAutoStartIncomingCall =
      isSessionActive &&
      !isTyping &&
      !isCallModalOpen &&
      lastCallAction === "START_CALL" &&
      (hasNewServerCallSeq || hasLegacyUnsequencedStart);

    if (shouldAutoStartIncomingCall) {
      if (callSequence > 0) {
        lastHandledCallSeqRef.current = callSequence;
      } else {
        legacyAutoStartedSessionRef.current = sessionId;
      }
      onClearCallAction?.();
      const nextCallIdx = callInstanceId + 1;
      const nextCallSessionId = `${sessionId}-call-${nextCallIdx}`;
      const startedIso = computeNextCallStartedIso();
      const timer = setTimeout(() => {
        setCallBaselineStudentCount(voiceStudentMessageCount);
        setActiveCallDirection("scammer_initiated");
        setAutoAnswerOutgoing(false);
        setIsCallOfferDismissed(false);
        setActiveCallStartedAt(startedIso);
        setCallInstanceId(nextCallIdx);
        requestUnifiedOpeningForCall("scammer", nextCallSessionId, true);
        setIsCallModalOpen(true);
      }, 0);
      return () => clearTimeout(timer);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isSessionActive,
    isTyping,
    isCallModalOpen,
    callSequence,
    lastCallAction,
    sessionId,
    voiceStudentMessageCount,
    callInstanceId,
    serverCallOpeningText,
  ]);

  const canShowIncomingCallOffer = Boolean(
    (pendingCallOffer ||
      (voiceCallEscalationRequested &&
        lastCallAction !== "START_CALL" &&
        !voiceCallStarted)) &&
      lastCallAction !== "START_CALL" &&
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
    callTurnIndex === 0
      ? "ENTRY"
      : mapIntentToCallClipIntent(lastDetectedIntent);

  const liveScammerCallText = (() => {
    const voiceScammerMsgs = voiceCallMessages.filter(
      (m) => m.sender === "scammer",
    );
    if (voiceScammerMsgs.length > 0) {
      return voiceScammerMsgs[voiceScammerMsgs.length - 1]?.text;
    }
    return undefined;
  })();

  function handleOpenIncomingCallModal() {
    if (!isCallModalOpen) {
      const nextIdx = callInstanceId + 1;
      const nextCallSessionId = `${sessionId}-call-${nextIdx}`;
      const startedIso = computeNextCallStartedIso();
      setCallBaselineStudentCount(voiceStudentMessageCount);
      setActiveCallDirection("scammer_initiated");
      setAutoAnswerOutgoing(false);
      setActiveCallStartedAt(startedIso);
      setCallInstanceId(nextIdx);
      requestUnifiedOpeningForCall("scammer", nextCallSessionId, true);
      setIsCallModalOpen(true);
    }
  }

  function handleAnswerIncomingCallFromBanner() {
    const player = getCallAudioSingleton();
    player.unlockOnUserGesture();
    if (callSequence > lastHandledCallSeqRef.current) {
      lastHandledCallSeqRef.current = callSequence;
    }
    legacyAutoStartedSessionRef.current = sessionId;
    const nextIdx = isCallModalOpen ? callInstanceId : callInstanceId + 1;
    const nextCallSessionId = `${sessionId}-call-${nextIdx}`;
    if (!isCallModalOpen) {
      setCallBaselineStudentCount(voiceStudentMessageCount);
      setActiveCallStartedAt(computeNextCallStartedIso());
      setCallInstanceId(nextIdx);
    }
    setActiveCallDirection("scammer_initiated");
    setAutoAnswerOutgoing(true);
    requestUnifiedOpeningForCall("scammer", nextCallSessionId, true);
    setIsCallModalOpen(true);
  }

  function handleStartOutgoingCallToCourier() {
    if (!isSessionActive || !canStartCall) return;
    const player = getCallAudioSingleton();
    player.unlockOnUserGesture();
    legacyAutoStartedSessionRef.current = sessionId;
    const nextIdx = isCallModalOpen ? callInstanceId : callInstanceId + 1;
    const nextCallSessionId = `${sessionId}-call-${nextIdx}`;
    if (!isCallModalOpen) {
      setCallBaselineStudentCount(voiceStudentMessageCount);
      setActiveCallStartedAt(computeNextCallStartedIso());
      setCallInstanceId(nextIdx);
    }
    setActiveCallDirection("student_initiated");
    setResolvedOpeningText(undefined);
    setIsCallOfferDismissed(false);
    setAutoAnswerOutgoing(true);
    requestUnifiedOpeningForCall("student", nextCallSessionId, false);
    setIsCallModalOpen(true);
  }

  function handleRejectIncomingCall() {
    setIsCallModalOpen(false);
    setActiveCallStartedAt(null);
    setIsCallOfferDismissed(true);
    setCallStatus("ENDED");
    setMiniSnapshot(null);
    onClearCallAction?.();
    onRejectCall?.();
    onCallClosedFocusComposer?.();
  }

  function handleRejectIncomingCallFromBanner() {
    const bannerCallId = `${sessionId}-call-banner-${callInstanceId + 1}`;
    const startedAt = computeNextCallStartedIso();
    const endedAt = new Date().toISOString();
    const unansweredPayload: CommittedCallSessionPayload = {
      callId: bannerCallId,
      direction: "scammer_initiated",
      answered: false,
      durationSeconds: 0,
      startedAt,
      endedAt,
      entries: [],
    };
    setLocalCallLogs((prev) =>
      prev.some((c) => c.id === bannerCallId)
        ? prev
        : [
            ...prev,
            {
              id: bannerCallId,
              answered: false,
              status: "unanswered",
              durationSeconds: 0,
              startedAt,
              endedAt,
            },
          ],
    );
    onCommitCallSession?.(unansweredPayload);
    handleRejectIncomingCall();
  }

  function handleHangupCall() {
    setIsCallModalOpen(false);
    setActiveCallStartedAt(null);
    setIsCallOfferDismissed(true);
    setCallStatus("ENDED");
    setMiniSnapshot(null);
    onClearCallAction?.();
    onCallClosedFocusComposer?.();
  }

  function toggleInspectAttachment(msgId: string, filename: string) {
    const willInspect = !inspectedAttachmentMsgIds.includes(msgId);
    setInspectedAttachmentMsgIds((prev) =>
      willInspect ? [...prev, msgId] : prev.filter((id) => id !== msgId),
    );
    if (willInspect) {
      onInspectAttachmentFile?.(filename);
    }
  }

  function handleCloseMobileCoachSheet() {
    setMobileCoachOpen(false);
    onMarkCoachNotesViewed?.();
  }

  const latestScammerMsg = [...chatOnlyMessages]
    .reverse()
    .find((m) => m.sender === "scammer");

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col overflow-hidden",
        isChatContentHidden && "contents",
      )}
    >
      {/* Header Aplikasi Pesan */}
      <div
        className={cn(
          "flex min-h-[60px] shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-2.5 py-2 sm:px-4",
          isChatContentHidden && "hidden",
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href="/student/scenarios"
            aria-label="Kembali ke Simulasi"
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
              {mode === "exam" ? "PK" : eduInitials}
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-[15px] font-bold leading-tight text-fg sm:text-base">
                {mode === "exam" ? "Pengirim Pesan" : shortPersonaName}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-fg-muted">
                <span
                  className="h-2 w-2 rounded-full bg-safe"
                  aria-hidden="true"
                />
                <span>
                  {isTyping
                    ? mode === "exam"
                      ? "Sedang mengetik..."
                      : `${actorShortName} sedang mengetik...`
                    : "online"}
                </span>
              </p>
            </div>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Tombol Ikon Lampu Catatan Pelatih di HP (< lg), hanya di Mode Edukasi */}
          {mode === "edu" && (
            <button
              type="button"
              data-mobile-coach-btn="true"
              onClick={() => setMobileCoachOpen(true)}
              aria-expanded={mobileCoachOpen}
              aria-label={
                hasUnreadCoachNotes
                  ? "Catatan pelatih (ada catatan baru)"
                  : "Catatan pelatih"
              }
              title="Catatan pelatih"
              className="relative inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-line bg-canvas text-fg transition-colors hover:bg-surface-2 lg:hidden"
            >
              <Lightbulb className="h-5 w-5 text-warn-fg" aria-hidden="true" />
              {hasUnreadCoachNotes && (
                <span
                  data-coach-unread-dot="true"
                  aria-hidden="true"
                  className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-surface"
                />
              )}
            </button>
          )}

          {isSessionActive &&
            canStartCall &&
            !isCallModalOpen &&
            !canShowIncomingCallOffer && (
              <button
                type="button"
                data-start-call-btn="true"
                onClick={handleStartOutgoingCallToCourier}
                aria-label={
                  _scenarioId === "SC-02" ? "Telepon Pengirim" : "Telepon Kurir"
                }
                title={
                  _scenarioId === "SC-02" ? "Telepon Pengirim" : "Telepon Kurir"
                }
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
              <PhoneIncoming className="h-4 w-4 animate-pulse motion-reduce:animate-none" />
              <span>Angkat</span>
            </button>
          )}

          {mobileOptionsSlot && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-label="Menu kontrol simulasi"
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-line bg-canvas text-fg transition-colors hover:bg-surface-2 lg:hidden"
            >
              <MoreVertical className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      {/* Lembar Bawah Catatan Pelatih di HP (< lg) — Khusus Mode Edukasi */}
      {mode === "edu" && mobileCoachOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Daftar catatan pelatih"
          data-mobile-coach-sheet="true"
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 lg:hidden"
          onClick={handleCloseMobileCoachSheet}
        >
          <div
            className="max-h-[78dvh] w-full overflow-y-auto rounded-t-[26px] border-t border-line bg-surface pb-[max(1rem,env(safe-area-inset-bottom,0px))] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-4 py-3">
              <p className="font-display text-sm font-bold text-fg">
                Catatan pelatih
              </p>
              <button
                type="button"
                onClick={handleCloseMobileCoachSheet}
                aria-label="Tutup catatan pelatih"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-fg-muted hover:bg-surface-2 hover:text-fg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4">
              <CoachNotesList
                notes={coachNotes}
                seenNoteIds={resolvedSeenNotes}
                onMarkAllViewed={onMarkCoachNotesViewed}
              />
            </div>
          </div>
        </div>
      )}

      {/* Lembar Bawah Opsi di HP (< lg) supaya Layar Chat Tetap Penuh */}
      {mobileMenuOpen && mobileOptionsSlot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu kontrol simulasi"
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="max-h-[82dvh] w-full overflow-y-auto rounded-t-[26px] border-t border-line bg-canvas pb-[max(1rem,env(safe-area-inset-bottom,0px))] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-4 py-3">
              <p className="font-display text-sm font-bold text-fg">
                Opsi & Pemeriksaan Bukti
              </p>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu opsi"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-fg-muted hover:bg-surface-2 hover:text-fg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {mobileOptionsSlot}
          </div>
        </div>
      )}

      {/* Bilah HUD Satu Baris */}
      {hudSlot && (
        <div className={cn("shrink-0", isChatContentHidden && "hidden")}>
          {hudSlot}
        </div>
      )}

      {/* Banner Panggilan Suara Masuk */}
      {canShowIncomingCallOffer && (
        <div className={cn("shrink-0", isChatContentHidden && "hidden")}>
          <IncomingCallBanner
            mode={mode}
            callerName={shortPersonaName}
            isCallModalOpen={isCallModalOpen}
            onAnswerCall={handleAnswerIncomingCallFromBanner}
            onRejectCall={handleRejectIncomingCallFromBanner}
          />
        </div>
      )}

      {/* Overlay Panggilan Telepon Layar Penuh (tetap terpasang saat mode mini / pindah layar) */}
      {isCallModalOpen && isSessionActive && (
        <IncomingCallPlayer
          key={`call-modal-${sessionId}-${callInstanceId}`}
          node="N2B"
          intent={callTurnIntent}
          sessionId={activeCallVoiceSessionId}
          attemptId={sessionId}
          callDirection={activeCallDirection}
          isOpeningTextLoading={isOpeningTextLoading}
          voiceConfigured={voiceConfigured}
          voiceTimeoutMs={voiceTimeoutMs}
          callStartedAtIso={activeCallStartedAt ?? undefined}
          callerName={mode === "exam" ? "Pengirim Pesan" : shortPersonaName}
          callerNumber={persona.contactLabel}
          autoAnswer={autoAnswerOutgoing}
          viewMode={callStatus === "ACTIVE_MINI" ? "mini" : "full"}
          isScreenInteractingRecently={isUserRecentlyActive}
          scammerNudgeSeq={scammerNudgeSeq}
          onMinimize={minimizeCall}
          onExpand={expandCall}
          onAnsweredChange={(isAns) => {
            if (!isAns) {
              setCallStatus("RINGING");
            } else if (callStatus !== "ACTIVE_MINI") {
              setCallStatus("ACTIVE_FULL");
            }
          }}
          onRequestProactiveNudge={onRequestProactiveNudge}
          onMiniSnapshotChange={setMiniSnapshot}
          initialGreetingText={
            resolvedOpeningText ??
            (activeCallDirection === "scammer_initiated"
              ? serverCallOpeningText
              : undefined) ??
            fallbackContextualOpening
          }
          liveScammerReplyText={liveScammerCallText}
          voicePacket={lastVoicePacket}
          callTurnIndex={callTurnIndex}
          isScammerResponding={isVoiceCallResponding}
          onReject={handleRejectIncomingCall}
          onRingTimeout={() => {
            setIsCallModalOpen(false);
            setIsCallOfferDismissed(true);
            setCallStatus("ENDED");
            setMiniSnapshot(null);
            onClearCallAction?.();
            onUnansweredCallTimeout?.();
            onCallClosedFocusComposer?.();
          }}
          onHangup={handleHangupCall}
          onVoiceTurnResolved={(info) => {
            onRecordVoiceTurn?.(info);
          }}
          onCallTranscriptCommit={(payload) => {
            const resolvedStatus: "answered" | "unanswered" | "unconnected" =
              !payload.answered
                ? "unanswered"
                : payload.allAudioFailed
                  ? "unconnected"
                  : "answered";
            setLocalCallLogs((prev) =>
              prev.some((c) => c.id === payload.callId)
                ? prev
                : [
                    ...prev,
                    {
                      id: payload.callId,
                      answered: payload.answered,
                      status: resolvedStatus,
                      durationSeconds: payload.durationSeconds,
                      startedAt: payload.startedAt,
                      endedAt: payload.endedAt,
                    },
                  ],
            );
            onCommitCallSession?.(payload);
          }}
          onSubmitReply={(text) => {
            onSubmitCallReply?.(text);
          }}
          onTimeout={() => {
            onCallTimeout?.();
          }}
        />
      )}

      {/* Pembungkus Daftar Pesan (Satu-Satunya Area yang Menggulir di Kolom Chat) */}
      <div
        className={cn(
          "relative flex min-h-0 flex-1 flex-col overflow-hidden",
          isChatContentHidden && "hidden",
        )}
      >
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {latestScammerMsg ? `${shortPersonaName}: ${latestScammerMsg.text}` : ""}
        </div>

        <div
          ref={feedRef}
          onScroll={handleFeedScroll}
          aria-label="Riwayat percakapan simulasi"
          className="chat-dot-wallpaper chat-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 py-4 sm:px-5"
        >
          <div className="mb-3.5 flex flex-col items-center gap-2">
            <span className="rounded-full border border-line/70 bg-bubble-in px-3.5 py-1 text-xs font-semibold text-fg-muted shadow-2xs">
              Hari ini
            </span>
            <p className="max-w-md rounded-2xl border border-line/60 bg-bubble-in/85 px-3.5 py-1.5 text-center text-[11px] leading-snug text-fg-muted lg:hidden">
              Pesan dikirim ke AI dan suara dihasilkan komputer. Jangan ketik data
              pribadi asli.
            </p>
          </div>

          <div className="flex flex-col">
            {(() => {
              const latestAttachmentMsgId = [...chatOnlyMessages]
                .reverse()
                .find((m) => Boolean(m.attachmentLabel))?.id;

              const isCallCurrentlyLive = Boolean(
                isCallModalOpen && isSessionActive,
              );
              const fallbackSummary: SanitizedCallLogSummary[] =
                !isCallCurrentlyLive &&
                mergedCallLogs.length === 0 &&
                voiceCallMessages.length > 0
                  ? [
                      {
                        id: `${sessionId}-persisted-voice-log`,
                        answered: true,
                        status: "answered",
                        durationSeconds: Math.max(
                          8,
                          voiceCallMessages.length * 10,
                        ),
                        startedAt:
                          voiceCallMessages[0]?.timestamp ??
                          new Date().toISOString(),
                        endedAt:
                          voiceCallMessages[voiceCallMessages.length - 1]
                            ?.timestamp ?? new Date().toISOString(),
                      },
                    ]
                  : [];

              const logsForTimeline = isCallCurrentlyLive
                ? mergedCallLogs
                : [...mergedCallLogs, ...fallbackSummary];

              const timelineItems = buildChronologicalChatTimeline({
                messages: chatOnlyMessages,
                callLogs: logsForTimeline,
                liveCall: isCallCurrentlyLive
                  ? {
                      id: activeCallVoiceSessionId,
                      startedAt:
                        activeCallStartedAt ?? new Date().toISOString(),
                    }
                  : null,
              });

              return timelineItems.map((item, idx) => {
                if (item.kind === "call_log") {
                  return (
                    <div
                      key={item.key}
                      data-timeline-kind="call_log"
                      data-call-log-pill={
                        item.callStatus === "answered"
                          ? "answered"
                          : item.callStatus === "ongoing"
                            ? "ongoing"
                            : item.callStatus === "unconnected"
                              ? "unconnected"
                              : "missed"
                      }
                      className={cn(
                        "flex justify-center",
                        idx === 0 ? "mt-0" : "mt-3",
                      )}
                    >
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-line/70 bg-bubble-in px-3.5 py-1 text-xs font-semibold text-fg-muted shadow-2xs">
                        {item.callStatus === "ongoing" ? (
                          <>
                            <PhoneIncoming
                              className="h-3.5 w-3.5 shrink-0 text-brand"
                              aria-hidden="true"
                            />
                            <span>Panggilan suara sedang berlangsung</span>
                          </>
                        ) : item.callStatus === "answered" ? (
                          <>
                            <Phone
                              className="h-3.5 w-3.5 shrink-0 text-brand"
                              aria-hidden="true"
                            />
                            <span className="num-tabular">
                              Panggilan suara,{" "}
                              {formatCallDuration(item.durationSeconds)}
                            </span>
                          </>
                        ) : item.callStatus === "unconnected" ? (
                          <>
                            <PhoneMissed
                              className="h-3.5 w-3.5 shrink-0 text-danger-fg"
                              aria-hidden="true"
                            />
                            <span>Panggilan tidak tersambung</span>
                          </>
                        ) : (
                          <>
                            <PhoneMissed
                              className="h-3.5 w-3.5 shrink-0 text-danger-fg"
                              aria-hidden="true"
                            />
                            <span>Panggilan tidak dijawab</span>
                          </>
                        )}
                      </span>
                    </div>
                  );
                }

                const msg = item.message;
                const isStudent = msg.sender === "student";
                const prevItem = idx > 0 ? timelineItems[idx - 1] : undefined;
                const isFirstInGroup =
                  !prevItem ||
                  prevItem.kind !== "message" ||
                  prevItem.message.sender !== msg.sender;
                const isAttachmentInspected =
                  inspectedAttachmentMsgIds.includes(msg.id);
                const showApkCard = Boolean(msg.attachmentLabel);
                const isLatestApkCard =
                  showApkCard && msg.id === latestAttachmentMsgId;
                const delivery = msg.deliveryStatus ?? "delivered";

                return (
                  <div
                    key={item.key}
                    data-timeline-kind="message"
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
                        data-delivery-status={isStudent ? delivery : undefined}
                        className={cn(
                          "max-w-[85%] px-4 py-2.5 text-[14.5px] leading-[1.48] shadow-2xs sm:max-w-[76%]",
                          isStudent
                            ? cn(
                                delivery === "failed"
                                  ? "border border-danger-fg/50 bg-danger-soft text-fg"
                                  : "bg-bubble-out text-white",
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
                            Lampiran dikirim ke ruang chat saat panggilan
                            berlangsung.
                          </p>
                        ) : (
                          <p className="whitespace-pre-wrap break-words">
                            {msg.text}
                          </p>
                        )}

                        <div
                          className={cn(
                            "mt-1 flex items-center justify-end gap-1.5 text-[11px] leading-none",
                            isStudent
                              ? delivery === "failed"
                                ? "text-danger-fg"
                                : "text-white/85"
                              : "text-fg-subtle",
                          )}
                        >
                          <span className="num-tabular">
                            {formatShortBubbleTime(msg.timestamp)}
                          </span>
                          {isStudent && delivery === "sending" && (
                            <span data-check-count="1" className="inline-flex">
                              <SingleCheckIcon />
                            </span>
                          )}
                          {isStudent && delivery === "delivered" && (
                            <span data-check-count="2" className="inline-flex">
                              <DeliveredDoubleCheckIcon />
                            </span>
                          )}
                        </div>

                        {isStudent && delivery === "failed" && (
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-danger-fg/25 pt-1.5 text-xs">
                            <span className="font-semibold text-danger-fg">
                              Gagal terkirim.
                            </span>
                            {onRetryFailedMessage && (
                              <button
                                type="button"
                                data-retry-message-btn="true"
                                onPointerDown={(e) => e.preventDefault()}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() =>
                                  onRetryFailedMessage(msg.id, msg.text)
                                }
                                className="inline-flex cursor-pointer items-center gap-1 font-bold text-brand hover:underline"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>Coba lagi</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {showApkCard && (() => {
                        const attMeta = getScenarioAttachmentMeta(
                          _scenarioId,
                          msg.attachmentLabel,
                        );
                        return (
                          <div className="mt-2 w-full max-w-[296px]">
                            <AttachmentTrapCard
                              filename={attMeta.filename}
                              sizeLabel={attMeta.sizeLabel}
                              isInspected={isAttachmentInspected}
                              disabled={!isSessionActive}
                              cancelledCount={
                                isLatestApkCard ? apkCancelledCount : 0
                              }
                              onOpenFile={() =>
                                onOpenAttachmentFile?.(attMeta.filename)
                              }
                              onToggleInspect={() =>
                                toggleInspectAttachment(msg.id, attMeta.filename)
                              }
                            />
                          </div>
                        );
                      })()}

                      {!isStudent && Boolean(msg.linkUrl) && (
                        <div className="mt-2 w-full max-w-[296px] rounded-2xl border border-line bg-surface p-3 shadow-2xs">
                          <div className="flex items-start gap-2.5">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                              <ExternalLink className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-bold text-fg">
                                {bioLinkMeta.linkCardTitle}
                              </p>
                              <p className="num-tabular truncate text-[11px] text-fg-muted">
                                {msg.linkUrl}
                              </p>
                            </div>
                          </div>

                          {onOpenSimForm && (
                            <button
                              type="button"
                              data-open-sim-form-btn="true"
                              disabled={!isSessionActive}
                              onClick={onOpenSimForm}
                              className="mt-2.5 inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-xs font-bold text-brand-ink transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-55"
                            >
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Buka Formulir</span>
                            </button>
                          )}

                          <button
                            type="button"
                            data-inspect-link-btn="true"
                            onClick={() => {
                              setInspectedLinkMsgIds((prev) =>
                                prev.includes(msg.id)
                                  ? prev.filter((id) => id !== msg.id)
                                  : [...prev, msg.id],
                              );
                              onInspectLink?.();
                            }}
                            className={cn(
                              "mt-2.5 inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors",
                              inspectedLinkMsgIds.includes(msg.id)
                                ? "border-safe/40 bg-safe-soft text-safe"
                                : "border-brand bg-brand-soft/60 text-brand hover:bg-brand-soft",
                            )}
                          >
                            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {inspectedLinkMsgIds.includes(msg.id)
                                ? "Tautan Sudah Diperiksa"
                                : "Periksa tautan"}
                            </span>
                          </button>

                          {inspectedLinkMsgIds.includes(msg.id) && (
                            <div className="mt-2 space-y-1 rounded-xl bg-surface-2 p-2.5 text-[11px] leading-relaxed text-fg-muted">
                              {bioLinkMeta.linkRows.map(([label, val]) => (
                                <p key={label}>
                                  <span className="font-semibold text-fg">
                                    {label}:
                                  </span>{" "}
                                  <span className="num-tabular">{val}</span>
                                </p>
                              ))}
                              <p className="pt-1 font-semibold text-danger-fg">
                                {bioLinkMeta.linkVerdict}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              });
            })()}

            {/* Indikator Mengetik di Tempat Pesan Berikutnya */}
            {isTyping && (
              <div
                className="mt-3 flex items-start"
                role="status"
                aria-live="polite"
                data-typing-indicator="true"
              >
                <div
                  aria-label={`${actorShortName} sedang mengetik`}
                  className="inline-flex items-center gap-2 rounded-[20px] rounded-tl-[5px] border border-line/75 bg-bubble-in px-4 py-2.5 text-xs font-medium text-fg-muted shadow-2xs"
                >
                  <span className="inline-flex items-center gap-1" aria-hidden="true">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-fg-subtle motion-reduce:animate-none" />
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-fg-subtle motion-reduce:animate-none" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-fg-subtle motion-reduce:animate-none" />
                  </span>
                  <span>
                    {mode === "exam"
                      ? "Sedang mengetik..."
                      : `${actorShortName} sedang mengetik`}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Tombol Melayang "Pesan baru" saat Siswa Sedang Menggulir ke Atas */}
        {hasUnreadBelow && (
          <div className="pointer-events-none absolute right-0 bottom-3 left-0 z-20 flex justify-center px-4">
            <button
              type="button"
              data-new-message-pill="true"
              onPointerDown={(e) => e.preventDefault()}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => scrollFeedToBottom("smooth")}
              className="pointer-events-auto inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-xs font-bold text-brand-ink shadow-md transition-colors hover:bg-brand-hover"
            >
              <span>Pesan baru</span>
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
