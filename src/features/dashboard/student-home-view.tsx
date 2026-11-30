import { DetectiveLevelBanner } from "../progress/detective-level-card";
import type { StudentProgress } from "../../types";
import type { DashboardModel } from "./build-dashboard-model";
import { DashboardRecentHistory } from "./dashboard-history";
import { DashboardStatRow } from "./dashboard-stats";
import { DashboardTeacherTasks } from "./dashboard-tasks";
import { NewStudentStartCard } from "./new-student-start-card";
import { NextStepCard } from "./next-step-card";

/**
 * Beranda siswa: menjawab "apa yang harus kulakukan sekarang dan sudah sampai mana aku".
 * Bukan katalog skenario (katalog skenario dan panel detail berada di halaman Simulasi).
 */
export function StudentHomeView({
  progress,
  model,
  className = "X BC 1",
  nowIso = new Date().toISOString(),
}: {
  progress: StudentProgress;
  model: DashboardModel;
  className?: string;
  nowIso?: string;
}) {
  return (
    <div data-student-home="true" className="space-y-5">
      <header>
        <h1 className="type-h1 text-fg">Halo, {progress.student.nickname}</h1>
        <p className="mt-0.5 text-sm font-medium text-fg-muted">
          Kelas {className} · NIS {progress.student.nis}
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 space-y-5 lg:col-span-7">
          <NextStepCard step={model.nextStep} nowIso={nowIso} />
          {model.startHereGuide && (
            <NewStudentStartCard guide={model.startHereGuide} />
          )}
          <DashboardTeacherTasks tasks={model.tasks} nowIso={nowIso} />
        </div>

        <aside className="min-w-0 space-y-5 lg:col-span-5">
          <DetectiveLevelBanner progress={progress} />
          <DashboardStatRow stats={model.stats} />
          <DashboardRecentHistory rows={model.history} />
        </aside>
      </div>
    </div>
  );
}
