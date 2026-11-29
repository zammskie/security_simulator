import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getCompletedMaterialIdsFromCookie,
  requireRoleSession,
} from "@/features/auth/session";
import { StudentProgressView } from "@/features/progress";
import { getServices } from "@/lib/services";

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

  return <StudentProgressView progress={progress} />;
}
