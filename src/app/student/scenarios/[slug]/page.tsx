import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getCompletedMaterialIdsFromCookie,
  requireRoleSession,
} from "@/features/auth/session";
import { StudentScenarioBriefing } from "@/features/scenarios";
import { getServices } from "@/lib/services";

export const metadata: Metadata = {
  title: "Detail & Briefing Skenario",
};

export default async function StudentScenarioBriefingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await requireRoleSession("student");
  const extraMaterialIds = await getCompletedMaterialIdsFromCookie();
  const { scenarios, progress } = getServices();

  const [briefing, studentProgress] = await Promise.all([
    scenarios.getBriefingBySlug(slug),
    progress.getStudentProgress(user.id, extraMaterialIds),
  ]);

  if (!briefing) {
    notFound();
  }

  const attempts =
    studentProgress?.attempts.filter((a) => a.scenario.id === briefing.id) ?? [];

  return <StudentScenarioBriefing briefing={briefing} attempts={attempts} />;
}
