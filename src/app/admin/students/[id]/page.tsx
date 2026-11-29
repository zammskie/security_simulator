import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminStudentDetail } from "@/features/students";
import { getServices } from "@/lib/services";

export const metadata: Metadata = {
  title: "Detail Progres Siswa",
};

export default async function AdminStudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { progress: progressService } = getServices();
  const progress = await progressService.getStudentProgress(id);

  if (!progress) {
    notFound();
  }

  return <AdminStudentDetail progress={progress} />;
}
