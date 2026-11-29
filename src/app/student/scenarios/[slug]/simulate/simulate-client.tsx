"use client";

import { useRouter } from "next/navigation";
import type { SimMode } from "@/features/sim/score";
import { ConversationSimulatorWorkspace } from "@/features/simulator/components";
import type { ScenarioId } from "@/features/simulator/engine/types";

export function SimulateRouteClient({
  scenarioId,
  voiceConfigured,
  initialMode,
  isDevEnvironment,
}: {
  scenarioId: ScenarioId;
  voiceConfigured: boolean;
  initialMode: SimMode;
  isDevEnvironment: boolean;
}) {
  const router = useRouter();

  return (
    <ConversationSimulatorWorkspace
      scenarioId={scenarioId}
      voiceConfigured={voiceConfigured}
      initialMode={initialMode}
      isDevEnvironment={isDevEnvironment}
      onNavigateBack={() => router.push("/student/scenarios")}
    />
  );
}
