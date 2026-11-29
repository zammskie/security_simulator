import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminScenarioBlueprint } from "@/features/scenarios";
import { getServices } from "@/lib/services";

export const metadata: Metadata = {
  title: "Detail Cetak Biru Skenario",
};

export default async function AdminScenarioDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { scenarios, progress } = getServices();

  const [scenario, overview] = await Promise.all([
    scenarios.getBlueprintBySlug(slug),
    progress.getClassOverview(),
  ]);

  if (!scenario) {
    notFound();
  }

  const stat = overview.scenarioStats.find((s) => s.scenario.id === scenario.id);

  return (
    <AdminScenarioBlueprint
      scenario={scenario}
      stat={stat}
      studentCount={overview.studentCount}
    />
  );
}
