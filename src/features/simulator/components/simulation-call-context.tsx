"use client";

import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { getCallAudioSingleton } from "../../sim/call-audio";

export type GlobalCallUiStatus =
  | "IDLE"
  | "RINGING"
  | "ACTIVE_FULL"
  | "ACTIVE_MINI"
  | "ENDED";

export type ActiveSimScreenId = "chat" | "apk_install" | "form";

export const SCREEN_INTERACTION_PAUSE_WINDOW_MS = 8000;

export interface LiveMiniCallSnapshot {
  callerName: string;
  elapsedCallSeconds: number;
  syncedVisibleText: string;
  isWaitingAudioStart: boolean;
  isScammerResponding: boolean;
  isSubmittingReply: boolean;
  secondsLeft: number;
  timerActive: boolean;
  isTimerPausedByScreen: boolean;
  isListeningMic: boolean;
  liveMicTranscript: string;
  micErrorNote: string | null;
  onToggleMicSpeak: () => void;
  onExpand: () => void;
  onHangup: () => void;
}

export interface SimulationCallContextValue {
  callStatus: GlobalCallUiStatus;
  setCallStatus: (next: GlobalCallUiStatus) => void;
  activeScreen: ActiveSimScreenId;
  setActiveScreen: (next: ActiveSimScreenId) => void;
  miniSnapshot: LiveMiniCallSnapshot | null;
  setMiniSnapshot: (snap: LiveMiniCallSnapshot | null) => void;
  isUserRecentlyActive: boolean;
  recordScreenInteraction: () => void;
  minimizeCall: () => void;
  expandCall: () => void;
  resetCallUiState: () => void;
}

const NOOP = () => {};

const FALLBACK_CONTEXT_VALUE: SimulationCallContextValue = {
  callStatus: "IDLE",
  setCallStatus: NOOP,
  activeScreen: "chat",
  setActiveScreen: NOOP,
  miniSnapshot: null,
  setMiniSnapshot: NOOP,
  isUserRecentlyActive: false,
  recordScreenInteraction: NOOP,
  minimizeCall: NOOP,
  expandCall: NOOP,
  resetCallUiState: NOOP,
};

const SimulationCallContext = createContext<SimulationCallContextValue>(
  FALLBACK_CONTEXT_VALUE,
);

export function isInteractionWithinPauseWindow(
  lastInteractionAtMs: number,
  nowMs: number,
  windowMs = SCREEN_INTERACTION_PAUSE_WINDOW_MS,
): boolean {
  if (lastInteractionAtMs <= 0) return false;
  return nowMs - lastInteractionAtMs < windowMs;
}

export function SimulationCallRootProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [callStatus, setCallStatusState] =
    useState<GlobalCallUiStatus>("IDLE");
  const [activeScreen, setActiveScreen] =
    useState<ActiveSimScreenId>("chat");
  const [miniSnapshot, setMiniSnapshot] =
    useState<LiveMiniCallSnapshot | null>(null);
  const [isUserRecentlyActive, setIsUserRecentlyActive] = useState(false);

  const lastInteractionAtRef = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const recordScreenInteraction = useCallback(() => {
    lastInteractionAtRef.current = Date.now();
    setIsUserRecentlyActive(true);
  }, []);

  const setCallStatus = useCallback((next: GlobalCallUiStatus) => {
    setCallStatusState(next);
    if (next === "IDLE" || next === "ENDED") {
      setMiniSnapshot(null);
      setIsUserRecentlyActive(false);
    }
  }, []);

  const minimizeCall = useCallback(() => {
    setCallStatusState((curr) =>
      curr === "ACTIVE_FULL" ? "ACTIVE_MINI" : curr,
    );
  }, []);

  const expandCall = useCallback(() => {
    setCallStatusState((curr) =>
      curr === "ACTIVE_MINI" ? "ACTIVE_FULL" : curr,
    );
  }, []);

  const resetCallUiState = useCallback(() => {
    setCallStatusState("IDLE");
    setMiniSnapshot(null);
    setActiveScreen("chat");
    setIsUserRecentlyActive(false);
  }, []);

  // Pantau interaksi layar aktif (jeda timer 20 detik saat siswa berinteraksi dalam 8 detik terakhir)
  useEffect(() => {
    const isCallLive =
      callStatus === "ACTIVE_FULL" || callStatus === "ACTIVE_MINI";
    if (!isCallLive) return undefined;

    const el = containerRef.current ?? document;
    const onInteract = () => {
      lastInteractionAtRef.current = Date.now();
      setIsUserRecentlyActive(true);
    };

    const events: ReadonlyArray<keyof HTMLElementEventMap> = [
      "pointerdown",
      "keydown",
      "input",
      "change",
      "focusin",
    ];
    for (const ev of events) {
      el.addEventListener(ev, onInteract, { passive: true });
    }

    const tick = setInterval(() => {
      const recent = isInteractionWithinPauseWindow(
        lastInteractionAtRef.current,
        Date.now(),
      );
      setIsUserRecentlyActive(recent);
    }, 1000);

    return () => {
      for (const ev of events) {
        el.removeEventListener(ev, onInteract);
      }
      clearInterval(tick);
    };
  }, [callStatus]);

  // Pastikan panggilan berakhir bersih saat meninggalkan rute simulasi (tanpa panggilan hantu)
  useEffect(() => {
    return () => {
      getCallAudioSingleton().hangup();
    };
  }, []);

  const value = useMemo<SimulationCallContextValue>(
    () => ({
      callStatus,
      setCallStatus,
      activeScreen,
      setActiveScreen,
      miniSnapshot,
      setMiniSnapshot,
      isUserRecentlyActive,
      recordScreenInteraction,
      minimizeCall,
      expandCall,
      resetCallUiState,
    }),
    [
      callStatus,
      setCallStatus,
      activeScreen,
      miniSnapshot,
      isUserRecentlyActive,
      recordScreenInteraction,
      minimizeCall,
      expandCall,
      resetCallUiState,
    ],
  );

  return (
    <SimulationCallContext.Provider value={value}>
      <div
        ref={containerRef}
        data-sim-call-root="true"
        data-global-call-status={callStatus}
        data-active-sim-screen={activeScreen}
        className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden"
      >
        {children}
      </div>
    </SimulationCallContext.Provider>
  );
}

export function useSimulationCallContext(): SimulationCallContextValue {
  return useContext(SimulationCallContext);
}
