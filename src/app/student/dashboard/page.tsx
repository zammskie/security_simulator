import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getCompletedMaterialIdsFromCookie,
  requireRoleSession,
} from "@/features/auth/session";
import { StudentDashboardView } from "@/features/progress";
import { getServices } from "@/lib/services";

export const metadata: Metadata = {
  title: "Ringkasan Siswa",
};

export default async function StudentDashboardPage() {
  const user = await requireRoleSession("student");
  const extraMaterialIds = await getCompletedMaterialIdsFromCookie();
  const { progress: progressService } = getServices();

  const [progress, assignments] = await Promise.all([
    progressService.getStudentProgress(user.id, extraMaterialIds),
    progressService.getStudentAssignments(user.id, extraMaterialIds),
  ]);

  if (!progress) {
    notFound();
  }

  return <StudentDashboardView progress={progress} assignments={assignments} />;
}
