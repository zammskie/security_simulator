import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { StudentTeacherTasksSection } from "@/features/assessments/student-teacher-tasks-section";
import {
  getCompletedMaterialIdsFromCookie,
  requireRoleSession,
} from "@/features/auth/session";
import { StudentScenariosCatalog } from "@/features/scenarios";
import { getServices } from "@/lib/services";
import { defaultAssessmentStore } from "@/lib/services/assessment-store";

export const metadata: Metadata = {
  title: "Kotak Masuk Latihan",
};

export default async function StudentScenariosPage() {
  const user = await requireRoleSession("student");
  const extraMaterialIds = await getCompletedMaterialIdsFromCookie();
  const { progress: progressService } = getServices();
  const progress = await progressService.getStudentProgress(user.id, extraMaterialIds);

  if (!progress) {
    notFound();
  }

  const activeTeacherTasks = defaultAssessmentStore.listActiveTasksForStudent(user);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kotak Masuk Latihan"
        description="Pilih pesan masuk dari pengirim tak dikenal dan uji caramu merespons tanpa terjebak."
      />
      <StudentScenariosCatalog items={progress.scenarios} />
      <StudentTeacherTasksSection tasks={activeTeacherTasks} />
    </div>
  );
}
