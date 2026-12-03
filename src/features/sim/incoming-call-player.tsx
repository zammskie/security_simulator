"use client";

import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Info,
  Mic,
  Phone,
  PhoneOff,
  Send,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  CALL_ANSWER_TIMEOUT_SECONDS,
  CALL_READY_TIMEOUT_MS,
  type CallAudioClip,
  type CallClipIntentKey,
  type PreSynthesizedVoicePacket,
  type TelephoneCallAudioPlayer,
  getCallAudioSingleton,
} from "./call-audio";
import {
  type BrowserSpeechRecognitionInstance,
  formatCallDuration,
  getSpeechRecognitionConstructor,
} from "./call-speech-recognition";
import type { SimNodeCode } from "./nodes";

export const INITIAL_PHONE_PICKUP_GREETING =
  "Halo Kak, ini Andi yang tadi chat soal paket COD yang kehujanan. Tolong dicek dulu berkas foto kondisi paketnya di ruang chat ya Kak.";

const UNANSWERED_RING_TIMEOUT_SECONDS = 20;
const OUTGOING_DIAL_DURATION_MS = 1250;
const DEFAULT_LIVE_VOICE_TIMEOUT_MS = 14000;

type CallTurnUiPhase = "connecting" | "speaking" | "waiting_reply";

export interface CommittedCallTurnItem {
  id: string;
  turnIndex: number;
  speaker: "scammer" | "student";
  text: string;
  timestamp: string;
  voiceSource?: "tts" | "clip" | "none";
  fallbackReason?: string;
}

export interface CommittedCallSessionPayload {
  callId: string;
  direction: "student_initiated" | "scammer_initiated";
  answered: boolean;
  allAudioFailed?: boolean;
  durationSeconds: number;
  startedAt: string;
  endedAt: string;
  entries: CommittedCallTurnItem[];
}

export interface ResolvedVoiceTurnTelemetry {
  callId: string;
  turnIndex: number;
  text: string;
  voiceSource: "tts" | "clip" | "none";
  fallbackReason?: string;
}

export interface CallSyncMeasurementRecord {
  turnKey: string;
  playingPerfMs: number;
  firstWordStatePerfMs: number;
  firstWordDomPerfMs: number;
  deltaPlayingToDomMs: number;
  audioCurrentTimeSec: number;
}

function recordBrowserSyncMetric(
  turnKey: string,
  audioCurrentTimeSec: number,
  playingPerfMs?: number,
): void {
  if (typeof window === "undefined" || playingPerfMs === undefined) return;
  const statePerfMs =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  const commit = (domPerfMs: number) => {
    const win = window as unknown as {
      __callSyncMetrics?: CallSyncMeasurementRecord[];
    };
    if (!Array.isArray(win.__callSyncMetrics)) {
      win.__callSyncMetrics = [];
    }
    win.__callSyncMetrics.push({
      turnKey,
      playingPerfMs,
      firstWordStatePerfMs: statePerfMs,
      firstWordDomPerfMs: domPerfMs,
      deltaPlayingToDomMs: Math.max(0, domPerfMs - playingPerfMs),
      audioCurrentTimeSec,
    });
  };
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame((rafTs) => {
      const nowPerf =
        typeof performance !== "undefined" ? performance.now() : rafTs;
      commit(nowPerf);
    });
  } else {
    commit(statePerfMs);
  }
}

export interface IncomingCallPlayerProps {
  node: SimNodeCode;
  intent?: CallClipIntentKey;
  sessionId?: string;
  attemptId?: string;
  callDirection?: "student_initiated" | "scammer_initiated";
  isOpeningTextLoading?: boolean;
  callerName?: string;
  callerNumber?: string;
  autoAnswer?: boolean;
  voiceConfigured?: boolean;
  voiceTimeoutMs?: number;
  callStartedAtIso?: string;
  initialGreetingText?: string;
  liveScammerReplyText?: string;
  voicePacket?: PreSynthesizedVoicePacket | null;
  callTurnIndex?: number;
  isScammerResponding?: boolean;
  onReject: () => void;
  onRingTimeout?: () => void;
  onHangup: () => void;
  onSubmitReply: (text: string) => void;
  onTimeout: () => void;
  onSpokenReplyResolved?: (spokenText: string, clipId: string) => void;
  onVoiceTurnResolved?: (info: ResolvedVoiceTurnTelemetry) => void;
  onCallTranscriptCommit?: (payload: CommittedCallSessionPayload) => void;
}

