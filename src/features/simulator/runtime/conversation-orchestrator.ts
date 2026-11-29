import type { ChatTimingProfile } from "../contracts/dialogue-contracts";
import type {
  ChatMessageRecord,
  SimulatorSessionState,
  TurnExecutionResult,
} from "../contracts/engine-contracts";
import type {
  ServerConversationErrorResponse,
  ServerConversationSuccessResponse,
} from "./server-conversation-handler";
import { SimulatorRuntime, createIsolatedRuntime } from "./simulator-runtime";

export interface StagedTurnCallbacks {
  /** Dipanggil seketika saat siswa menekan Kirim agar gelembung pesan siswa langsung tampil. */
  onStudentMessageAppended: (optimisticState: SimulatorSessionState) => void;
  /** Dipanggil saat indikator mengetik penipu berubah status. */
  onTypingStateChange: (isTyping: boolean, profile: ChatTimingProfile) => void;
  /** Dipanggil saat pesan pertama penipu selesai diketik (jika ada pesan kedua berurutan). */
  onPrimaryScammerMessageDelivered?: (
    intermediateState: SimulatorSessionState,
  ) => void;
  /** Dipanggil saat seluruh giliran selesai dan state akhir sesi telah mutakhir. */
  onTurnCompleted: (result: TurnExecutionResult) => void;
  /** Dipanggil jika terjadi kesalahan pemrosesan yang ramah siswa. */
  onError?: (error: Error, rollbackState?: SimulatorSessionState) => void;
}

/**
 * Orkestrator runtime percakapan yang mengelola:
 * 1. Tampilan pesan siswa secara instan
 * 2. Pengiriman ke penyedia AI sisi server (`POST /api/simulator/conversation`) dengan fallback aman
 * 3. Indikator mengetik (typing indicator) dengan jeda variabel realistis (700–2000 ms)
 * 4. Pengiriman dua pesan pendek berurutan bila relevan
 * 5. Pencegahan pengiriman ganda (duplicate submission lock) dan isolasi pembatalan antar sesi
 */
export class ConversationOrchestrator {
  private readonly runtime: SimulatorRuntime;
  private activeTimers: ReturnType<typeof setTimeout>[] = [];
  private activeAbortController: AbortController | null = null;
  private processingLock = false;

  constructor(runtime: SimulatorRuntime = createIsolatedRuntime()) {
    this.runtime = runtime;
  }

  getRuntime(): SimulatorRuntime {
    return this.runtime;
  }

  isBusy(): boolean {
    return this.processingLock;
  }

  cancelPendingTurn(): void {
    for (const timer of this.activeTimers) {
      clearTimeout(timer);
    }
    this.activeTimers = [];
    if (this.activeAbortController) {
      this.activeAbortController.abort();
      this.activeAbortController = null;
    }
    this.processingLock = false;
  }

