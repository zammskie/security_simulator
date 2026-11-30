"use client";

import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { Mic, Phone, PhoneOff, Send, SlidersHorizontal, Volume2, VolumeX } from "lucide-react";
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
import type { CallTranscriptEntry } from "../simulator/components/voice-call-transcript-card";

export const INITIAL_PHONE_PICKUP_GREETING =
  "Halo Kak, ini Andi dari gudang ekspedisi yang barusan chat soal paketnya. Tolong dibuka dulu filenya sebentar ya Kak biar langsung diproses.";

type CallTurnUiPhase = "connecting" | "speaking" | "waiting_reply";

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
  callerName?: string;
  callerNumber?: string;
  autoAnswer?: boolean;
  voiceConfigured?: boolean;
  initialGreetingText?: string;
  liveScammerReplyText?: string;
  voicePacket?: PreSynthesizedVoicePacket | null;
  callTurnIndex?: number;
  isScammerResponding?: boolean;
  onReject: () => void;
  onHangup: () => void;
  onSubmitReply: (text: string) => void;
  onTimeout: () => void;
  onSpokenReplyResolved?: (spokenText: string, clipId: string) => void;
  onCallTranscriptCommit?: (payload: {
    entries: CallTranscriptEntry[];
    durationSeconds: number;
    endedAt: string;
  }) => void;
}

