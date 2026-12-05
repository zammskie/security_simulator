"use client";

import { useCallback, useEffect, useRef } from "react";
import type { ApkTrapStage } from "../../sim/apk-trap";
import type { AICallAction } from "../engine/call-action-policy";
import type { ScenarioId } from "../engine/types";
import type { StudentConversationSessionView } from "../runtime/student-conversation-http";
import type {
  ApkStep,
  ScreenContextEvent,
  ScreenSurface,
} from "../screen-context/screen-context-schema";
import {
  type ScreenEventClientQueue,
  createScreenEventClientQueue,
} from "../screen-context/screen-event-client-queue";
import type { SanitizedStudentAssessmentRuntimeView } from "../../../types";

export interface UseScreenContextSyncParams {
  mode: "edu" | "exam";
  scenarioId: ScenarioId;
  sessionId: string | null;
  isSessionActive: boolean;
  isCallLive: boolean;
  activeScreen: ScreenSurface;
  apkStage: ApkTrapStage;
  guidedApkStep?: ApkStep | null;
  onProactiveOfferReceived?: (payload: {
    callAction: AICallAction;
    sessionView?: StudentConversationSessionView;
    runtimeView?: SanitizedStudentAssessmentRuntimeView;
  }) => void;
}

function mapApkStageToStep(stage: ApkTrapStage): ApkStep | null {
  switch (stage) {
    case "STAGE_1_LOADING_LURE":
      return "opened";
    case "STAGE_2_PERMISSIONS":
      return "permission_prompt";
    case "STAGE_3_DISCLOSURE":
      return "installed";
    default:
      return null;
  }
}

export function useScreenContextSync(params: UseScreenContextSyncParams) {
  const {
    mode,
    scenarioId,
    sessionId,
    isSessionActive,
    isCallLive,
    activeScreen,
    apkStage,
    guidedApkStep = null,
    onProactiveOfferReceived,
  } = params;

  const queueRef = useRef<ScreenEventClientQueue | null>(null);
  const latestParamsRef = useRef(params);
  const prevScreenRef = useRef<ScreenSurface>("chat");
  const prevApkStageRef = useRef<ApkTrapStage>("CLOSED");
  const prevGuidedApkStepRef = useRef<ApkStep | null>(null);
  const idleSecondsRef = useRef(0);

  useEffect(() => {
    latestParamsRef.current = params;
  });

  useEffect(() => {
    const queue = createScreenEventClientQueue({
      sendBatch: async (events) => {
        const curr = latestParamsRef.current;
        if (!curr.sessionId || !curr.isSessionActive || events.length === 0) {
          return;
        }
        try {
          const res = await fetch("/api/simulator/screen-event", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode: curr.mode,
              scenarioId: curr.scenarioId,
              sessionId: curr.sessionId,
              events,
            }),
          });
          if (!res.ok) return;
          const data = (await res.json()) as {
            ok?: boolean;
            callAction?: AICallAction;
            sessionView?: StudentConversationSessionView;
            runtimeView?: SanitizedStudentAssessmentRuntimeView;
          };
          if (data.ok && data.callAction === "OFFER_CALL") {
            curr.onProactiveOfferReceived?.({
              callAction: data.callAction,
              sessionView: data.sessionView,
              runtimeView: data.runtimeView,
            });
          }
        } catch {
          // Abaikan gangguan jaringan ringan pada telemetri layar
        }
      },
    });
    queueRef.current = queue;
    return () => {
      queue.dispose();
      queueRef.current = null;
    };
  }, [sessionId, mode, scenarioId]);

  const enqueueSafeEvent = useCallback(
    (
      event: Omit<ScreenContextEvent, "clientTsMs">,
      opts?: { flushEligible?: boolean },
    ) => {
      if (!latestParamsRef.current.isSessionActive) return;
      idleSecondsRef.current = 0;
      queueRef.current?.enqueue(
        {
          ...event,
          clientTsMs: Date.now(),
        },
        {
          flushEligible:
            opts?.flushEligible ?? latestParamsRef.current.isCallLive,
        },
      );
    },
    [],
  );

  // Kirim screen_enter saat layar simulasi berpindah
  useEffect(() => {
    if (!isSessionActive) return;
    if (prevScreenRef.current !== activeScreen) {
      prevScreenRef.current = activeScreen;
      idleSecondsRef.current = 0;
      enqueueSafeEvent(
        { type: "screen_enter", screen: activeScreen },
        { flushEligible: isCallLive },
      );
    }
  }, [activeScreen, isSessionActive, isCallLive, enqueueSafeEvent]);

  // Kirim apk_step saat tahap layar APK (atau sub-langkah bertahap SC-01) berubah
  useEffect(() => {
    if (!isSessionActive) return;
    if (guidedApkStep) {
      if (prevGuidedApkStepRef.current !== guidedApkStep) {
        prevGuidedApkStepRef.current = guidedApkStep;
        enqueueSafeEvent(
          { type: "apk_step", screen: "apk_install", apkStep: guidedApkStep },
          {
            flushEligible:
              isCallLive ||
              guidedApkStep === "installed" ||
              guidedApkStep === "app_opened",
          },
        );
      }
      return;
    }
    prevGuidedApkStepRef.current = null;
    if (prevApkStageRef.current !== apkStage) {
      prevApkStageRef.current = apkStage;
      const step = mapApkStageToStep(apkStage);
      if (step) {
        enqueueSafeEvent(
          { type: "apk_step", screen: "apk_install", apkStep: step },
          { flushEligible: isCallLive },
        );
      }
    }
  }, [apkStage, guidedApkStep, isSessionActive, isCallLive, enqueueSafeEvent]);

  // Pantau diam >= 20 detik di layar formulir atau layar instal APK (Bagian C)
  useEffect(() => {
    if (!isSessionActive || activeScreen === "chat") {
      idleSecondsRef.current = 0;
      return undefined;
    }
    const tick = setInterval(() => {
      idleSecondsRef.current += 5;
      if (idleSecondsRef.current >= 20) {
        queueRef.current?.enqueue(
          {
            type: "idle_tick",
            screen: activeScreen,
            idleSeconds: idleSecondsRef.current,
            clientTsMs: Date.now(),
          },
          { flushEligible: true },
        );
      }
    }, 5000);
    return () => clearInterval(tick);
  }, [isSessionActive, activeScreen]);

  const recordApkRefused = useCallback(() => {
    enqueueSafeEvent(
      { type: "apk_step", screen: "apk_install", apkStep: "refused" },
      { flushEligible: latestParamsRef.current.isCallLive },
    );
  }, [enqueueSafeEvent]);

  const recordApkAppOpened = useCallback(() => {
    enqueueSafeEvent(
      { type: "apk_step", screen: "apk_install", apkStep: "app_opened" },
      { flushEligible: true },
    );
  }, [enqueueSafeEvent]);

  const requestFakeUiHelp = useCallback(() => {
    const screen = latestParamsRef.current.activeScreen;
    enqueueSafeEvent(
      {
        type: "help_requested",
        screen: screen === "chat" ? "apk_install" : screen,
      },
      { flushEligible: true },
    );
  }, [enqueueSafeEvent]);

  const drainForTurn = useCallback((): ScreenContextEvent[] => {
    return queueRef.current?.drainForTurn() ?? [];
  }, []);

  void onProactiveOfferReceived;

  return {
    enqueueSafeEvent,
    recordApkRefused,
    recordApkAppOpened,
    requestFakeUiHelp,
    drainForTurn,
  };
}
