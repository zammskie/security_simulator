import Link from "next/link";
import { ChevronRight, ClipboardList } from "lucide-react";
import { cn } from "../../lib/cn";
import { formatClosesLabel } from "./dashboard-format";
import type { DashboardTaskRow } from "./build-dashboard-model";

const STATUS_TONE: Record<DashboardTaskRow["status"], string> = {
  not_started: "bg-accent-soft text-warn-fg",
  in_progress: "bg-brand-soft text-brand",
  submitted: "bg-safe-soft text-safe",
  closed: "bg-surface-2 text-fg-muted",
};

/** Daftar "Tugas dari guru". Tidak dirender bila kelas siswa tidak punya sesi. */
export function DashboardTeacherTasks({
  tasks,
  nowIso,
}: {
  tasks: DashboardTaskRow[];
  nowIso: string;
}) {
  if (tasks.length === 0) return null;

  return (
    <section
      aria-labelledby="dash-tasks-heading"
      data-dashboard-tasks="true"
      className="rounded-2xl border border-line bg-surface p-4 sm:p-5"
    >
      <h2
        id="dash-tasks-heading"
        className="flex items-center gap-2 font-display text-lg font-bold text-fg"
      >
        <ClipboardList className="h-5 w-5 text-brand" aria-hidden="true" />
        Tugas dari guru
      </h2>
      <ul className="mt-3 divide-y divide-line">
        {tasks.map((task) => (
          <li key={task.sessionId}>
            <Link
              href={task.href}
              className="flex min-h-14 items-center gap-3 py-3 hover:text-brand"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-fg">{task.title}</p>
                <p className="num-tabular mt-0.5 text-sm text-fg-muted">
                  {formatClosesLabel(task.closesAt, nowIso)}
                </p>
              </div>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2.5 py-1 text-xs font-bold",
                  STATUS_TONE[task.status],
                )}
              >
                {task.statusLabel}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
