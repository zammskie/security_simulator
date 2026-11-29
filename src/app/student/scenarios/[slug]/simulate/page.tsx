import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ButtonLink, Callout, PageHeader } from "@/components/ui";
import { requireRoleSession } from "@/features/auth/session";
import { readServerVoiceConfig } from "@/features/sim/voice-service";
import { ConversationSimulatorWorkspace } from "@/features/simulator/components";
import {
  isScenarioPlayable,
  resolveScenarioPackage,
} from "@/features/simulator/scenarios/registry";

export const metadata: Metadata = {
  title: "Latihan Chat",
};

export default async function StudentScenarioSimulatePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const { slug } = await params;
  const resolvedSearch = await searchParams;
  const initialMode = resolvedSearch.mode === "exam" ? "exam" : "edu";
  await requireRoleSession("student");

  const pkg = resolveScenarioPackage(slug);
  if (!pkg) {
    notFound();
  }

  const playable = isScenarioPlayable(pkg.scenarioId);

  if (playable) {
    return (
      <ConversationSimulatorWorkspace
        scenarioId={pkg.scenarioId}
        voiceConfigured={readServerVoiceConfig().isConfigured}
        initialMode={initialMode}
        isDevEnvironment={process.env.NODE_ENV === "development"}
      />
    );
  }

  return (
    <div className="space-y-6 px-4 pt-5 pb-20 sm:px-0 md:pt-0">
      <PageHeader
        backHref={`/student/scenarios/${pkg.scenarioId}`}
        backLabel="Kembali ke Briefing"
        title={pkg.title}
        description={pkg.description}
      />

      <Callout
        title="Skenario ini segera hadir"
        tone="warn"
      >
        Saat ini latihan obrolan yang sudah bisa langsung dimainkan adalah{" "}
        <strong>Kurir Kilat Express (Paket APK)</strong>. Skenario ini sedang disiapkan untuk sesi
        berikutnya.
      </Callout>

      <ButtonLink href="/student/scenarios/SC-01/simulate" variant="primary">
        <ArrowLeft className="h-4 w-4" />
        <span>Mainkan Kurir Kilat Express</span>
      </ButtonLink>
    </div>
  );
}