  /**
   * Eksekusi giliran percakapan secara asinkron melalui endpoint server `/api/simulator/conversation`
   * (mendukung model AI OpenAI-compatible maupun fallback berbasis aturan yang tervalidasi).
   */
  async executeServerTurnAsync(params: {
    sessionId: string;
    studentText: string;
    channel?: "chat" | "voice_call";
    callbacks: StagedTurnCallbacks;
    endpointUrl?: string;
    fetchFn?: typeof fetch;
    delayScale?: number;
  }): Promise<TurnExecutionResult | null> {
    const {
      sessionId,
      studentText,
      channel = "chat",
      callbacks,
      endpointUrl = "/api/simulator/conversation",
      fetchFn = fetch,
      delayScale = 1,
    } = params;
    const trimmed = studentText.trim();
    if (!trimmed || this.processingLock) {
      return null;
    }

    const currentSession = this.runtime.getSession(sessionId);
    if (!currentSession || currentSession.status !== "IN_PROGRESS") {
      return null;
    }

    const isVoiceCall = channel === "voice_call";
    const effectiveDelayScale = isVoiceCall ? 0 : delayScale;

    this.processingLock = true;
    const abortController = new AbortController();
    this.activeAbortController = abortController;
    const startedAt = Date.now();

    const optimisticStudentMessage: ChatMessageRecord = {
      id: `${currentSession.sessionId}-msg-${currentSession.allMessages.length + 1}`,
      sender: "student",
      text: trimmed,
      timestamp: new Date().toISOString(),
      nodeId: currentSession.currentNodeId,
      stage: currentSession.currentStage,
      ...(isVoiceCall ? { channel: "voice_call" as const } : {}),
    };

    const optimisticStudentOnlyState = buildStudentAppendedPreviewState(
      currentSession,
      optimisticStudentMessage,
    );

    const initialTypingProfile: ChatTimingProfile = {
      primaryDelayMs: isVoiceCall ? 0 : 1100,
      complexityLevel: "MEDIUM",
      characterLength: 0,
    };

    // 1. Tampilkan pembaruan state seketika & nyalakan status respons
    callbacks.onStudentMessageAppended(optimisticStudentOnlyState);
    callbacks.onTypingStateChange(true, initialTypingProfile);

    try {
      const response = await fetchFn(endpointUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId: currentSession.scenarioId,
          studentMessage: trimmed,
          sessionState: currentSession,
          channel,
        }),
        signal: abortController.signal,
      });

      if (abortController.signal.aborted) {
        return null;
      }

      if (!response.ok) {
        let friendlyError =
          "Pesan belum dapat diproses karena gangguan koneksi sementara. Silakan kirim ulang.";
        try {
          const errBody =
            (await response.json()) as Partial<ServerConversationErrorResponse>;
          if (typeof errBody.error === "string" && errBody.error.trim()) {
            friendlyError = errBody.error;
          }
        } catch {
          // Gunakan pesan ramah default tanpa membocorkan detail teknis
        }
        throw new Error(friendlyError);
      }

      const payload =
        (await response.json()) as Partial<ServerConversationSuccessResponse>;
      if (!payload.ok || !payload.turnResult) {
        throw new Error(
          "Pesan belum dapat diproses sementara. Silakan coba kirim kembali.",
        );
      }

      const turnResult = payload.turnResult;
      if (abortController.signal.aborted) {
        return null;
      }

      // Sinkronkan state server ke runtime lokal agar kontrol sesi (Akhiri/Jeda) selalu konsisten
      this.runtime.syncSession(turnResult.nextState);

      const timingProfile: ChatTimingProfile = turnResult.timingProfile ?? {
        primaryDelayMs: 1050,
        complexityLevel: "MEDIUM",
        characterLength: turnResult.scammerMessage.text.length,
      };

      const elapsedMs = Date.now() - startedAt;
      const isImmediateStartCall =
        turnResult.resolvedCallAction === "START_CALL";
      const targetPrimaryWaitMs = isImmediateStartCall
        ? Math.min(180, Math.round(timingProfile.primaryDelayMs * effectiveDelayScale))
        : Math.max(
            0,
            Math.round(timingProfile.primaryDelayMs * effectiveDelayScale),
          );
      const remainingWaitMs = Math.max(0, targetPrimaryWaitMs - elapsedMs);

      await this.waitWithCancellation(remainingWaitMs, abortController.signal);
      if (abortController.signal.aborted) {
        return null;
      }

      if (
        !isVoiceCall &&
        !isImmediateStartCall &&
        turnResult.followUpScammerMessage &&
        timingProfile.followUpDelayMs
      ) {
        const firstBubbleState = buildFirstBubbleIntermediateState(
          optimisticStudentOnlyState,
          turnResult.scammerMessage,
          turnResult.nextState,
        );
        callbacks.onPrimaryScammerMessageDelivered?.(firstBubbleState);

        const followWaitMs = Math.max(
          0,
          Math.round(timingProfile.followUpDelayMs * effectiveDelayScale),
        );
        await this.waitWithCancellation(followWaitMs, abortController.signal);
        if (abortController.signal.aborted) {
          return null;
        }
      }

      this.processingLock = false;
      this.activeAbortController = null;
      callbacks.onTypingStateChange(false, timingProfile);
      callbacks.onTurnCompleted(turnResult);
      return turnResult;
    } catch (err) {
      if (abortController.signal.aborted) {
        return null;
      }
      this.processingLock = false;
      this.activeAbortController = null;
      callbacks.onTypingStateChange(false, initialTypingProfile);
      const safeError =
        err instanceof Error && err.name !== "AbortError"
          ? err
          : new Error(
              "Pesan belum terkirim karena gangguan koneksi. Silakan coba lagi.",
            );
      callbacks.onError?.(safeError, currentSession);
      return null;
    }
  }

  /**
   * Menjalankan satu giliran percakapan secara lokal/sinkron dengan efek waktu ketik variabel
   * (tetap tersedia untuk unit test deterministik mesin lokal).
   */
  executeStagedTurn(params: {
    sessionId: string;
    studentText: string;
    callbacks: StagedTurnCallbacks;
    delayScale?: number;
  }): TurnExecutionResult | null {
    const { sessionId, studentText, callbacks, delayScale = 1 } = params;
    const trimmed = studentText.trim();
    if (!trimmed || this.processingLock) {
      return null;
    }

    const currentSession = this.runtime.getSession(sessionId);
    if (!currentSession || currentSession.status !== "IN_PROGRESS") {
      return null;
    }

    this.processingLock = true;

    try {
      const turnResult = this.runtime.sendMessage({
        sessionId,
        studentText: trimmed,
      });

      const timingProfile: ChatTimingProfile = turnResult.timingProfile ?? {
        primaryDelayMs: 1100,
        complexityLevel: "MEDIUM",
        characterLength: turnResult.scammerMessage.text.length,
      };

      const optimisticStudentOnlyState = buildStudentAppendedPreviewState(
        currentSession,
        turnResult.studentMessage,
      );
      callbacks.onStudentMessageAppended(optimisticStudentOnlyState);
      callbacks.onTypingStateChange(true, timingProfile);

      const isImmediateStartCall =
        turnResult.resolvedCallAction === "START_CALL";
      const primaryWaitMs = isImmediateStartCall
        ? Math.min(180, Math.max(0, Math.round(timingProfile.primaryDelayMs * delayScale)))
        : Math.max(
            0,
            Math.round(timingProfile.primaryDelayMs * delayScale),
          );

      const primaryTimer = setTimeout(() => {
        if (
          !isImmediateStartCall &&
          turnResult.followUpScammerMessage &&
          timingProfile.followUpDelayMs
        ) {
          const firstBubbleState = buildFirstBubbleIntermediateState(
            optimisticStudentOnlyState,
            turnResult.scammerMessage,
            turnResult.nextState,
          );
          callbacks.onPrimaryScammerMessageDelivered?.(firstBubbleState);

          const followUpWaitMs = Math.max(
            0,
            Math.round(timingProfile.followUpDelayMs * delayScale),
          );
          const followUpTimer = setTimeout(() => {
            this.processingLock = false;
            callbacks.onTypingStateChange(false, timingProfile);
            callbacks.onTurnCompleted(turnResult);
          }, followUpWaitMs);
          this.activeTimers.push(followUpTimer);
        } else {
          this.processingLock = false;
          callbacks.onTypingStateChange(false, timingProfile);
          callbacks.onTurnCompleted(turnResult);
        }
      }, primaryWaitMs);

      this.activeTimers.push(primaryTimer);
      return turnResult;
    } catch (err) {
      this.processingLock = false;
      const errorObj =
        err instanceof Error ? err : new Error("Gagal memproses pesan simulasi.");
      callbacks.onError?.(errorObj);
      return null;
    }
  }

  private waitWithCancellation(
    ms: number,
    signal: AbortSignal,
  ): Promise<void> {
    if (ms <= 0 || signal.aborted) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      const onAbort = () => {
        clearTimeout(timer);
        signal.removeEventListener("abort", onAbort);
        resolve();
      };
      this.activeTimers.push(timer);
      signal.addEventListener("abort", onAbort, { once: true });
    });
  }
}

function buildStudentAppendedPreviewState(
  previousState: SimulatorSessionState,
  studentMessage: ChatMessageRecord,
): SimulatorSessionState {
  return {
    ...previousState,
    studentMessages: [...previousState.studentMessages, studentMessage],
    allMessages: [...previousState.allMessages, studentMessage],
  };
}

function buildFirstBubbleIntermediateState(
  studentAppendedState: SimulatorSessionState,
  firstScammerMessage: ChatMessageRecord,
  finalState: SimulatorSessionState,
): SimulatorSessionState {
  return {
    ...studentAppendedState,
    currentNodeId: finalState.currentNodeId,
    currentStage: finalState.currentStage,
    scammerMessages: [...studentAppendedState.scammerMessages, firstScammerMessage],
    allMessages: [...studentAppendedState.allMessages, firstScammerMessage],
  };
}
