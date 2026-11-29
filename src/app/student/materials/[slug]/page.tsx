import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getCompletedMaterialIdsFromCookie,
  requireRoleSession,
} from "@/features/auth/session";
import { StudentMaterialReader } from "@/features/materials";
import { getServices } from "@/lib/services";

export const metadata: Metadata = {
  title: "Baca Materi",
};

export default async function StudentMaterialDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await requireRoleSession("student");
  const extraMaterialIds = await getCompletedMaterialIdsFromCookie();
  const { materials, scenarios, progress } = getServices();

  const [material, allScenarios, studentProgress] = await Promise.all([
    materials.getBySlug(slug),
    scenarios.listAll(),
    progress.getStudentProgress(user.id, extraMaterialIds),
  ]);

  if (!material) {
    notFound();
  }

  const readAt = studentProgress?.materials.find((m) => m.material.id === material.id)?.readAt;
  const relatedScenarios = allScenarios.filter((s) =>
    material.relatedScenarioIds.includes(s.id),
  );

  return (
    <StudentMaterialReader
      material={material}
      readAt={readAt}
      relatedScenarios={relatedScenarios}
    />
  );
}
