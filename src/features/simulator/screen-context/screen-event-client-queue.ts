import type { ScreenContextEvent } from "./screen-context-schema";

export const DEFAULT_SCREEN_EVENT_DEBOUNCE_MS = 500;
export const DEFAULT_SCREEN_EVENT_MIN_INTERVAL_MS = 1000;
const MAX_COALESCED_BATCH_SIZE = 12;

export interface ScreenEventQueueOptions {
  debounceMs?: number;
  minIntervalMs?: number;
  sendBatch: (events: ScreenContextEvent[]) => void | Promise<void>;
  setTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimer?: (handle: ReturnType<typeof setTimeout>) => void;
  now?: () => number;
}

export interface ScreenEventClientQueue {
  enqueue: (
    event: ScreenContextEvent,
    options?: { flushEligible?: boolean },
  ) => void;
  drainForTurn: () => ScreenContextEvent[];
  getPendingCount: () => number;
  dispose: () => void;
}

/**
 * Menggabungkan event layar berurutan agar tidak mengirim permintaan berlebih:
 * - Event `idle_tick` berulang pada layar sama digabung ke nilai `idleSeconds` terbaru.
 * - Event `field_status_change` pada `fieldId` sama digabung ke status terbaru.
 */
function coalesceEventIntoBuffer(
  buffer: ScreenContextEvent[],
  incoming: ScreenContextEvent,
): void {
  if (incoming.type === "idle_tick") {
    const idx = buffer.findIndex(
      (e) => e.type === "idle_tick" && e.screen === incoming.screen,
    );
    if (idx >= 0) {
      buffer[idx] = incoming;
      return;
    }
  } else if (incoming.type === "field_status_change" && incoming.field) {
    const idx = buffer.findIndex(
      (e) =>
        e.type === "field_status_change" &&
        e.field?.fieldId === incoming.field?.fieldId,
    );
    if (idx >= 0) {
      buffer[idx] = incoming;
      return;
    }
  } else if (incoming.type === "field_focus" && incoming.field) {
    const idx = buffer.findIndex((e) => e.type === "field_focus");
    if (idx >= 0) {
      buffer[idx] = incoming;
      return;
    }
  }

  buffer.push(incoming);
  if (buffer.length > MAX_COALESCED_BATCH_SIZE) {
    buffer.splice(0, buffer.length - MAX_COALESCED_BATCH_SIZE);
  }
}

export function createScreenEventClientQueue(
  options: ScreenEventQueueOptions,
): ScreenEventClientQueue {
  const debounceMs = options.debounceMs ?? DEFAULT_SCREEN_EVENT_DEBOUNCE_MS;
  const minIntervalMs =
    options.minIntervalMs ?? DEFAULT_SCREEN_EVENT_MIN_INTERVAL_MS;
  const setTimerFn = options.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimerFn = options.clearTimer ?? ((h) => clearTimeout(h));
  const nowFn = options.now ?? (() => Date.now());

  let buffer: ScreenContextEvent[] = [];
  let timerHandle: ReturnType<typeof setTimeout> | null = null;
  let lastSentAtMs = 0;
  let disposed = false;

  function clearScheduledTimer() {
    if (timerHandle !== null) {
      clearTimerFn(timerHandle);
      timerHandle = null;
    }
  }

  function flushNow() {
    timerHandle = null;
    if (disposed || buffer.length === 0) return;

    const now = nowFn();
    const elapsed = lastSentAtMs > 0 ? now - lastSentAtMs : minIntervalMs;
    if (elapsed < minIntervalMs) {
      timerHandle = setTimerFn(flushNow, minIntervalMs - elapsed);
      return;
    }

    const batch = buffer;
    buffer = [];
    lastSentAtMs = now;
    void options.sendBatch(batch);
  }

  function scheduleFlush() {
    if (disposed || buffer.length === 0) return;
    clearScheduledTimer();
    const now = nowFn();
    const remainingInterval =
      lastSentAtMs > 0 ? Math.max(0, minIntervalMs - (now - lastSentAtMs)) : 0;
    const delayMs = Math.max(debounceMs, remainingInterval);
    timerHandle = setTimerFn(flushNow, delayMs);
  }

  return {
    enqueue(event, enqueueOpts) {
      if (disposed) return;
      coalesceEventIntoBuffer(buffer, event);

      const isUrgentDifficultyEvent =
        event.type === "help_requested" ||
        (event.type === "idle_tick" &&
          (event.screen === "form" || event.screen === "apk_install") &&
          (event.idleSeconds ?? 0) >= 20) ||
        (event.consecutiveValidationErrors ?? 0) >= 2;

      if (enqueueOpts?.flushEligible || isUrgentDifficultyEvent) {
        scheduleFlush();
      }
    },

    drainForTurn() {
      clearScheduledTimer();
      if (buffer.length === 0) return [];
      const drained = buffer;
      buffer = [];
      return drained;
    },

    getPendingCount() {
      return buffer.length;
    },

    dispose() {
      disposed = true;
      clearScheduledTimer();
      buffer = [];
    },
  };
}
