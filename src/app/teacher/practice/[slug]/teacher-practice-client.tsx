"use client";

import { useRouter } from "next/navigation";
import { ConversationSimulatorWorkspace } from "@/features/simulator/components";
import type { ScenarioId } from "@/features/simulator/engine/types";

export function TeacherPracticeClient({
  scenarioId,
  voiceConfigured,
}: {
  scenarioId: ScenarioId;
  voiceConfigured: boolean;
}) {
  const router = useRouter();
  return (
    <ConversationSimulatorWorkspace
      scenarioId={scenarioId}
      voiceConfigured={voiceConfigured}
      initialMode="edu"
      isDevEnvironment={false}
      onNavigateBack={() => router.push("/teacher/practice")}
    />
  );
}
