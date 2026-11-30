import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getCompletedMaterialIdsFromCookie,
  requireRoleSession,
} from "@/features/auth/session";
import { StudentHomeView, buildDashboardModel } from "@/features/dashboard";
import { getServices } from "@/lib/services";
import { defaultAssessmentStore } from "@/lib/services/assessment-store";
import { defaultEduAttemptStore } from "@/lib/services/edu-attempt-store";

export const metadata: Metadata = {
  title: "Beranda",
};

export default async function StudentDashboardPage() {
  const user = await requireRoleSession("student");
  const extraMaterialIds = await getCompletedMaterialIdsFromCookie();
  const { progress: progressService } = getServices();
  const nowIso = new Date().toISOString();

  const progress = await progressService.getStudentProgress(user.id, extraMaterialIds);
  if (!progress) {
    notFound();
  }

  const model = buildDashboardModel({
    progress,
    eduAttempts: defaultEduAttemptStore.listForUser(user.id, nowIso),
    taskOverview: defaultAssessmentStore.listTaskOverviewForStudent(user, nowIso),
    assessmentHistory: defaultAssessmentStore.listStudentAssessmentHistory(user, nowIso),
  });

  return (
    <StudentHomeView
      progress={progress}
      model={model}
      className={user.className ?? "X BC 1"}
      nowIso={nowIso}
    />
  );
}
