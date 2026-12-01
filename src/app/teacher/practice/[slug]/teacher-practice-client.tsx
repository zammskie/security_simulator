"use client";

import { useRouter } from "next/navigation";
import { ConversationSimulatorWorkspace } from "@/features/simulator/components";
import type { ScenarioId } from "@/features/simulator/engine/types";

export function TeacherPracticeClient({
  scenarioId,
  userId,
  voiceConfigured,
}: {
  scenarioId: ScenarioId;
  userId: string;
  voiceConfigured: boolean;
}) {
  const router = useRouter();
  return (
    <ConversationSimulatorWorkspace
      scenarioId={scenarioId}
      userId={userId}
      voiceConfigured={voiceConfigured}
      initialMode="edu"
      onNavigateBack={() => router.push("/teacher/practice")}
    />
  );
}
