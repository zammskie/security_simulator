import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { ButtonLink, SurfaceCard } from "@/components/ui";
import { requireTeacherPageSession } from "@/features/auth/session";
import { AssessmentSessionMonitorWithRouter } from "@/features/teacher/assessment-session-monitor";
import {
  AssessmentHttpError,
  defaultAssessmentStore,
} from "@/lib/services/assessment-store";

export const metadata: Metadata = {
  title: "Pantau & Nilai Sesi Asesmen",
};

export default async function TeacherAssessmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const teacher = await requireTeacherPageSession();
  const { id } = await params;

  let monitor: ReturnType<typeof defaultAssessmentStore.getTeacherSessionMonitor> | null =
    null;
  let errorStatus = 0;
  let errorMessage = "";

  try {
    monitor = defaultAssessmentStore.getTeacherSessionMonitor(teacher, id);
  } catch (err) {
    if (err instanceof AssessmentHttpError) {
      errorStatus = err.status;
      errorMessage = err.message;
    } else {
      errorStatus = 500;
      errorMessage = "Gagal memuat sesi asesmen.";
    }
  }

  if (errorStatus === 404) {
    notFound();
  }

  if (!monitor) {
    return (
      <div className="mx-auto max-w-lg py-8">
        <SurfaceCard className="space-y-4 border-2 border-danger-fg/35 p-6">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-danger-fg" />
            <div>
              <p className="text-xs font-bold text-danger-fg">
                Akses Ditolak ({errorStatus || 403})
              </p>
              <h1 className="font-display text-lg font-bold text-fg">
                Sesi Tidak Dapat Diakses
              </h1>
              <p className="mt-1 text-sm text-fg-muted">{errorMessage}</p>
            </div>
          </div>
          <ButtonLink href="/teacher" variant="primary" size="md">
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Daftar Sesi</span>
          </ButtonLink>
        </SurfaceCard>
      </div>
    );
  }

  return <AssessmentSessionMonitorWithRouter initialMonitor={monitor} />;
}
