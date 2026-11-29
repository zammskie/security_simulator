import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getCompletedMaterialIdsFromCookie,
  requireRoleSession,
} from "@/features/auth/session";
import { StudentMaterialsList } from "@/features/materials";
import { getServices } from "@/lib/services";

export const metadata: Metadata = {
  title: "Materi Keamanan Digital",
};

export default async function StudentMaterialsPage() {
  const user = await requireRoleSession("student");
  const extraMaterialIds = await getCompletedMaterialIdsFromCookie();
  const { progress: progressService } = getServices();
  const progress = await progressService.getStudentProgress(user.id, extraMaterialIds);

  if (!progress) {
    notFound();
  }

  return (
    <StudentMaterialsList
      items={progress.materials}
      materialPointsTotal={progress.materialPointsTotal ?? 0}
    />
  );
}
