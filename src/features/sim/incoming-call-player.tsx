"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { Mic, Phone, PhoneOff, Send, Volume2, VolumeX } from "lucide-react";
import {
  CALL_ANSWER_TIMEOUT_SECONDS,
  type CallAudioClip,
  type CallClipIntentKey,
  type TelephoneCallAudioPlayer,
  getCallAudioSingleton,
} from "./call-audio";
import type { SimNodeCode } from "./nodes";

export const INITIAL_PHONE_PICKUP_GREETING =
  "Halo Kak, ini Andi dari gudang ekspedisi yang barusan chat soal paketnya. Tolong dibuka dulu filenya sebentar ya Kak biar langsung diproses.";

interface BrowserSpeechRecognitionResultItem {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionResultItem | undefined;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult | undefined;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognitionInstance;

function getSpeechRecognitionConstructor(): BrowserSpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: BrowserSpeechRecognitionConstructor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function formatCallDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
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
  callTurnIndex?: number;
  isScammerResponding?: boolean;
  onReject: () => void;
  onHangup: () => void;
  onSubmitReply: (text: string) => void;
  onTimeout: () => void;
  onSpokenReplyResolved?: (spokenText: string, clipId: string) => void;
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
  callTurnIndex = 0,
  isScammerResponding = false,
  onReject,
  onHangup,
  onSubmitReply,
  onTimeout,
  onSpokenReplyResolved,
}: IncomingCallPlayerProps) {
  const playerRef = useRef<TelephoneCallAudioPlayer | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognitionInstance | null>(null);
  const spokenBufferRef = useRef("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  const answerLockRef = useRef(Boolean(autoAnswer));
  const submitLockRef = useRef(false);
  const closeLockRef = useRef(false);

  const latestIntentRef = useRef<CallClipIntentKey>(intent);
  const latestAiReplyRef = useRef<string | undefined>(liveScammerReplyText);
  const latestStudentTextRef = useRef<string | undefined>(undefined);
  const latestVoiceConfiguredRef = useRef<boolean>(voiceConfigured);
  const latestInitialGreetingRef = useRef<string | undefined>(initialGreetingText);

  useEffect(() => {
    latestIntentRef.current = intent;
    latestAiReplyRef.current = liveScammerReplyText;
    latestVoiceConfiguredRef.current = voiceConfigured;
    latestInitialGreetingRef.current = initialGreetingText;
  }, [intent, liveScammerReplyText, voiceConfigured, initialGreetingText]);

  const [answered, setAnswered] = useState(Boolean(autoAnswer));
  const [isAnswerPending, setIsAnswerPending] = useState(false);
  const [isSynthesizingVoice, setIsSynthesizingVoice] = useState(false);
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [elapsedCallSeconds, setElapsedCallSeconds] = useState(1);

  const [isListeningMic, setIsListeningMic] = useState(false);
  const [liveMicTranscript, setLiveMicTranscript] = useState("");
  const [micErrorNote, setMicErrorNote] = useState<string | null>(null);
  const [showVolumePopover, setShowVolumePopover] = useState(false);

  const [activeClip, setActiveClip] = useState<CallAudioClip | null>(null);
  const [visibleCaptions, setVisibleCaptions] = useState<string[]>([]);
  const [lastStudentSpoken, setLastStudentSpoken] = useState<string | null>(null);
  const [captionOnlyFallback, setCaptionOnlyFallback] = useState(false);
  const [fallbackNote, setFallbackNote] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.9);
  const [secondsLeft, setSecondsLeft] = useState(CALL_ANSWER_TIMEOUT_SECONDS);
  const [timerActive, setTimerActive] = useState(false);
  const [replyText, setReplyText] = useState("");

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
      return;
    }

    submitLockRef.current = true;
    setIsSubmittingReply(true);
    setTimerActive(false);
    stopMicRecognition();
    playerRef.current?.stopActiveVoice();

    latestStudentTextRef.current = trimmed;
    setLastStudentSpoken(trimmed);
    setLiveMicTranscript("");
    spokenBufferRef.current = "";
    setReplyText("");

    onSubmitReply(trimmed);
  }

  useEffect(() => {
    if (autoAnswer && !answered && !closeLockRef.current) {
      answerLockRef.current = true;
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
    if (!isScammerResponding) {
      submitLockRef.current = false;
      const t = setTimeout(() => {
        setIsSubmittingReply(false);
      }, 0);
      return () => clearTimeout(t);
    }
    return undefined;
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
      } else if (!player.isAnswered) {
        player.startRingtone();
      }
    }, 0);

    return () => {
      clearTimeout(initTimer);
      stopMicRecognition();
      if (mountedAndActive) {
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

    const playTimer = setTimeout(() => {
      setIsAnswerPending(false);
      setTimerActive(false);
      setSecondsLeft(CALL_ANSWER_TIMEOUT_SECONDS);

      if (cancelled || abortController.signal.aborted || closeLockRef.current) {
        return;
      }
      startedPlayback = true;

      void (async () => {
        setIsSynthesizingVoice(true);
        const resolvedGreeting =
          latestInitialGreetingRef.current?.trim() || INITIAL_PHONE_PICKUP_GREETING;
        const outcome = await player.answerAndPlayTurnClip({
          node,
          intent: callTurnIndex === 0 ? "ENTRY" : latestIntentRef.current,
          when: callTurnIndex === 0 ? "open" : undefined,
          studentText: latestStudentTextRef.current,
          aiReplyText:
            callTurnIndex === 0 ? resolvedGreeting : latestAiReplyRef.current,
          sessionId,
          voiceConfigured: latestVoiceConfiguredRef.current,
          timeoutMs: 15000,
          disableRecordedClipFallback: true,
          turnKey,
          signal: abortController.signal,
          onClipEnded: () => {
            if (
              !cancelled &&
              !abortController.signal.aborted &&
              !closeLockRef.current
            ) {
              setTimerActive(true);
            }
          },
        });
        setIsSynthesizingVoice(false);

        if (
          cancelled ||
          abortController.signal.aborted ||
          outcome.superseded ||
          outcome.source === "CANCELLED"
        ) {
          return;
        }

        setActiveClip(outcome.clip);
        setCaptionOnlyFallback(outcome.fallbackToCaptionOnly);
        setFallbackNote(outcome.fallbackNote ?? null);
        const exactSpokenText = outcome.caption || outcome.clip.text;
        setVisibleCaptions(
          exactSpokenText ? [exactSpokenText] : [...outcome.captions],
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
    setIsAnswerPending(true);
    const player = playerRef.current ?? getCallAudioSingleton();
    playerRef.current = player;
    player.unlockOnUserGesture();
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
          setMicErrorNote("Suara belum tertangkap jelas. Coba tekan mikrofon lagi atau ketik di bawah.");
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 md:p-5"
    >
      <div className="call flex h-dvh w-full flex-col justify-between overflow-y-auto bg-[#0E1330] px-5 pt-7 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] text-center text-[#F4F6FB] md:h-auto md:max-h-[92dvh] md:max-w-[410px] md:rounded-[32px] md:border md:border-white/10 md:px-6 md:py-7 md:shadow-2xl">
        {/* Bagian Atas: Status & Timer Durasi */}
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#9AA6C4]">
            {!answered
              ? "Panggilan suara masuk..."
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

        {/* Bagian Tengah: Avatar Berlingkar + Identitas + Caption */}
        <div className="my-4 flex flex-col items-center">
          <div className="relative flex h-38 w-38 items-center justify-center rounded-full border border-white/10">
            <div className="flex h-31 w-31 items-center justify-center rounded-full border border-white/15">
              <div
                className={
                  !answered
                    ? "flex h-24 w-24 animate-pulse items-center justify-center rounded-full bg-[#F7C02B] font-display text-3xl font-bold text-[#141B2D]"
                    : "flex h-24 w-24 items-center justify-center rounded-full bg-[#F7C02B] font-display text-3xl font-bold text-[#141B2D]"
                }
              >
                KK
              </div>
            </div>
          </div>

          <h2 className="mt-3 font-display text-2xl font-bold text-white">
            {callerName}
          </h2>
          <p className="num-tabular mt-0.5 text-sm text-[#9AA6C4]">{callerNumber}</p>

          {!answered ? (
            <div className="mt-5 w-full space-y-4">
              <p className="mx-auto max-w-[330px] rounded-2xl bg-[#19214A] px-4 py-3 text-xs leading-relaxed text-[#CBD5F5]">
                Privasi: Teks balasan penipu dikirim ke penyedia layanan suara, dan suara
                penipu dihasilkan komputer (bukan rekaman manusia).
              </p>
            </div>
          ) : (
            <div className="mt-4 w-full space-y-3.5 text-left">
              {fallbackNote && (
                <div
                  role="status"
                  className="rounded-xl border border-[#F7C02B]/40 bg-[#19214A] px-3.5 py-2 text-xs text-[#FDE68A]"
                >
                  {fallbackNote}
                </div>
              )}

              {(isListeningMic || lastStudentSpoken) && (
                <div className="rounded-xl border border-[#4764FF]/50 bg-[#151F47] px-3.5 py-2 text-xs text-white">
                  <span className="font-bold text-[#93ADFF]">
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

              {/* Live Caption Sinkron */}
              <div
                id="cap"
                aria-live="polite"
                data-clip-id={activeClip?.id ?? ""}
                className="cap rounded-2xl bg-[#19214A] p-4"
              >
                <span className="block text-xs font-bold text-[#F7C02B]">
                  {isScammerResponding || isSynthesizingVoice
                    ? "Andi sedang berbicara..."
                    : "Andi berkata"}
                </span>
                <div className="mt-1.5 space-y-1.5 text-[15px] leading-relaxed text-white">
                  {isScammerResponding ? (
                    <p className="text-sm text-[#9AA6C4]">Menyiapkan jawaban...</p>
                  ) : isSynthesizingVoice && visibleCaptions.length === 0 ? (
                    <p className="text-sm text-[#9AA6C4]">Menyambungkan suara...</p>
                  ) : isSynthesizingVoice && callTurnIndex > 0 && liveScammerReplyText ? (
                    <p>{liveScammerReplyText}</p>
                  ) : (
                    visibleCaptions.map((line, i) => (
                      <p key={`${activeClip?.id ?? "cap"}-${callTurnIndex}-${i}`}>{line}</p>
                    ))
                  )}
                </div>
              </div>

              {/* Bar Hitung Mundur 20 Detik */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#9AA6C4]">
                    {isListeningMic ? "Mikrofon aktif" : "Jawab dalam"}
                  </span>
                  <small id="tsec" className="num-tabular font-bold text-white">
                    {isScammerResponding
                      ? "Menunggu..."
                      : `${secondsLeft} detik`}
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
                    className="block h-full rounded-full bg-[#F7C02B] transition-all"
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

              {/* Input Jawaban di Telepon + Tombol Mikrofon */}
              <form
                onSubmit={handleFormSubmit}
                className="composer cform flex items-center gap-2.5 pt-0.5"
              >
                <input
                  ref={inputRef}
                  type="text"
                  maxLength={200}
                  autoComplete="off"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  disabled={isClosing}
                  placeholder="Ketik jawabanmu di telepon"
                  aria-label="Jawaban di telepon"
                  className="min-h-12 min-w-0 flex-1 rounded-full bg-[#19214A] px-4 py-2.5 text-sm text-white placeholder:text-[#8E9BC0] focus:outline-2 focus:outline-[#F7C02B]"
                />
                <button
                  type="submit"
                  disabled={isSendDisabled}
                  aria-label="Kirim jawaban telepon"
                  className="btn primary inline-flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#F7C02B] text-[#141B2D] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>

              {showVolumePopover && (
                <div className="flex items-center gap-3 rounded-2xl bg-[#19214A] px-4 py-2.5 text-xs text-[#CBD5F5]">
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
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-pressed={muted}
                    className="cursor-pointer rounded-lg border border-white/15 px-2.5 py-1 font-semibold text-white"
                  >
                    {muted ? "Bunyikan" : "Bisukan"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bagian Bawah: Tombol Aksi Bundar seperti Panggilan Sungguhan */}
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
              <span className="text-xs font-semibold text-[#CBD5F5]">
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
              <span className="text-xs font-semibold text-[#CBD5F5]">
                {isAnswerPending ? "Menyambung..." : "Angkat"}
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-center gap-7">
              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    handleToggleMute();
                    setShowVolumePopover((prev) => !prev);
                  }}
                  aria-pressed={muted}
                  aria-label={muted ? "Bunyikan suara" : "Pengaturan suara"}
                  className="inline-flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-[#242E5C] text-white transition-colors hover:bg-[#2F3B73]"
                >
                  {muted ? (
                    <VolumeX className="h-5 w-5 text-[#F7C02B]" />
                  ) : (
                    <Volume2 className="h-5 w-5" />
                  )}
                </button>
                <span className="text-xs text-[#CBD5F5]">
                  {muted ? "Dibisukan" : "Suara"}
                </span>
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
                      ? "inline-flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-[#F7C02B] text-[#141B2D] shadow-md"
                      : "inline-flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-[#242E5C] text-white transition-colors hover:bg-[#2F3B73] disabled:opacity-50"
                  }
                >
                  <Mic className="h-5 w-5" />
                </button>
                <span className="text-xs text-[#CBD5F5]">
                  {isListeningMic ? "Kirim Suara" : "Bicara"}
                </span>
              </div>

              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleHangupClick}
                  disabled={isClosing}
                  aria-label="Tutup telepon"
                  className="cbtn red wide inline-flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-[#D9383A] text-white shadow-md transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <PhoneOff className="h-5 w-5" />
                </button>
                <span className="text-xs text-[#CBD5F5]">
                  {isClosing ? "Menutup..." : "Tutup"}
                </span>
              </div>
            </div>

            <p className="text-[10.5px] text-[#7D8AB0]">
              Suara dikirim ke penyedia layanan suara & dihasilkan komputer (bukan rekaman manusia).
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
