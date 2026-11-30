import type { Metadata } from "next";
import { ArrowRight, BookOpen, ShieldCheck } from "lucide-react";
import { Badge, ButtonLink, PageHeader, SurfaceCard } from "@/components/ui";
import { requireTeacherPageSession } from "@/features/auth/session";
import {
  SCENARIO_REGISTRY,
  isScenarioPlayable,
} from "@/features/simulator/scenarios/registry";

export const metadata: Metadata = {
  title: "Coba Skenario (Guru)",
};

export default async function TeacherPracticeListPage() {
  await requireTeacherPageSession();

  const playableScenarios = SCENARIO_REGISTRY.filter((pkg) =>
    isScenarioPlayable(pkg.scenarioId),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        backHref="/teacher"
        backLabel="Kembali ke Sesi Asesmen"
        title="Coba Skenario sebagai Guru"
        description="Rasakan langsung alur percakapan, bukti forensik, dan Catatan Pelatih dalam Mode Edukasi."
      />

      <div className="flex items-start gap-2.5 rounded-2xl border border-brand/25 bg-brand-soft/65 p-4 text-xs leading-relaxed text-fg sm:text-sm">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
        <p>
          <strong>Terpisah dari data siswa:</strong> percobaan yang Anda lakukan di halaman ini
          berjalan dalam Mode Edukasi dan tidak pernah dihitung ke daftar siswa maupun ekspor CSV.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {playableScenarios.map((pkg) => (
          <SurfaceCard
            key={pkg.scenarioId}
            className="flex flex-col justify-between p-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <Badge tone="signal">{pkg.scenarioId}</Badge>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-brand">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mode Edukasi Guru</span>
                </span>
              </div>
              <h2 className="type-h2 mt-3 text-fg">{pkg.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
                {pkg.description}
              </p>
            </div>

            <div className="mt-5 border-t border-line pt-4">
              <ButtonLink
                href={`/teacher/practice/${pkg.scenarioId}`}
                variant="primary"
                size="md"
                fullWidth
              >
                <span>Buka Simulasi</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </ButtonLink>
            </div>
          </SurfaceCard>
        ))}
      </div>
    </div>
  );
}
