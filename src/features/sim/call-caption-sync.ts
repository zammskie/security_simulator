import type { AudioElementLike } from "./call-audio";

/** Batas tunggu maksimum hingga suara siap sebelum beralih ke cadangan (6 detik). */
export const CALL_READY_TIMEOUT_MS = 6000;

/** Margin akhir (150ms) dikurangkan dari audio.duration agar kata terakhir tidak tertinggal. */
export const CAPTION_LEAD_MARGIN_SEC = 0.15;

/** Laju perkiraan (13 karakter/detik) bila audio.duration masih NaN/Infinity saat diputar. */
export const ESTIMATED_AUDIO_CHARS_PER_SEC = 13;

/** Laju teks cadangan tanpa suara (15 karakter/detik) sesuai spesifikasi. */
export const TEXT_ONLY_FALLBACK_CHARS_PER_SEC = 15;

export interface WordTimestamp {
  word: string;
  startSec: number;
  endSec: number;
}

export interface ScheduledWord {
  word: string;
  weight: number;
  revealAtSec: number;
  completeAtSec: number;
}

export type RafRequestFn = (callback: (nowMs: number) => void) => number;
export type RafCancelFn = (handle: number) => void;

export interface CaptionSyncSnapshot {
  phase: "waiting_audio" | "playing" | "buffering" | "ended" | "stopped";
  visibleWordCount: number;
  totalWordCount: number;
  visibleText: string;
  currentTimeSec: number;
  durationSec: number;
  durationEstimated: boolean;
}

export function tokenizeCaptionWords(text: string): string[] {
  const normalized = text.trim();
  if (!normalized) return [];
  return normalized.split(/\s+/).filter(Boolean);
}

/**
 * Bobot waktu tiap kata sebanding jumlah karakternya ditambah jeda kecil setelah tanda baca.
 */