export function IncomingCallPlayer({
  node,
  intent = "ENTRY",
  sessionId = "default-call-session",
  attemptId,
  callDirection = "scammer_initiated",
  isOpeningTextLoading = false,
  callerName = "Kurir Kilat Express",
  callerNumber = "+62 857-2210-6634",
  autoAnswer = false,
  voiceConfigured = true,
  voiceTimeoutMs,
  callStartedAtIso,
  initialGreetingText,
  liveScammerReplyText,
  voicePacket = null,
  callTurnIndex = 0,
  isScammerResponding = false,
  onReject,
  onRingTimeout,
  onHangup,
  onSubmitReply,
  onTimeout,
  onSpokenReplyResolved,
  onVoiceTurnResolved,
  onCallTranscriptCommit,
}: IncomingCallPlayerProps) {
  const isStudentInitiatedAutoDial =
    Boolean(autoAnswer) && callDirection === "student_initiated";
  const initialAnsweredState =
    Boolean(autoAnswer) && !isStudentInitiatedAutoDial;

  const playerRef = useRef<TelephoneCallAudioPlayer | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognitionInstance | null>(null);
  const spokenBufferRef = useRef("");
  const singleLineInputRef = useRef<HTMLInputElement | null>(null);
  const multiLineInputRef = useRef<HTMLTextAreaElement | null>(null);
  const pendingPhoneCursorRef = useRef<number | null>(null);
  const startedAtIsoRef = useRef<string>(
    callStartedAtIso || new Date().toISOString(),
  );

  const answerLockRef = useRef(Boolean(autoAnswer));
  const submitLockRef = useRef(false);
  const closeLockRef = useRef(false);
  const answeredRef = useRef(initialAnsweredState);
  const elapsedCallSecondsRef = useRef(1);
  const callTurnIndexRef = useRef(callTurnIndex);
  const anyAudioPlayedRef = useRef(false);
  const scammerTurnsCountRef = useRef(0);

  const transcriptEntriesRef = useRef<CommittedCallTurnItem[]>([]);
  const recordedTurnIdsRef = useRef<Set<string>>(new Set());
  const turnVoiceMetaRef = useRef<
    Map<number, { voiceSource: "tts" | "clip" | "none"; fallbackReason?: string }>
  >(new Map());
  const currentTurnSpokenRef = useRef("");
  const resolvedTurnFullTextRef = useRef("");
  const transcriptCommittedRef = useRef(false);
  const onCallTranscriptCommitRef = useRef(onCallTranscriptCommit);
  const onVoiceTurnResolvedRef = useRef(onVoiceTurnResolved);

  const latestIntentRef = useRef<CallClipIntentKey>(intent);
  const latestAiReplyRef = useRef<string | undefined>(liveScammerReplyText);
  const latestVoicePacketRef = useRef<PreSynthesizedVoicePacket | null>(voicePacket);
  const latestStudentTextRef = useRef<string | undefined>(undefined);
  const latestVoiceConfiguredRef = useRef<boolean>(voiceConfigured);
  const latestVoiceTimeoutMsRef = useRef<number | undefined>(voiceTimeoutMs);
  const latestInitialGreetingRef = useRef<string | undefined>(initialGreetingText);
  const latestCallDirectionRef = useRef(callDirection);
  const latestAttemptIdRef = useRef(attemptId);

  useEffect(() => {
    latestIntentRef.current = intent;
    latestAiReplyRef.current = liveScammerReplyText;
    latestVoicePacketRef.current = voicePacket;
    latestVoiceConfiguredRef.current = voiceConfigured;
    latestVoiceTimeoutMsRef.current = voiceTimeoutMs;
    latestInitialGreetingRef.current = initialGreetingText;
    latestCallDirectionRef.current = callDirection;
    latestAttemptIdRef.current = attemptId;
    callTurnIndexRef.current = callTurnIndex;
    onCallTranscriptCommitRef.current = onCallTranscriptCommit;
    onVoiceTurnResolvedRef.current = onVoiceTurnResolved;
  }, [
    intent,
    liveScammerReplyText,
    voicePacket,
    voiceConfigured,
    voiceTimeoutMs,
    initialGreetingText,
    callDirection,
    attemptId,
    callTurnIndex,
    onCallTranscriptCommit,
    onVoiceTurnResolved,
  ]);

  const [answered, setAnswered] = useState(initialAnsweredState);
  const [isOutgoingDialing, setIsOutgoingDialing] = useState(
    isStudentInitiatedAutoDial,
  );
  const [isAnswerPending, setIsAnswerPending] = useState(false);
  const [callTurnPhase, setCallTurnPhase] = useState<CallTurnUiPhase>("connecting");
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [elapsedCallSeconds, setElapsedCallSeconds] = useState(1);

  const [isListeningMic, setIsListeningMic] = useState(false);
  const [liveMicTranscript, setLiveMicTranscript] = useState("");
  const [micErrorNote, setMicErrorNote] = useState<string | null>(null);
  const [showVolumePopover, setShowVolumePopover] = useState(false);
  const [showPrivacyInfo, setShowPrivacyInfo] = useState(false);

  const [activeClip, setActiveClip] = useState<CallAudioClip | null>(null);
  const [syncedVisibleText, setSyncedVisibleText] = useState("");
  const [visibleWordCount, setVisibleWordCount] = useState(0);
  const [totalWordCount, setTotalWordCount] = useState(0);
  const [lastStudentSpoken, setLastStudentSpoken] = useState<string | null>(null);
  const [captionOnlyFallback, setCaptionOnlyFallback] = useState(false);
  const [fallbackNote, setFallbackNote] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.9);
  const [secondsLeft, setSecondsLeft] = useState(CALL_ANSWER_TIMEOUT_SECONDS);
  const [timerActive, setTimerActive] = useState(false);
  const [replyText, setReplyText] = useState("");

  useEffect(() => {
    answeredRef.current = answered;
  }, [answered]);

  useEffect(() => {
    elapsedCallSecondsRef.current = elapsedCallSeconds;
  }, [elapsedCallSeconds]);

  function recordTranscriptLineOnce(
    entryId: string,
    turnIdx: number,
    speaker: "scammer" | "student",
    rawText: string,
  ) {
    const cleaned = rawText.trim();
    if (!cleaned || recordedTurnIdsRef.current.has(entryId)) return;
    recordedTurnIdsRef.current.add(entryId);
    const meta = speaker === "scammer" ? turnVoiceMetaRef.current.get(turnIdx) : undefined;
    transcriptEntriesRef.current.push({
      id: entryId,
      turnIndex: turnIdx,
      speaker,
      text: cleaned,
      timestamp: new Date().toISOString(),
      ...(meta ? { voiceSource: meta.voiceSource } : {}),
      ...(meta?.fallbackReason ? { fallbackReason: meta.fallbackReason } : {}),
    });
  }

  function commitCallSessionOnce(wasAnsweredOverride?: boolean) {
    if (transcriptCommittedRef.current) return;
    const finalAnswered =
      wasAnsweredOverride !== undefined ? wasAnsweredOverride : answeredRef.current;
    transcriptCommittedRef.current = true;

    if (finalAnswered) {
      const partialSpoken = currentTurnSpokenRef.current.trim();
      if (partialSpoken) {
        recordTranscriptLineOnce(
          `${sessionId}-turn-${callTurnIndexRef.current}-scammer`,
          callTurnIndexRef.current,
          "scammer",
          partialSpoken,
        );
      }
    }

    const enrichedEntries = transcriptEntriesRef.current.map((entry) => {
      if (entry.speaker !== "scammer" || entry.voiceSource) return entry;
      const meta = turnVoiceMetaRef.current.get(entry.turnIndex);
      if (!meta) return entry;
      return {
        ...entry,
        voiceSource: meta.voiceSource,
        ...(meta.fallbackReason ? { fallbackReason: meta.fallbackReason } : {}),
      };
    });

    const scammerEntriesCount = enrichedEntries.filter(
      (entry) => entry.speaker === "scammer",
    ).length;
    const allAudioFailed =
      finalAnswered && scammerEntriesCount > 0 && !anyAudioPlayedRef.current;

    onCallTranscriptCommitRef.current?.({
      callId: sessionId,
      direction: latestCallDirectionRef.current,
      answered: finalAnswered,
      allAudioFailed,
      durationSeconds: finalAnswered ? elapsedCallSecondsRef.current : 0,
      startedAt: startedAtIsoRef.current,
      endedAt: new Date().toISOString(),
      entries: finalAnswered ? enrichedEntries : [],
    });
  }

  function stopMicRecognition() {
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        // Abaikan
      }
    }
    setIsListeningMic(false);
  }

  const isPhoneMultiline = replyText.includes("\n");

  const bindSingleLinePhoneRef = useCallback((el: HTMLInputElement | null) => {
    singleLineInputRef.current = el;
    if (el) el.setAttribute("writingsuggestions", "false");
  }, []);

  const bindMultiLinePhoneRef = useCallback(
    (el: HTMLTextAreaElement | null) => {
      multiLineInputRef.current = el;
      if (el) el.setAttribute("writingsuggestions", "false");
    },
    [],
  );

  function focusPhoneInputWithoutScroll() {
    const el = isPhoneMultiline
      ? multiLineInputRef.current
      : singleLineInputRef.current;
    if (!el || closeLockRef.current) return;
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
  }

  useEffect(() => {
    if (!isPhoneMultiline) return;
    const el = multiLineInputRef.current;
    if (!el) return;
    el.style.height = "auto";
    const nextH = Math.min(76, Math.max(44, el.scrollHeight));
    el.style.height = `${nextH}px`;
    el.style.overflowY = el.scrollHeight > 76 ? "auto" : "hidden";
  }, [replyText, isPhoneMultiline]);

  useEffect(() => {
    if (isClosing) return;
    const el = isPhoneMultiline
      ? multiLineInputRef.current
      : singleLineInputRef.current;
    if (!el || pendingPhoneCursorRef.current === null) return;
    const pos = pendingPhoneCursorRef.current;
    pendingPhoneCursorRef.current = null;
    try {
      el.focus({ preventScroll: true });
      el.setSelectionRange(pos, pos);
    } catch {
      el.focus();
    }
  }, [isPhoneMultiline, isClosing]);

  useEffect(() => {
    if (answered && !isClosing && !isScammerResponding) {
      focusPhoneInputWithoutScroll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answered, isClosing, isScammerResponding, timerActive]);

  function dispatchSpokenTurn(rawTranscript: string) {
    const trimmed = rawTranscript.trim().slice(0, 200);
    if (
      !trimmed ||
      submitLockRef.current ||
      isSubmittingReply ||
      isScammerResponding ||
      closeLockRef.current ||
      isClosing
    ) {
      focusPhoneInputWithoutScroll();
      return;
    }

    submitLockRef.current = true;
    setIsSubmittingReply(true);
    setTimerActive(false);
    setCallTurnPhase("connecting");
    setSyncedVisibleText("");
    setVisibleWordCount(0);
    setTotalWordCount(0);
    currentTurnSpokenRef.current = "";
    stopMicRecognition();
    playerRef.current?.stopActiveVoice();
    playerRef.current?.startLineNoiseLoop();

    recordTranscriptLineOnce(
      `${sessionId}-turn-${callTurnIndex}-student-${transcriptEntriesRef.current.length}`,
      callTurnIndex,
      "student",
      trimmed,
    );

    latestStudentTextRef.current = trimmed;
    setLastStudentSpoken(trimmed);
    setLiveMicTranscript("");
    spokenBufferRef.current = "";
    setReplyText("");
    focusPhoneInputWithoutScroll();

    onSubmitReply(trimmed);
  }

  useEffect(() => {
    if (autoAnswer && !answered && !closeLockRef.current) {
      answerLockRef.current = true;
      const delayMs = isStudentInitiatedAutoDial
        ? OUTGOING_DIAL_DURATION_MS
        : 0;
      const t = setTimeout(() => {
        if (closeLockRef.current) return;
        answeredRef.current = true;
        setIsOutgoingDialing(false);
        setIsAnswerPending(true);
        playerRef.current?.unlockOnUserGesture();
        setAnswered(true);
      }, delayMs);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [autoAnswer, answered, isStudentInitiatedAutoDial]);

  // Waktu habis jika panggilan masuk berdering terus tanpa diangkat siswa -> catat "Panggilan tidak dijawab"
  useEffect(() => {
    if (answered || autoAnswer || isClosing) return undefined;
    const ringTimeout = setTimeout(() => {
      if (!answeredRef.current && !closeLockRef.current) {
        closeLockRef.current = true;
        setIsClosing(true);
        playerRef.current?.hangup();
        commitCallSessionOnce(false);
        (onRingTimeout ?? onTimeout)();
      }
    }, UNANSWERED_RING_TIMEOUT_SECONDS * 1000);
    return () => clearTimeout(ringTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answered, autoAnswer, isClosing]);

  useEffect(() => {
    if (!answered || isClosing) return undefined;
    const handle = setInterval(() => {
      setElapsedCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(handle);
  }, [answered, isClosing]);

  useEffect(() => {
    if (isScammerResponding || (callTurnIndex === 0 && isOpeningTextLoading)) {
      const resetTimer = setTimeout(() => {
        setCallTurnPhase("connecting");
        setSyncedVisibleText("");
        setVisibleWordCount(0);
        setTotalWordCount(0);
        setTimerActive(false);
        setSecondsLeft(CALL_ANSWER_TIMEOUT_SECONDS);
        setCaptionOnlyFallback(false);
        setFallbackNote(null);
      }, 0);
      playerRef.current?.startLineNoiseLoop();
      return () => clearTimeout(resetTimer);
    }
    submitLockRef.current = false;
    const t = setTimeout(() => {
      setIsSubmittingReply(false);
    }, 0);
    return () => clearTimeout(t);
  }, [isScammerResponding, isOpeningTextLoading, callTurnIndex]);

  useEffect(() => {
    const player = getCallAudioSingleton();
    playerRef.current = player;
    closeLockRef.current = false;
    let mountedAndActive = false;

    const initTimer = setTimeout(() => {
      mountedAndActive = true;
      if (autoAnswer || answerLockRef.current) {
        player.unlockOnUserGesture();
        player.startLineNoiseLoop();
      } else if (!player.isAnswered) {
        player.startRingtone();
      }
    }, 0);

    return () => {
      clearTimeout(initTimer);
      stopMicRecognition();
      if (mountedAndActive) {
        if (answeredRef.current) {
          commitCallSessionOnce(true);
        }
        player.hangup();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (
      !answered ||
      isScammerResponding ||
      (callTurnIndex === 0 && isOpeningTextLoading) ||
      closeLockRef.current
    ) {
      return;
    }
    const player = playerRef.current ?? getCallAudioSingleton();
    playerRef.current = player;

    const abortController = new AbortController();
    let cancelled = false;
    let startedPlayback = false;
    const turnKey = `${sessionId}:node-${node}:turn-${callTurnIndex}`;
    const scammerEntryId = `${sessionId}-turn-${callTurnIndex}-scammer`;

    const playTimer = setTimeout(() => {
      setIsAnswerPending(false);
      setCallTurnPhase("connecting");
      setSyncedVisibleText("");
      setVisibleWordCount(0);
      setTotalWordCount(0);
      setCaptionOnlyFallback(false);
      setFallbackNote(null);
      setTimerActive(false);
      setSecondsLeft(CALL_ANSWER_TIMEOUT_SECONDS);
      currentTurnSpokenRef.current = "";
      resolvedTurnFullTextRef.current = "";

      if (cancelled || abortController.signal.aborted || closeLockRef.current) {
        return;
      }
      startedPlayback = true;
      player.startLineNoiseLoop();

      void (async () => {
        const resolvedGreeting =
          latestInitialGreetingRef.current?.trim() || INITIAL_PHONE_PICKUP_GREETING;
        const outcome = await player.answerAndPlayTurnClip({
          node,
          intent: callTurnIndex === 0 ? "ENTRY" : latestIntentRef.current,
          when: callTurnIndex === 0 ? "open" : undefined,
          studentText: latestStudentTextRef.current,
          aiReplyText:
            callTurnIndex === 0 ? resolvedGreeting : latestAiReplyRef.current,
          preSynthesizedPacket:
            callTurnIndex > 0 ? latestVoicePacketRef.current : null,
          sessionId,
          attemptId: latestAttemptIdRef.current,
          turnIndex: callTurnIndex,
          callDirection: latestCallDirectionRef.current,
          voiceConfigured: latestVoiceConfiguredRef.current,
          timeoutMs:
            latestVoiceTimeoutMsRef.current ??
            Math.max(CALL_READY_TIMEOUT_MS, DEFAULT_LIVE_VOICE_TIMEOUT_MS),
          disableRecordedClipFallback: true,
          turnKey,
          signal: abortController.signal,
          onCaptionSnapshot: (snap) => {
            if (
              cancelled ||
              abortController.signal.aborted ||
              closeLockRef.current
            ) {
              return;
            }
            currentTurnSpokenRef.current = snap.visibleText;
            setSyncedVisibleText(snap.visibleText);
            setVisibleWordCount(snap.visibleWordCount);
            setTotalWordCount(snap.totalWordCount);
            if (snap.phase === "ended") {
              setCallTurnPhase("waiting_reply");
            } else if (snap.visibleWordCount > 0) {
              setCallTurnPhase("speaking");
            }
          },
          onFirstWordShown: (audioCurrentTimeSec, playingPerfMs) => {
            if (
              cancelled ||
              abortController.signal.aborted ||
              closeLockRef.current
            ) {
              return;
            }
            recordBrowserSyncMetric(turnKey, audioCurrentTimeSec, playingPerfMs);
          },
          onClipEnded: () => {
            if (
              !cancelled &&
              !abortController.signal.aborted &&
              !closeLockRef.current
            ) {
              const finalSpoken =
                resolvedTurnFullTextRef.current || currentTurnSpokenRef.current;
              if (finalSpoken) {
                currentTurnSpokenRef.current = finalSpoken;
                setSyncedVisibleText(finalSpoken);
                recordTranscriptLineOnce(
                  scammerEntryId,
                  callTurnIndex,
                  "scammer",
                  finalSpoken,
                );
              }
              setCallTurnPhase("waiting_reply");
              setTimerActive(true);
            }
          },
        });

        if (
          cancelled ||
          abortController.signal.aborted ||
          outcome.superseded ||
          outcome.source === "CANCELLED" ||
          closeLockRef.current
        ) {
          return;
        }

        const mappedVoiceSource: "tts" | "clip" | "none" =
          outcome.source === "CLONED_VOICE_TTS"
            ? "tts"
            : outcome.source === "RECORDED_CLIP_FALLBACK"
              ? "clip"
              : "none";
        scammerTurnsCountRef.current += 1;
        if (outcome.audioPlayed) {
          anyAudioPlayedRef.current = true;
        }
        turnVoiceMetaRef.current.set(callTurnIndex, {
          voiceSource: mappedVoiceSource,
          ...(mappedVoiceSource !== "tts" && outcome.errorReason
            ? { fallbackReason: outcome.errorReason }
            : {}),
        });

        const existingEntry = transcriptEntriesRef.current.find(
          (item) => item.id === scammerEntryId,
        );
        if (existingEntry) {
          existingEntry.voiceSource = mappedVoiceSource;
          if (mappedVoiceSource !== "tts" && outcome.errorReason) {
            existingEntry.fallbackReason = outcome.errorReason;
          }
        }

        const exactSpokenText = outcome.caption || outcome.clip.text;
        resolvedTurnFullTextRef.current = exactSpokenText;
        if (exactSpokenText) {
          onVoiceTurnResolvedRef.current?.({
            callId: sessionId,
            turnIndex: callTurnIndex,
            text: exactSpokenText,
            voiceSource: mappedVoiceSource,
            ...(mappedVoiceSource !== "tts" && outcome.errorReason
              ? { fallbackReason: outcome.errorReason }
              : {}),
          });
        }
        setActiveClip(outcome.clip);
        setCaptionOnlyFallback(outcome.fallbackToCaptionOnly);
        setFallbackNote(
          outcome.fallbackToCaptionOnly ? "Suara tidak tersedia" : null,
        );
        if (callTurnIndex > 0 && exactSpokenText) {
          onSpokenReplyResolved?.(exactSpokenText, outcome.clip.id);
        }
      })();
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(playTimer);
      if (startedPlayback) {
        abortController.abort();
      }
    };
  }, [
    answered,
    isScammerResponding,
    isOpeningTextLoading,
    callTurnIndex,
    node,
    sessionId,
    onSpokenReplyResolved,
  ]);

  useEffect(() => {
    if (
      !answered ||
      !timerActive ||
      isListeningMic ||
      isScammerResponding ||
      isClosing
    ) {
      return;
    }
    const handle = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(handle);
          setTimeout(() => onTimeout(), 0);
          return CALL_ANSWER_TIMEOUT_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(handle);
  }, [answered, timerActive, isListeningMic, isScammerResponding, isClosing, onTimeout]);

  function handleAnswerClick() {
    if (answered || answerLockRef.current || closeLockRef.current) return;
    answerLockRef.current = true;
    answeredRef.current = true;
    setIsAnswerPending(true);
    const player = playerRef.current ?? getCallAudioSingleton();
    playerRef.current = player;
    player.unlockOnUserGesture();
    player.startLineNoiseLoop();
    setAnswered(true);
  }

  function handleRejectClick() {
    if (closeLockRef.current) return;
    closeLockRef.current = true;
    setIsClosing(true);
    setTimerActive(false);
    stopMicRecognition();
    playerRef.current?.hangup();
    commitCallSessionOnce(false);
    onReject();
  }

  function handleHangupClick() {
    if (closeLockRef.current) return;
    closeLockRef.current = true;
    setIsClosing(true);
    setTimerActive(false);
    stopMicRecognition();
    playerRef.current?.hangup();
    commitCallSessionOnce(true);
    onHangup();
  }

  function handleToggleMute() {
    const next = !muted;
    setMuted(next);
    playerRef.current?.setMuted(next);
  }

  function handleVolumeChange(nextVol: number) {
    const clamped = Math.max(0, Math.min(1, nextVol));
    setVolume(clamped);
    playerRef.current?.setVolume(clamped);
  }

  function handleToggleMicSpeak() {
    if (isSubmittingReply || isScammerResponding || isClosing) return;

    if (isListeningMic) {
      const captured = spokenBufferRef.current.trim() || liveMicTranscript.trim();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Abaikan
        }
      }
      setIsListeningMic(false);
      if (captured) {
        dispatchSpokenTurn(captured);
      }
      return;
    }

    const SpeechCtor = getSpeechRecognitionConstructor();
    if (!SpeechCtor) {
      setMicErrorNote(
        "Browser belum mendukung mikrofon langsung. Silakan ketik jawabanmu di kolom telepon di bawah.",
      );
      setTimeout(() => focusPhoneInputWithoutScroll(), 0);
      return;
    }

    setMicErrorNote(null);
    spokenBufferRef.current = "";
    setLiveMicTranscript("");
    playerRef.current?.stopActiveVoice();

    try {
      const rec = new SpeechCtor();
      rec.lang = "id-ID";
      rec.continuous = false;
      rec.interimResults = true;

      rec.onresult = (ev) => {
        let combined = "";
        let hasFinal = false;
        for (let i = 0; i < ev.results.length; i += 1) {
          const res = ev.results[i];
          const piece = res?.[0]?.transcript ?? "";
          combined += piece;
          if (res?.isFinal) {
            hasFinal = true;
          }
        }
        const cleaned = combined.trim();
        spokenBufferRef.current = cleaned;
        setLiveMicTranscript(cleaned);
        if (hasFinal && cleaned) {
          recognitionRef.current = null;
          setIsListeningMic(false);
          dispatchSpokenTurn(cleaned);
        }
      };

      rec.onerror = (ev) => {
        recognitionRef.current = null;
        setIsListeningMic(false);
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          setMicErrorNote(
            "Izin mikrofon belum diberikan. Kamu bisa langsung mengetik jawaban di bawah.",
          );
        } else if (ev.error !== "aborted") {
          setMicErrorNote(
            "Suara belum tertangkap jelas. Coba tekan mikrofon lagi atau ketik di bawah.",
          );
        }
      };

      rec.onend = () => {
        const leftover = spokenBufferRef.current.trim();
        recognitionRef.current = null;
        setIsListeningMic(false);
        if (leftover && !submitLockRef.current) {
          dispatchSpokenTurn(leftover);
        }
      };

      recognitionRef.current = rec;
      setIsListeningMic(true);
      rec.start();
    } catch {
      setIsListeningMic(false);
      setMicErrorNote("Gagal membuka mikrofon. Gunakan kolom ketik di bawah.");
    }
  }

  function handlePhoneSingleLineKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    if (e.shiftKey) {
      const start = e.currentTarget.selectionStart ?? replyText.length;
      const end = e.currentTarget.selectionEnd ?? replyText.length;
      const nextVal = `${replyText.slice(0, start)}\n${replyText.slice(end)}`.slice(
        0,
        500,
      );
      pendingPhoneCursorRef.current = Math.min(start + 1, nextVal.length);
      setReplyText(nextVal);
      return;
    }
    dispatchSpokenTurn(replyText);
  }

  function handlePhoneMultiLineKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey) return;
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    dispatchSpokenTurn(replyText);
  }

  const isWaitingAudioStart =
    isScammerResponding ||
    (callTurnIndex === 0 && isOpeningTextLoading) ||
    (callTurnPhase === "connecting" && syncedVisibleText.length === 0);

  const isSendDisabled =
    isSubmittingReply ||
    isScammerResponding ||
    isClosing ||
    replyText.trim().length === 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panggilan telepon simulasi"
      data-call-phase={
        !answered ? "ringing" : isWaitingAudioStart ? "connecting" : callTurnPhase
      }
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-0 md:p-3"
    >
      <div
        data-call-card="true"
        className="call relative flex h-dvh max-h-dvh w-full flex-col justify-between overflow-hidden bg-[#0E1330] px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom,0px))] text-center text-[#F4F6FB] md:h-auto md:max-h-[calc(100dvh-1.5rem)] md:max-w-[420px] md:rounded-[28px] md:border md:border-white/10 md:px-5 md:py-4 md:shadow-2xl"
      >
        {/* Bagian Atas: Status, Durasi, dan Ikon Info Privasi */}
        <div className="relative flex shrink-0 items-center justify-between gap-2">
          <span className="h-8 w-8 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p
              data-call-top-status="true"
              className="text-xs font-semibold text-[#CBD5F5]"
            >
              {!answered
                ? isOutgoingDialing
                  ? "Memanggil..."
                  : "Panggilan suara masuk..."
                : isWaitingAudioStart
                  ? "Menghubungkan..."
                  : captionOnlyFallback
                    ? "Panggilan terhubung · teks langsung"
                    : "Panggilan terhubung"}
            </p>
            {answered && (
              <p className="num-tabular font-display text-lg font-bold leading-tight text-white">
                {formatCallDuration(elapsedCallSeconds)}
              </p>
            )}
          </div>
          <button
            type="button"
            data-call-privacy-info-btn="true"
            onClick={() => setShowPrivacyInfo((prev) => !prev)}
            aria-expanded={showPrivacyInfo}
            aria-label="Informasi privasi layanan suara"
            title="Informasi privasi layanan suara"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-[#19214A] text-[#CBD5F5] transition-colors hover:bg-[#242E5C] hover:text-white"
          >
            <Info className="h-4 w-4" aria-hidden="true" />
          </button>

          {showPrivacyInfo && (
            <div
              role="note"
              data-call-privacy-popover="true"
              className="absolute top-10 right-0 left-0 z-30 flex items-start justify-between gap-2.5 rounded-2xl border border-white/15 bg-[#19214A] px-3.5 py-2.5 text-left text-xs leading-relaxed text-[#E2E8F0] shadow-xl"
            >
              <p>
                Teks balasan dikirim ke penyedia layanan suara dan suara penipu
                dihasilkan komputer (bukan rekaman manusia). Jangan sebutkan data
                pribadi asli.
              </p>
              <button
                type="button"
                onClick={() => setShowPrivacyInfo(false)}
                aria-label="Tutup informasi privasi"
                className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#CBD5F5] hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Bagian Tengah: Avatar Proporsional + Identitas + Caption Sinkron */}
        <div className="my-1.5 flex min-h-0 flex-1 flex-col items-center justify-center">
          {!answered ? (
            <div className="flex flex-col items-center">
              <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-white/15">
                <div className="flex h-20 w-20 items-center justify-center rounded-full border border-white/20">
                  <div className="flex h-16 w-16 animate-pulse items-center justify-center rounded-full bg-[#F7C02B] font-display text-xl font-bold text-[#141B2D] motion-reduce:animate-none">
                    KK
                  </div>
                </div>
              </div>
              <h2 className="mt-3 font-display text-xl font-bold text-white">
                {callerName}
              </h2>
              <p className="num-tabular mt-0.5 text-sm text-[#CBD5F5]">
                {callerNumber}
              </p>
              <p className="mx-auto mt-4 max-w-[320px] rounded-2xl bg-[#19214A] px-3.5 py-2.5 text-xs leading-relaxed text-[#E2E8F0]">
                Teks balasan dikirim ke penyedia layanan suara dan suara penipu
                dihasilkan komputer (bukan rekaman manusia).
              </p>
            </div>
          ) : (
            <div className="flex w-full flex-col gap-2 text-left">
              {/* Identitas Penelpon Ramping agar Ruang Teks Andi & Kolom Ketik Muat Penuh Tanpa Gulir */}
              <div className="flex items-center justify-center gap-3">
                <div className="relative flex h-13 w-13 shrink-0 items-center justify-center rounded-full border border-white/15">
                  {(isWaitingAudioStart || callTurnPhase === "speaking") && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full border border-[#F7C02B]/45 animate-ping motion-reduce:animate-none"
                    />
                  )}
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F7C02B] font-display text-sm font-bold text-[#141B2D]">
                    KK
                  </div>
                </div>
                <div className="min-w-0 text-left">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate font-display text-base font-bold leading-tight text-white sm:text-lg">
                      {callerName}
                    </h2>
                    {(isWaitingAudioStart || callTurnPhase === "speaking") && (
                      <div
                        aria-hidden="true"
                        data-avatar-wave="true"
                        className="inline-flex h-4.5 shrink-0 items-end gap-0.5 rounded-full bg-[#19214A] px-2 py-0.5"
                      >
                        <span className="h-1.5 w-0.5 rounded-full bg-[#F7C02B] animate-pulse motion-reduce:animate-none" />
                        <span className="h-2.5 w-0.5 rounded-full bg-[#F7C02B] animate-bounce motion-reduce:animate-none" />
                        <span className="h-2 w-0.5 rounded-full bg-[#F7C02B] animate-pulse motion-reduce:animate-none" />
                        <span className="h-1.5 w-0.5 rounded-full bg-[#F7C02B] animate-bounce motion-reduce:animate-none" />
                      </div>
                    )}
                  </div>
                  <p className="num-tabular text-xs text-[#CBD5F5]">
                    {callerNumber}
                  </p>
                </div>
              </div>

              {(isListeningMic || lastStudentSpoken) && (
                <div className="truncate rounded-xl border border-[#4764FF]/50 bg-[#151F47] px-3 py-1.5 text-xs text-white">
                  <span className="font-bold text-[#B8C7FF]">
                    {isListeningMic ? "Suaramu: " : "Jawabanmu: "}
                  </span>
                  <span>
                    &ldquo;
                    {isListeningMic
                      ? liveMicTranscript || "Silakan bicara..."
                      : lastStudentSpoken}
                    &rdquo;
                  </span>
                </div>
              )}

              {/* Live Caption Utuh Tanpa Pemotongan Teks Andi */}
              <div
                id="cap"
                aria-live="polite"
                data-clip-id={activeClip?.id ?? ""}
                data-visible-words={visibleWordCount}
                data-total-words={totalWordCount}
                className="cap min-h-[82px] rounded-2xl bg-[#19214A] px-3.5 py-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#F7C02B]">
                    {isWaitingAudioStart
                      ? "Saluran telepon"
                      : callTurnPhase === "speaking"
                        ? "Andi sedang berbicara"
                        : "Andi berkata"}
                  </span>
                  {fallbackNote && (
                    <span
                      role="status"
                      data-voice-unavailable="true"
                      className="rounded-full border border-[#F7C02B]/45 bg-[#222B59] px-2.5 py-0.5 text-[11px] font-semibold text-[#FDE68A]"
                    >
                      {fallbackNote}
                    </span>
                  )}
                </div>

                <div className="mt-1 text-[14px] leading-[1.45] text-white">
                  {isWaitingAudioStart ? (
                    <p
                      data-caption-status="connecting"
                      className="text-sm text-[#CBD5F5]"
                    >
                      Menghubungkan suara...
                    </p>
                  ) : (
                    <p data-caption-spoken="true" className="break-words">
                      {syncedVisibleText}
                    </p>
                  )}
                </div>
              </div>

              {/* Bar Hitung Mundur 20 Detik */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#CBD5F5]">
                    {isListeningMic
                      ? "Mikrofon aktif"
                      : timerActive
                        ? "Jawab dalam"
                        : "Giliran bicara"}
                  </span>
                  <small
                    id="tsec"
                    data-timer-active={timerActive ? "true" : "false"}
                    className="num-tabular font-bold text-white"
                  >
                    {timerActive
                      ? `${secondsLeft} detik`
                      : isWaitingAudioStart
                        ? "Menunggu suara..."
                        : "Mendengarkan Andi..."}
                  </small>
                </div>
                <div
                  aria-hidden="true"
                  className="tleft h-1.5 w-full overflow-hidden rounded-full bg-[#222B59]"
                >
                  <i
                    id="tbar"
                    style={{
                      width: `${(secondsLeft / CALL_ANSWER_TIMEOUT_SECONDS) * 100}%`,
                    }}
                    className="block h-full rounded-full bg-[#F7C02B] transition-all motion-reduce:transition-none"
                  />
                </div>
              </div>

              {micErrorNote && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#F7C02B]/40 bg-[#19214A] px-3 py-1.5 text-xs text-[#FDE68A]"
                >
                  {micErrorNote}
                </div>
              )}

              {/* Kolom Ketik Jawaban di Telepon */}
              <div
                role="group"
                aria-label="Kolom jawaban di telepon"
                className="composer cform flex items-end gap-2 pt-0.5"
              >
                {isPhoneMultiline ? (
                  <textarea
                    ref={bindMultiLinePhoneRef}
                    rows={2}
                    maxLength={200}
                    enterKeyHint="send"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    data-ms-editor="false"
                    data-gramm="false"
                    data-enable-grammarly="false"
                    data-form-type="other"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={handlePhoneMultiLineKeyDown}
                    disabled={isClosing}
                    placeholder="Ketik jawabanmu di telepon"
                    aria-label="Ketik jawabanmu di telepon"
                    className="chat-scroll min-h-11 min-w-0 flex-1 resize-none rounded-[20px] bg-[#19214A] px-3.5 py-2.5 text-sm leading-snug text-white placeholder:text-[#CBD5F5] focus:outline-2 focus:outline-[#F7C02B]"
                  />
                ) : (
                  <input
                    ref={bindSingleLinePhoneRef}
                    type="text"
                    maxLength={200}
                    enterKeyHint="send"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    data-ms-editor="false"
                    data-gramm="false"
                    data-enable-grammarly="false"
                    data-form-type="other"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={handlePhoneSingleLineKeyDown}
                    disabled={isClosing}
                    placeholder="Ketik jawabanmu di telepon"
                    aria-label="Ketik jawabanmu di telepon"
                    className="min-h-11 min-w-0 flex-1 rounded-[20px] bg-[#19214A] px-3.5 py-2.5 text-sm leading-snug text-white placeholder:text-[#CBD5F5] focus:outline-2 focus:outline-[#F7C02B]"
                  />
                )}
                <button
                  type="button"
                  aria-disabled={isSendDisabled}
                  disabled={isClosing}
                  onClick={() => dispatchSpokenTurn(replyText)}
                  onPointerDown={(e) => e.preventDefault()}
                  onMouseDown={(e) => e.preventDefault()}
                  aria-label="Kirim jawaban telepon"
                  className={
                    !isSendDisabled
                      ? "btn primary inline-flex h-11 min-h-11 w-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#F7C02B] text-[#141B2D] transition-opacity hover:opacity-90"
                      : "btn inline-flex h-11 min-h-11 w-11 min-w-11 shrink-0 cursor-default items-center justify-center rounded-full border border-white/15 bg-[#19214A] text-[#CBD5F5]"
                  }
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bagian Bawah: Tombol Aksi Bundar (Selalu Terlihat, Termasuk Tombol Tutup) */}
        {!answered ? (
          <div className="call-acts flex shrink-0 items-center justify-center gap-10 pt-2">
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                onClick={handleRejectClick}
                disabled={isClosing || (!isOutgoingDialing && isAnswerPending)}
                aria-label={isOutgoingDialing ? "Batalkan panggilan" : "Tolak panggilan"}
                className="cbtn red inline-flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-[#D9383A] text-white shadow-md transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <PhoneOff className="h-6 w-6" />
              </button>
              <span className="text-xs font-semibold text-[#E2E8F0]">
                {isClosing
                  ? "Menutup..."
                  : isOutgoingDialing
                    ? "Batalkan"
                    : "Tolak"}
              </span>
            </div>

            {!isOutgoingDialing && (
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={handleAnswerClick}
                  disabled={answered || isAnswerPending || isClosing}
                  aria-label="Angkat panggilan"
                  className="cbtn green inline-flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-[#16A34A] text-white shadow-md transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <Phone className="h-6 w-6" />
                </button>
                <span className="text-xs font-semibold text-[#E2E8F0]">
                  {isAnswerPending ? "Menyambung..." : "Angkat"}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="relative shrink-0 pt-1">
            {showVolumePopover && (
              <div className="absolute right-2 bottom-17 left-2 z-20 flex items-center gap-3 rounded-2xl border border-white/15 bg-[#19214A] px-3.5 py-2 text-xs text-[#E2E8F0] shadow-xl">
                <span>Volume</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(volume * 100)}
                  onChange={(e) =>
                    handleVolumeChange(Number(e.target.value) / 100)
                  }
                  aria-label="Volume panggilan"
                  className="flex-1 accent-[#F7C02B]"
                />
              </div>
            )}

            <div className="flex items-center justify-center gap-5 sm:gap-6">
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-pressed={muted}
                  aria-label={muted ? "Bunyikan suara" : "Suara"}
                  className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#242E5C] text-white transition-colors hover:bg-[#2F3B73]"
                >
                  {muted ? (
                    <VolumeX className="h-4.5 w-4.5 text-[#F7C02B]" />
                  ) : (
                    <Volume2 className="h-4.5 w-4.5" />
                  )}
                </button>
                <span className="text-[11px] text-[#E2E8F0]">
                  {muted ? "Dibisukan" : "Suara"}
                </span>
              </div>

              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowVolumePopover((prev) => !prev)}
                  aria-pressed={showVolumePopover}
                  aria-label="Atur volume panggilan"
                  className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#242E5C] text-white transition-colors hover:bg-[#2F3B73]"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </button>
                <span className="text-[11px] text-[#E2E8F0]">Volume</span>
              </div>

              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={handleToggleMicSpeak}
                  disabled={
                    isSubmittingReply || isScammerResponding || isClosing
                  }
                  aria-pressed={isListeningMic}
                  aria-label="Tekan untuk Bicara (Mikrofon)"
                  title="Tekan untuk Bicara (Mikrofon)"
                  className={
                    isListeningMic
                      ? "inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#F7C02B] text-[#141B2D] shadow-md"
                      : "inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#242E5C] text-white transition-colors hover:bg-[#2F3B73] disabled:opacity-50"
                  }
                >
                  <Mic className="h-4.5 w-4.5" />
                </button>
                <span className="text-[11px] text-[#E2E8F0]">
                  {isListeningMic ? "Kirim Suara" : "Bicara"}
                </span>
              </div>

              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  data-hangup-call-btn="true"
                  onClick={handleHangupClick}
                  disabled={isClosing}
                  aria-label="Tutup telepon"
                  className="cbtn red wide inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#D9383A] text-white shadow-md transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <PhoneOff className="h-4.5 w-4.5" />
                </button>
                <span className="text-[11px] font-semibold text-[#E2E8F0]">
                  {isClosing ? "Menutup..." : "Tutup"}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
