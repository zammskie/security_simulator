import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getCompletedMaterialIdsFromCookie,
  requireRoleSession,
} from "@/features/auth/session";
import { StudentProgressView } from "@/features/progress";
import { getServices } from "@/lib/services";
import { defaultAssessmentStore } from "@/lib/services/assessment-store";

export const metadata: Metadata = {
  title: "Progres & Riwayat Interaksi",
};

export default async function StudentProgressPage() {
  const user = await requireRoleSession("student");
  const extraMaterialIds = await getCompletedMaterialIdsFromCookie();
  const { progress: progressService } = getServices();
  const progress = await progressService.getStudentProgress(user.id, extraMaterialIds);

  if (!progress) {
    notFound();
  }

  const assessmentHistory = defaultAssessmentStore.listStudentAssessmentHistory(user);

  return (
    <StudentProgressView
      progress={progress}
      assessmentHistory={assessmentHistory}
    />
  );
}