export function computeCaptionWordWeight(word: string): number {
  const baseChars = Math.max(1, word.replace(/[^\p{L}\p{N}]/gu, "").length || word.length);
  if (/[.!?…]["'”’)]*$/.test(word)) {
    return baseChars + 4.5;
  }
  if (/[,;:]["'”’)]*$/.test(word)) {
    return baseChars + 2.5;
  }
  if (/[—–-]$/.test(word)) {
    return baseChars + 1.5;
  }
  return baseChars;
}

export function resolveEffectiveAudioDurationSec(
  rawDurationSec: number | undefined,
  text: string,
): { durationSec: number; estimated: boolean } {
  if (
    typeof rawDurationSec === "number" &&
    Number.isFinite(rawDurationSec) &&
    rawDurationSec > 0.05
  ) {
    return { durationSec: rawDurationSec, estimated: false };
  }
  const charCount = Math.max(1, text.trim().length);
  return {
    durationSec: Math.max(0.4, charCount / ESTIMATED_AUDIO_CHARS_PER_SEC),
    estimated: true,
  };
}

/**
 * Menyusun jadwal kemunculan tiap kata terhadap waktu putar audio (`audio.currentTime`).
 * Bila penyedia TTS memberi timestamp kata yang cocok, gunakan langsung; bila tidak,
 * bagi proporsional terhadap `Math.max(0.15, durationSec - 0.15)`.
 */
export function buildWordSchedule(
  text: string,
  rawDurationSec?: number,
  providerTimestamps?: readonly WordTimestamp[],
): {
  words: ScheduledWord[];
  durationSec: number;
  estimated: boolean;
} {
  const tokens = tokenizeCaptionWords(text);
  const { durationSec, estimated } = resolveEffectiveAudioDurationSec(
    rawDurationSec,
    text,
  );
  if (tokens.length === 0) {
    return { words: [], durationSec, estimated };
  }

  if (providerTimestamps && providerTimestamps.length === tokens.length) {
    return {
      durationSec,
      estimated: false,
      words: tokens.map((word, idx) => {
        const ts = providerTimestamps[idx]!;
        const start = Math.max(0, ts.startSec);
        const end = Math.max(start, ts.endSec);
        return {
          word,
          weight: computeCaptionWordWeight(word),
          revealAtSec: idx === 0 ? 0 : start,
          completeAtSec: end,
        };
      }),
    };
  }

  const windowSec = Math.max(0.15, durationSec - CAPTION_LEAD_MARGIN_SEC);
  const weights = tokens.map(computeCaptionWordWeight);
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || 1;

  let cumulativeBefore = 0;
  const words: ScheduledWord[] = tokens.map((word, idx) => {
    const w = weights[idx]!;
    const revealAtSec = idx === 0 ? 0 : (cumulativeBefore / totalWeight) * windowSec;
    cumulativeBefore += w;
    const completeAtSec = (cumulativeBefore / totalWeight) * windowSec;
    return { word, weight: w, revealAtSec, completeAtSec };
  });

  return { words, durationSec, estimated };
}

export function countVisibleWordsAtTime(
  schedule: readonly ScheduledWord[],
  currentTimeSec: number,
): number {
  if (schedule.length === 0) return 0;
  const safeTime = Math.max(0, currentTimeSec);
  let count = 0;
  for (let i = 0; i < schedule.length; i += 1) {
    if (safeTime + 1e-6 >= schedule[i]!.revealAtSec) {
      count = i + 1;
    } else {
      break;
    }
  }
  return Math.max(1, count);
}

function defaultRequestRaf(cb: (nowMs: number) => void): number {
  if (typeof requestAnimationFrame === "function") {
    return requestAnimationFrame(cb);
  }
  return setTimeout(() => cb(Date.now()), 16) as unknown as number;
}

function defaultCancelRaf(handle: number): void {
  if (typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(handle);
    return;
  }
  clearTimeout(handle as unknown as ReturnType<typeof setTimeout>);
}

/**
 * Penggerak sinkronisasi caption kata-demi-kata berbasis `audio.currentTime` + `requestAnimationFrame`.
 * Aturan keras:
 * - Sebelum event `'playing'` menyala, `visibleWordCount = 0` dan `visibleText = ""` (0 kata tampil).
 * - Saat `'waiting'` / `'pause'`, rAF berhenti sehingga teks ikut tertahan persis di posisi audio.
 * - Saat `'ended'`, seluruh kata langsung tampil utuh lalu `onCompleted` dipanggil tepat satu kali.
 * - Saat `stop()` dipanggil (mis. tutup telepon), rAF & listener dilepas tanpa efek lanjutan.
 */
export function createAudioCaptionSyncController(params: {
  audio: AudioElementLike;
  text: string;
  wordTimestamps?: readonly WordTimestamp[];
  requestFrame?: RafRequestFn;
  cancelFrame?: RafCancelFn;
  onUpdate: (snapshot: CaptionSyncSnapshot) => void;
  onFirstWordShown?: (audioCurrentTimeSec: number, playingPerfMs?: number) => void;
  onCompleted?: () => void;
}): {
  stop: () => void;
  getSnapshot: () => CaptionSyncSnapshot;
} {
  const reqRaf = params.requestFrame ?? defaultRequestRaf;
  const cancelRaf = params.cancelFrame ?? defaultCancelRaf;

  let scheduleState = buildWordSchedule(
    params.text,
    params.audio.duration,
    params.wordTimestamps,
  );
  const fullText = scheduleState.words.map((w) => w.word).join(" ");

  let hasStartedPlaying = false;
  let firstPlayingPerfMs: number | undefined;
  let firstWordNotified = false;
  let completedFired = false;
  let stopped = false;
  let rafHandle: number | null = null;

  let snapshot: CaptionSyncSnapshot = {
    phase: "waiting_audio",
    visibleWordCount: 0,
    totalWordCount: scheduleState.words.length,
    visibleText: "",
    currentTimeSec: 0,
    durationSec: scheduleState.durationSec,
    durationEstimated: scheduleState.estimated,
  };

  const stopRaf = () => {
    if (rafHandle !== null) {
      cancelRaf(rafHandle);
      rafHandle = null;
    }
  };

  const emitSnapshot = (next: CaptionSyncSnapshot) => {
    if (stopped) return;
    const changed =
      next.phase !== snapshot.phase ||
      next.visibleWordCount !== snapshot.visibleWordCount ||
      next.visibleText !== snapshot.visibleText;
    snapshot = next;
    if (changed) {
      params.onUpdate(snapshot);
    }
    if (!firstWordNotified && snapshot.visibleWordCount > 0) {
      firstWordNotified = true;
      params.onFirstWordShown?.(snapshot.currentTimeSec, firstPlayingPerfMs);
    }
  };

  const refreshScheduleFromAudio = () => {
    const rawDur = params.audio.duration;
    if (typeof rawDur === "number" && Number.isFinite(rawDur) && rawDur > 0.05) {
      scheduleState = buildWordSchedule(
        params.text,
        rawDur,
        params.wordTimestamps,
      );
    }
  };

  const syncFromAudioCurrentTime = (phase: CaptionSyncSnapshot["phase"]) => {
    if (stopped || !hasStartedPlaying) return;
    refreshScheduleFromAudio();
    const currentSec =
      typeof params.audio.currentTime === "number" &&
      Number.isFinite(params.audio.currentTime)
        ? Math.max(0, params.audio.currentTime)
        : 0;
    const count = Math.max(
      snapshot.visibleWordCount,
      countVisibleWordsAtTime(scheduleState.words, currentSec),
    );
    const visibleText = scheduleState.words
      .slice(0, count)
      .map((w) => w.word)
      .join(" ");

    emitSnapshot({
      phase,
      visibleWordCount: count,
      totalWordCount: scheduleState.words.length,
      visibleText,
      currentTimeSec: currentSec,
      durationSec: scheduleState.durationSec,
      durationEstimated: scheduleState.estimated,
    });
  };

  const tick = () => {
    rafHandle = null;
    if (stopped || completedFired || !hasStartedPlaying) return;
    if (params.audio.paused) {
      syncFromAudioCurrentTime("buffering");
      return;
    }
    syncFromAudioCurrentTime("playing");
    if (!stopped && !completedFired) {
      rafHandle = reqRaf(tick);
    }
  };

  const onLoadedMetadata = () => {
    if (stopped) return;
    refreshScheduleFromAudio();
  };

  const onPlaying = () => {
    if (stopped || completedFired) return;
    if (firstPlayingPerfMs === undefined) {
      firstPlayingPerfMs =
        typeof performance !== "undefined" ? performance.now() : Date.now();
    }
    hasStartedPlaying = true;
    syncFromAudioCurrentTime("playing");
    stopRaf();
    rafHandle = reqRaf(tick);
  };

  const onWaitingOrPause = () => {
    if (stopped || completedFired || !hasStartedPlaying) return;
    stopRaf();
    syncFromAudioCurrentTime("buffering");
  };

  const onEnded = () => {
    if (stopped || completedFired) return;
    completedFired = true;
    hasStartedPlaying = true;
    stopRaf();
    refreshScheduleFromAudio();
    emitSnapshot({
      phase: "ended",
      visibleWordCount: scheduleState.words.length,
      totalWordCount: scheduleState.words.length,
      visibleText: fullText,
      currentTimeSec: scheduleState.durationSec,
      durationSec: scheduleState.durationSec,
      durationEstimated: false,
    });
    params.onCompleted?.();
  };

  params.audio.addEventListener("loadedmetadata", onLoadedMetadata);
  params.audio.addEventListener("durationchange", onLoadedMetadata);
  params.audio.addEventListener("playing", onPlaying);
  params.audio.addEventListener("waiting", onWaitingOrPause);
  params.audio.addEventListener("pause", onWaitingOrPause);
  params.audio.addEventListener("ended", onEnded);

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      stopRaf();
      snapshot = { ...snapshot, phase: "stopped" };
      try {
        params.audio.removeEventListener?.("loadedmetadata", onLoadedMetadata);
        params.audio.removeEventListener?.("durationchange", onLoadedMetadata);
        params.audio.removeEventListener?.("playing", onPlaying);
        params.audio.removeEventListener?.("waiting", onWaitingOrPause);
        params.audio.removeEventListener?.("pause", onWaitingOrPause);
        params.audio.removeEventListener?.("ended", onEnded);
      } catch {
        // Abaikan bila mock tidak mengimplementasikan removeEventListener
      }
    },
    getSnapshot: () => snapshot,
  };
}

