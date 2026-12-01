"use client";

import { useRouter } from "next/navigation";
import type { SimMode } from "@/features/sim/score";
import { ConversationSimulatorWorkspace } from "@/features/simulator/components";
import type { ScenarioId } from "@/features/simulator/engine/types";

export function SimulateRouteClient({
  scenarioId,
  userId,
  voiceConfigured,
  initialMode,
}: {
  scenarioId: ScenarioId;
  userId: string;
  voiceConfigured: boolean;
  initialMode: SimMode;
}) {
  const router = useRouter();

  return (
    <ConversationSimulatorWorkspace
      scenarioId={scenarioId}
      userId={userId}
      voiceConfigured={voiceConfigured}
      initialMode={initialMode}
      onNavigateBack={() => router.push("/student/scenarios")}
    />
  );
}
