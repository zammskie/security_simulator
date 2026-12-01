import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireTeacherPageSession } from "@/features/auth/session";
import { readServerVoiceConfig } from "@/features/sim/voice-service";
import {
  isScenarioPlayable,
  resolveScenarioPackage,
} from "@/features/simulator/scenarios/registry";
import { TeacherPracticeClient } from "./teacher-practice-client";

export const metadata: Metadata = {
  title: "Ruang Coba Skenario (Guru)",
};

export default async function TeacherPracticeScenarioPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const teacher = await requireTeacherPageSession();
  const { slug } = await params;

  const pkg = resolveScenarioPackage(slug);
  if (!pkg || !isScenarioPlayable(pkg.scenarioId)) {
    notFound();
  }

  return (
    <TeacherPracticeClient
      scenarioId={pkg.scenarioId}
      userId={teacher.id}
      voiceConfigured={readServerVoiceConfig().isConfigured}
    />
  );
}