export function IncomingCallPlayer({
  node,
  intent = "ENTRY",
  sessionId = "default-call-session",
  callerName = "Kurir Kilat Express",
  callerNumber = "+62 857-2210-6634",
  autoAnswer = false,
  voiceConfigured = false,
  initialGreetingText,
  liveScammerReplyText,
  voicePacket = null,
  callTurnIndex = 0,
  isScammerResponding = false,
  onReject,
  onHangup,
  onSubmitReply,
  onTimeout,
  onSpokenReplyResolved,
  onCallTranscriptCommit,
}: IncomingCallPlayerProps) {
  const playerRef = useRef<TelephoneCallAudioPlayer | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognitionInstance | null>(null);
  const spokenBufferRef = useRef("");
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const answerLockRef = useRef(Boolean(autoAnswer));
  const submitLockRef = useRef(false);
  const closeLockRef = useRef(false);
  const answeredRef = useRef(Boolean(autoAnswer));
  const elapsedCallSecondsRef = useRef(1);
  const callTurnIndexRef = useRef(callTurnIndex);

  const transcriptEntriesRef = useRef<CallTranscriptEntry[]>([]);
  const recordedTurnIdsRef = useRef<Set<string>>(new Set());
  const currentTurnSpokenRef = useRef("");
  const resolvedTurnFullTextRef = useRef("");
  const transcriptCommittedRef = useRef(false);
  const onCallTranscriptCommitRef = useRef(onCallTranscriptCommit);

  const latestIntentRef = useRef<CallClipIntentKey>(intent);
  const latestAiReplyRef = useRef<string | undefined>(liveScammerReplyText);
  const latestVoicePacketRef = useRef<PreSynthesizedVoicePacket | null>(voicePacket);
  const latestStudentTextRef = useRef<string | undefined>(undefined);
  const latestVoiceConfiguredRef = useRef<boolean>(voiceConfigured);
  const latestInitialGreetingRef = useRef<string | undefined>(initialGreetingText);

  useEffect(() => {
    latestIntentRef.current = intent;
    latestAiReplyRef.current = liveScammerReplyText;
    latestVoicePacketRef.current = voicePacket;
    latestVoiceConfiguredRef.current = voiceConfigured;
    latestInitialGreetingRef.current = initialGreetingText;
    callTurnIndexRef.current = callTurnIndex;
    onCallTranscriptCommitRef.current = onCallTranscriptCommit;
  }, [
    intent,
    liveScammerReplyText,
    voicePacket,
    voiceConfigured,
    initialGreetingText,
    callTurnIndex,
    onCallTranscriptCommit,
  ]);

  const [answered, setAnswered] = useState(Boolean(autoAnswer));
  const [isAnswerPending, setIsAnswerPending] = useState(false);
  const [callTurnPhase, setCallTurnPhase] = useState<CallTurnUiPhase>("connecting");
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [elapsedCallSeconds, setElapsedCallSeconds] = useState(1);

  const [isListeningMic, setIsListeningMic] = useState(false);
  const [liveMicTranscript, setLiveMicTranscript] = useState("");
  const [micErrorNote, setMicErrorNote] = useState<string | null>(null);
  const [showVolumePopover, setShowVolumePopover] = useState(false);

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
    speaker: "scammer" | "student",
    rawText: string,
  ) {
    const cleaned = rawText.trim();
    if (!cleaned || recordedTurnIdsRef.current.has(entryId)) return;
    recordedTurnIdsRef.current.add(entryId);
    transcriptEntriesRef.current.push({
      id: entryId,
      speaker,
      text: cleaned,
      timestamp: new Date().toISOString(),
    });
  }

  function commitCallTranscriptOnce() {
    if (transcriptCommittedRef.current || !answeredRef.current) return;
    transcriptCommittedRef.current = true;
    const partialSpoken = currentTurnSpokenRef.current.trim();
    if (partialSpoken) {
      recordTranscriptLineOnce(
        `${sessionId}-turn-${callTurnIndexRef.current}-scammer`,
        "scammer",
        partialSpoken,
      );
    }
    onCallTranscriptCommitRef.current?.({
      entries: [...transcriptEntriesRef.current],
      durationSeconds: elapsedCallSecondsRef.current,
      endedAt: new Date().toISOString(),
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

  function focusPhoneInputWithoutScroll() {
    const el = inputRef.current;
    if (!el || closeLockRef.current) return;
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
  }

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    const nextH = Math.min(104, Math.max(48, el.scrollHeight));
    el.style.height = `${nextH}px`;
    el.style.overflowY = el.scrollHeight > 104 ? "auto" : "hidden";
  }, [replyText]);

  useEffect(() => {
    if (answered && !isClosing && !isScammerResponding) {
      focusPhoneInputWithoutScroll();
    }
  }, [answered, isClosing, isScammerResponding, timerActive]);

  function dispatchSpokenTurn(rawTranscript: string) {
    const trimmed = rawTranscript.trim().slice(0, 500);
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
      answeredRef.current = true;
      const t = setTimeout(() => {
        setIsAnswerPending(true);
        playerRef.current?.unlockOnUserGesture();
        setAnswered(true);
      }, 0);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [autoAnswer, answered]);

  useEffect(() => {
    if (!answered || isClosing) return undefined;
    const handle = setInterval(() => {
      setElapsedCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(handle);
  }, [answered, isClosing]);

  useEffect(() => {
    if (isScammerResponding) {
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
  }, [isScammerResponding, callTurnIndex]);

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
        commitCallTranscriptOnce();
        player.hangup();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!answered || isScammerResponding || closeLockRef.current) return;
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
          voiceConfigured: latestVoiceConfiguredRef.current,
          timeoutMs: CALL_READY_TIMEOUT_MS,
          disableRecordedClipFallback: false,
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
                recordTranscriptLineOnce(scammerEntryId, "scammer", finalSpoken);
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

        const exactSpokenText = outcome.caption || outcome.clip.text;
        resolvedTurnFullTextRef.current = exactSpokenText;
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
  }, [answered, isScammerResponding, callTurnIndex, node, sessionId, onSpokenReplyResolved]);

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
    onReject();
  }

  function handleHangupClick() {
    if (closeLockRef.current) return;
    closeLockRef.current = true;
    setIsClosing(true);
    setTimerActive(false);
    stopMicRecognition();
    playerRef.current?.hangup();
    commitCallTranscriptOnce();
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
      setTimeout(() => inputRef.current?.focus(), 0);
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

  function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    dispatchSpokenTurn(replyText);
  }

  function handlePhoneInputKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey) return;
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    dispatchSpokenTurn(replyText);
  }

  const isWaitingAudioStart =
    isScammerResponding ||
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
      data-call-phase={!answered ? "ringing" : isWaitingAudioStart ? "connecting" : callTurnPhase}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 md:p-5"
    >
      <div className="call flex h-dvh w-full flex-col justify-between overflow-y-auto bg-[#0E1330] px-5 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] text-center text-[#F4F6FB] md:h-auto md:max-h-[92dvh] md:max-w-[420px] md:rounded-[32px] md:border md:border-white/10 md:px-6 md:py-6 md:shadow-2xl">
        {/* Bagian Atas: Status & Timer Durasi */}
        <div className="space-y-1">
          <p
            data-call-top-status="true"
            className="text-xs font-semibold text-[#CBD5F5]"
          >
            {!answered
              ? "Panggilan suara masuk..."
              : isWaitingAudioStart
                ? "Menghubungkan..."
                : captionOnlyFallback
                  ? "Panggilan terhubung · teks langsung"
                  : "Panggilan terhubung"}
          </p>
          {answered && (
            <p className="num-tabular font-display text-2xl font-bold text-white">
              {formatCallDuration(elapsedCallSeconds)}
            </p>
          )}
        </div>

        {/* Bagian Tengah: Avatar Berlingkar + Gelombang Suara + Identitas + Caption */}
        <div className="my-3 flex flex-col items-center">
          <div className="relative flex h-34 w-34 items-center justify-center rounded-full border border-white/15">
            {(isWaitingAudioStart || callTurnPhase === "speaking") && answered && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full border border-[#F7C02B]/45 animate-ping motion-reduce:animate-none"
              />
            )}
            <div className="flex h-28 w-28 items-center justify-center rounded-full border border-white/20">
              <div
                className={
                  !answered
                    ? "flex h-22 w-22 animate-pulse items-center justify-center rounded-full bg-[#F7C02B] font-display text-2xl font-bold text-[#141B2D] motion-reduce:animate-none"
                    : "flex h-22 w-22 items-center justify-center rounded-full bg-[#F7C02B] font-display text-2xl font-bold text-[#141B2D]"
                }
              >
                KK
              </div>
            </div>
          </div>

          {/* Indikator Gelombang Kecil pada Avatar saat Menghubungkan / Berbicara */}
          {answered && (isWaitingAudioStart || callTurnPhase === "speaking") && (
            <div
              aria-hidden="true"
              data-avatar-wave="true"
              className="mt-2.5 inline-flex h-5 items-end gap-1 rounded-full bg-[#19214A] px-3 py-1"
            >
              <span className="h-1.5 w-1 rounded-full bg-[#F7C02B] animate-pulse motion-reduce:animate-none" />
              <span className="h-3 w-1 rounded-full bg-[#F7C02B] animate-bounce motion-reduce:animate-none" />
              <span className="h-2.5 w-1 rounded-full bg-[#F7C02B] animate-pulse motion-reduce:animate-none" />
              <span className="h-1.5 w-1 rounded-full bg-[#F7C02B] animate-bounce motion-reduce:animate-none" />
            </div>
          )}

          <h2 className="mt-2.5 font-display text-xl font-bold text-white sm:text-2xl">
            {callerName}
          </h2>
          <p className="num-tabular mt-0.5 text-sm text-[#CBD5F5]">{callerNumber}</p>

          {!answered ? (
            <div className="mt-5 w-full space-y-4">
              <p className="mx-auto max-w-[330px] rounded-2xl bg-[#19214A] px-4 py-3 text-sm leading-relaxed text-[#E2E8F0]">
                Privasi: Teks balasan penipu dikirim ke penyedia layanan suara, dan suara
                penipu dihasilkan komputer (bukan rekaman manusia).
              </p>
            </div>
          ) : (
            <div className="mt-3.5 w-full space-y-3 text-left">
              {(isListeningMic || lastStudentSpoken) && (
                <div className="rounded-xl border border-[#4764FF]/50 bg-[#151F47] px-3.5 py-2 text-sm text-white">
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

              {/* Live Caption Sinkron Kata demi Kata dengan audio.currentTime */}
              <div
                id="cap"
                aria-live="polite"
                data-clip-id={activeClip?.id ?? ""}
                data-visible-words={visibleWordCount}
                data-total-words={totalWordCount}
                className="cap min-h-[96px] rounded-2xl bg-[#19214A] p-4"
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

                <div className="mt-1.5 text-[15px] leading-relaxed text-white">
                  {isWaitingAudioStart ? (
                    <p
                      data-caption-status="connecting"
                      className="text-sm text-[#CBD5F5]"
                    >
                      Menghubungkan suara...
                    </p>
                  ) : (
                    <p data-caption-spoken="true">{syncedVisibleText}</p>
                  )}
                </div>
              </div>

              {/* Bar Hitung Mundur 20 Detik (Aktif Setelah Audio / Teks Selesai) */}
              <div className="space-y-1.5">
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
                  className="tleft h-2 w-full overflow-hidden rounded-full bg-[#222B59]"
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
                  className="rounded-xl border border-[#F7C02B]/40 bg-[#19214A] px-3 py-2 text-xs text-[#FDE68A]"
                >
                  {micErrorNote}
                </div>
              )}

              {/* Input Jawaban di Telepon */}
              <form
                onSubmit={handleFormSubmit}
                className="composer cform flex items-end gap-2.5 pt-0.5"
              >
                <textarea
                  ref={inputRef}
                  rows={1}
                  maxLength={500}
                  enterKeyHint="send"
                  autoComplete="off"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={handlePhoneInputKeyDown}
                  disabled={isClosing}
                  placeholder="Ketik jawabanmu di telepon"
                  aria-label="Ketik jawabanmu di telepon"
                  className="min-h-12 min-w-0 flex-1 resize-none rounded-[22px] bg-[#19214A] px-4 py-3 text-sm leading-snug text-white placeholder:text-[#CBD5F5] focus:outline-2 focus:outline-[#F7C02B]"
                />
                <button
                  type="submit"
                  aria-disabled={isSendDisabled}
                  disabled={isClosing}
                  onPointerDown={(e) => e.preventDefault()}
                  onMouseDown={(e) => e.preventDefault()}
                  aria-label="Kirim jawaban telepon"
                  className={
                    !isSendDisabled
                      ? "btn primary inline-flex min-h-12 min-w-12 h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#F7C02B] text-[#141B2D] transition-opacity hover:opacity-90"
                      : "btn inline-flex min-h-12 min-w-12 h-12 w-12 shrink-0 cursor-default items-center justify-center rounded-full border border-white/15 bg-[#19214A] text-[#CBD5F5]"
                  }
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>

              {showVolumePopover && (
                <div className="flex items-center gap-3 rounded-2xl bg-[#19214A] px-4 py-2.5 text-xs text-[#E2E8F0]">
                  <span>Volume</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(volume * 100)}
                    onChange={(e) => handleVolumeChange(Number(e.target.value) / 100)}
                    aria-label="Volume panggilan"
                    className="flex-1 accent-[#F7C02B]"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bagian Bawah: Tombol Aksi Bundar */}
        {!answered ? (
          <div className="call-acts flex items-center justify-center gap-10 pt-2">
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={handleRejectClick}
                disabled={isClosing || isAnswerPending}
                aria-label="Tolak panggilan"
                className="cbtn red inline-flex h-15 w-15 cursor-pointer items-center justify-center rounded-full bg-[#D9383A] text-white shadow-md transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <PhoneOff className="h-6 w-6" />
              </button>
              <span className="text-xs font-semibold text-[#E2E8F0]">
                {isClosing ? "Menolak..." : "Tolak"}
              </span>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={handleAnswerClick}
                disabled={answered || isAnswerPending || isClosing}
                aria-label="Angkat panggilan"
                className="cbtn green inline-flex h-15 w-15 cursor-pointer items-center justify-center rounded-full bg-[#16A34A] text-white shadow-md transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Phone className="h-6 w-6" />
              </button>
              <span className="text-xs font-semibold text-[#E2E8F0]">
                {isAnswerPending ? "Menyambung..." : "Angkat"}
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-center gap-6">
              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-pressed={muted}
                  aria-label={muted ? "Bunyikan suara" : "Suara"}
                  className="inline-flex h-13 w-13 cursor-pointer items-center justify-center rounded-full bg-[#242E5C] text-white transition-colors hover:bg-[#2F3B73]"
                >
                  {muted ? (
                    <VolumeX className="h-5 w-5 text-[#F7C02B]" />
                  ) : (
                    <Volume2 className="h-5 w-5" />
                  )}
                </button>
                <span className="text-xs text-[#E2E8F0]">
                  {muted ? "Dibisukan" : "Suara"}
                </span>
              </div>

              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowVolumePopover((prev) => !prev)}
                  aria-pressed={showVolumePopover}
                  aria-label="Atur volume panggilan"
                  className="inline-flex h-13 w-13 cursor-pointer items-center justify-center rounded-full bg-[#242E5C] text-white transition-colors hover:bg-[#2F3B73]"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </button>
                <span className="text-xs text-[#E2E8F0]">Volume</span>
              </div>

              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleMicSpeak}
                  disabled={isSubmittingReply || isScammerResponding || isClosing}
                  aria-pressed={isListeningMic}
                  aria-label="Tekan untuk Bicara (Mikrofon)"
                  title="Tekan untuk Bicara (Mikrofon)"
                  className={
                    isListeningMic
                      ? "inline-flex h-13 w-13 cursor-pointer items-center justify-center rounded-full bg-[#F7C02B] text-[#141B2D] shadow-md"
                      : "inline-flex h-13 w-13 cursor-pointer items-center justify-center rounded-full bg-[#242E5C] text-white transition-colors hover:bg-[#2F3B73] disabled:opacity-50"
                  }
                >
                  <Mic className="h-5 w-5" />
                </button>
                <span className="text-xs text-[#E2E8F0]">
                  {isListeningMic ? "Kirim Suara" : "Bicara"}
                </span>
              </div>

              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleHangupClick}
                  disabled={isClosing}
                  aria-label="Tutup telepon"
                  className="cbtn red wide inline-flex h-13 w-13 cursor-pointer items-center justify-center rounded-full bg-[#D9383A] text-white shadow-md transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <PhoneOff className="h-5 w-5" />
                </button>
                <span className="text-xs text-[#E2E8F0]">
                  {isClosing ? "Menutup..." : "Tutup"}
                </span>
              </div>
            </div>

            <p className="mx-auto max-w-[275px] text-[11px] leading-snug text-[#CBD5F5] sm:max-w-[340px]">
              Teks balasan dikirim ke penyedia layanan suara dan dihasilkan komputer (bukan rekaman manusia).
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