/**
 * Penggerak cadangan terakhir saat audio maupun klip rekaman tidak tersedia:
 * menampilkan kata demi kata dengan laju ~15 karakter/detik memakai `requestAnimationFrame`,
 * lalu memicu `onCompleted` (untuk memulai timer jawab 20 detik) setelah kata terakhir tampil.
 */
export function createTextOnlyFallbackSyncController(params: {
  text: string;
  charsPerSec?: number;
  nowMsFn?: () => number;
  requestFrame?: RafRequestFn;
  cancelFrame?: RafCancelFn;
  onUpdate: (snapshot: CaptionSyncSnapshot) => void;
  onCompleted?: () => void;
}): {
  stop: () => void;
  getSnapshot: () => CaptionSyncSnapshot;
} {
  const charsPerSec = params.charsPerSec ?? TEXT_ONLY_FALLBACK_CHARS_PER_SEC;
  const nowFn =
    params.nowMsFn ??
    (() => (typeof performance !== "undefined" ? performance.now() : Date.now()));
  const reqRaf = params.requestFrame ?? defaultRequestRaf;
  const cancelRaf = params.cancelFrame ?? defaultCancelRaf;

  const totalSec = Math.max(0.25, params.text.trim().length / charsPerSec);
  const { words } = buildWordSchedule(params.text, totalSec + CAPTION_LEAD_MARGIN_SEC);
  const fullText = words.map((w) => w.word).join(" ");

  const startMs = nowFn();
  let stopped = false;
  let completed = false;
  let rafHandle: number | null = null;

  let snapshot: CaptionSyncSnapshot = {
    phase: "playing",
    visibleWordCount: words.length > 0 ? 1 : 0,
    totalWordCount: words.length,
    visibleText: words[0]?.word ?? "",
    currentTimeSec: 0,
    durationSec: totalSec,
    durationEstimated: true,
  };

  params.onUpdate(snapshot);

  if (words.length <= 1) {
    completed = true;
    snapshot = {
      ...snapshot,
      phase: "ended",
      visibleWordCount: words.length,
      visibleText: fullText,
    };
    params.onUpdate(snapshot);
    params.onCompleted?.();
    return {
      stop: () => {
        stopped = true;
      },
      getSnapshot: () => snapshot,
    };
  }

  const step = (frameNowMs: number) => {
    rafHandle = null;
    if (stopped || completed) return;
    const elapsedSec = Math.max(0, (frameNowMs - startMs) / 1000);
    if (elapsedSec >= totalSec) {
      completed = true;
      snapshot = {
        phase: "ended",
        visibleWordCount: words.length,
        totalWordCount: words.length,
        visibleText: fullText,
        currentTimeSec: totalSec,
        durationSec: totalSec,
        durationEstimated: true,
      };
      params.onUpdate(snapshot);
      params.onCompleted?.();
      return;
    }

    const count = countVisibleWordsAtTime(words, elapsedSec);
    const visibleText = words
      .slice(0, count)
      .map((w) => w.word)
      .join(" ");
    if (count !== snapshot.visibleWordCount) {
      snapshot = {
        ...snapshot,
        visibleWordCount: count,
        visibleText,
        currentTimeSec: elapsedSec,
      };
      params.onUpdate(snapshot);
    }
    rafHandle = reqRaf(step);
  };

  rafHandle = reqRaf(step);

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      if (rafHandle !== null) {
        cancelRaf(rafHandle);
        rafHandle = null;
      }
      snapshot = { ...snapshot, phase: "stopped" };
    },
    getSnapshot: () => snapshot,
  };
}
