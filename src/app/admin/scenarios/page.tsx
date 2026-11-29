import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { AdminScenariosCatalog } from "@/features/scenarios";
import { getServices } from "@/lib/services";
import type { ScenarioClassStat } from "@/types";

export const metadata: Metadata = {
  title: "Cetak Biru Skenario (Admin)",
};

export default async function AdminScenariosPage() {
  const { scenarios, progress } = getServices();
  const [allScenarios, overview] = await Promise.all([
    scenarios.listAll(),
    progress.getClassOverview(),
  ]);

  const statsByScenarioId: Record<string, ScenarioClassStat> = {};
  for (const stat of overview.scenarioStats) {
    statsByScenarioId[stat.scenario.id] = stat;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ARSITEKTUR SIMULASI · 8 KASUS"
        title="Cetak Biru Skenario"
        description="Tinjau tahapan percakapan (stages), elemen klik Evidence Inspector, aturan ending adaptif, serta distribusi hasil kelas."
      />
      <AdminScenariosCatalog
        scenarios={allScenarios}
        statsByScenarioId={statsByScenarioId}
        studentCount={overview.studentCount}
      />
    </div>
  );
}
