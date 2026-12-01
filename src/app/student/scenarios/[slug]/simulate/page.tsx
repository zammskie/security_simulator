import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { ButtonLink, Callout, PageHeader, SurfaceCard } from "@/components/ui";
import { StudentAssessmentWorkspace } from "@/features/assessments/student-assessment-workspace";
import { requireRoleSession } from "@/features/auth/session";
import {
  isScenarioPlayable,
  resolveScenarioPackage,
} from "@/features/simulator/scenarios/registry";
import {
  AssessmentHttpError,
  defaultAssessmentStore,
} from "@/lib/services/assessment-store";
import { SimulateRouteClient } from "./simulate-client";

export const metadata: Metadata = {
  title: "Simulasi",
};

export default async function StudentScenarioSimulatePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ mode?: string; sessionId?: string }>;
}) {
  const [{ slug }, resolvedSearch] = await Promise.all([params, searchParams]);
  const user = await requireRoleSession("student");

  const pkg = resolveScenarioPackage(slug);
  if (!pkg) {
    notFound();
  }

  const playable = isScenarioPlayable(pkg.scenarioId);
  // Selalu arahkan panggilan telepon ke /api/simulation/voice terlebih dahulu;
  // bila kunci API dimatikan, server mencatat voice_source="clip" lalu klien jatuh ke klip cadangan.
  const voiceConfigured = true;

  if (!playable) {
    return (
      <div className="space-y-6 px-4 pt-5 pb-20 sm:px-0 md:pt-0">
        <PageHeader
          backHref={`/student/scenarios/${pkg.scenarioId}`}
          backLabel="Kembali ke Briefing"
          title={pkg.title}
          description={pkg.description}
        />

        <Callout title="Skenario ini segera hadir" tone="warn">
          Saat ini latihan obrolan yang sudah bisa langsung dimainkan adalah{" "}
          <strong>Kurir Kilat Express (Paket APK)</strong>. Skenario ini sedang
          disiapkan untuk sesi berikutnya.
        </Callout>

        <ButtonLink href="/student/scenarios/SC-01/simulate" variant="primary">
          <ArrowLeft className="h-4 w-4" />
          <span>Mainkan Kurir Kilat Express</span>
        </ButtonLink>
      </div>
    );
  }

  // Penegakan sisi server: validasi penuh sesi asesmen bila ada parameter mode/sessionId
  let resolvedEntry: ReturnType<
    typeof defaultAssessmentStore.resolveStudentAssessmentEntry
  > | null = null;
  let forbiddenMessage: string | null = null;

  try {
    resolvedEntry = defaultAssessmentStore.resolveStudentAssessmentEntry(user, {
      mode: resolvedSearch.mode,
      sessionId: resolvedSearch.sessionId,
      scenarioId: pkg.scenarioId,
    });
  } catch (err) {
    forbiddenMessage =
      err instanceof AssessmentHttpError
        ? err.message
        : "Akses sesi asesmen ditolak (403).";
  }

  if (forbiddenMessage) {
    return (
      <div
        data-assessment-forbidden="true"
        className="mx-auto max-w-lg py-8"
      >
        <SurfaceCard className="space-y-4 border-2 border-danger-fg/35 p-6">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-danger-fg" />
            <div>
              <p className="text-xs font-bold text-danger-fg">Akses Ditolak (403)</p>
              <h1 className="font-display text-lg font-bold text-fg">
                Sesi Asesmen Tidak Tersedia
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-fg-muted">
                {forbiddenMessage}
              </p>
            </div>
          </div>
          <ButtonLink href="/student/scenarios" variant="primary" size="md">
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Simulasi</span>
          </ButtonLink>
        </SurfaceCard>
      </div>
    );
  }

  if (resolvedEntry && resolvedEntry.kind !== "edu_practice") {
    return (
      <StudentAssessmentWorkspace
        scenarioId={pkg.scenarioId}
        sessionId={resolvedEntry.session.id}
        sessionTitle={resolvedEntry.session.title}
        closesAt={resolvedEntry.session.closesAt}
        initialRuntimeView={
          resolvedEntry.kind === "briefing" ? null : resolvedEntry.runtimeView
        }
        voiceConfigured={voiceConfigured}
      />
    );
  }

  // Tanpa sessionId asesmen: halaman siswa SELALU Mode Edukasi
  return (
    <SimulateRouteClient
      scenarioId={pkg.scenarioId}
      userId={user.id}
      voiceConfigured={voiceConfigured}
      initialMode="edu"
    />
  );
}
