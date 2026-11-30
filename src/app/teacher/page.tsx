import type { Metadata } from "next";
import { requireTeacherPageSession } from "@/features/auth/session";
import { TeacherSessionsDashboard } from "@/features/teacher/teacher-sessions-dashboard";
import { defaultAssessmentStore } from "@/lib/services/assessment-store";

export const metadata: Metadata = {
  title: "Dasbor Guru — Sesi Asesmen",
};

export default async function TeacherHomePage() {
  const teacher = await requireTeacherPageSession();
  const sessions = defaultAssessmentStore.listSessionsForTeacher(teacher);

  return <TeacherSessionsDashboard sessions={sessions} />;
}
