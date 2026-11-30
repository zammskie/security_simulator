import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Circle,
} from "lucide-react";
import { ButtonLink, SurfaceCard } from "../../components/ui";
import { HalfCircleStatusIcon } from "../materials/material-topic-theme";
import { formatTime } from "../../lib/format";
import type {
  AssessmentSessionLabel,
  StudentTaskAttemptStatus,
  StudentTeacherTaskItem,
} from "../../types";

const LABEL_DISPLAY: Record<AssessmentSessionLabel, string> = {
  pretest: "Pretest",
  posttest: "Posttest",
  "latihan nilai": "Latihan nilai",
};

export function formatDeadlineDotClock(iso: string): string {
  return formatTime(iso).replace(/\s*WIB$/i, "").replace(":", ".");
}

function TaskStatusIndicator({ status }: { status: StudentTaskAttemptStatus }) {
  if (status === "submitted") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-safe">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Sudah dikirim</span>
      </span>
    );
  }
  if (status === "in_progress") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand">
        <HalfCircleStatusIcon className="h-3.5 w-3.5 shrink-0" />
        <span>Sedang dikerjakan</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted">
      <Circle className="h-3.5 w-3.5 shrink-0 text-fg-subtle" aria-hidden="true" />
      <span>Belum dikerjakan</span>
    </span>
  );
}

export function StudentTeacherTasksSection({
  tasks,
}: {
  tasks: StudentTeacherTaskItem[];
}) {
  if (tasks.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="teacher-tasks-heading"
      data-teacher-tasks-section="true"
      className="space-y-3.5 pt-2"
    >
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0E1330] text-[#F7C02B]"
        >
          <ClipboardList className="h-4 w-4" />
        </span>
        <div>
          <h2
            id="teacher-tasks-heading"
            className="font-display text-lg font-bold text-fg sm:text-xl"
          >
            Tugas dari guru
          </h2>
          <p className="text-xs text-fg-muted">
            Sesi yang sedang dibuka gurumu untuk kelasmu. Hanya dapat dikerjakan satu kali.
          </p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {tasks.map((task) => {
          const deadlineLabel = `Ditutup ${formatDeadlineDotClock(task.closesAt)}`;
          const sessionHref = `/student/scenarios/${task.scenarioId}/simulate?sessionId=${encodeURIComponent(task.sessionId)}`;

          return (
            <SurfaceCard
              key={task.sessionId}
              data-teacher-task-card={task.sessionId}
              className="flex flex-col justify-between border-2 border-[#0E1330]/15 bg-surface p-4 sm:p-5 dark:border-line-strong"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {task.label && (
                      <span className="rounded-md bg-accent-soft px-2 py-0.5 text-[11px] font-bold text-warn-fg">
                        {LABEL_DISPLAY[task.label]}
                      </span>
                    )}
                    <span className="rounded-md border border-line bg-canvas px-2 py-0.5 text-xs font-medium text-fg-muted">
                      {task.neutralScenarioName}
                    </span>
                  </div>

                  <span className="num-tabular inline-flex items-center gap-1 text-xs font-semibold text-warn-fg">
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{deadlineLabel}</span>
                  </span>
                </div>

                <h3 className="type-h2 mt-3 text-fg">{task.title}</h3>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5">
                <TaskStatusIndicator status={task.attemptStatus} />

                {task.attemptStatus === "not_started" && (
                  <ButtonLink
                    href={sessionHref}
                    variant="primary"
                    size="md"
                    className="min-h-11 rounded-xl px-4 text-xs sm:text-sm"
                  >
                    <span>Mulai</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </ButtonLink>
                )}

                {task.attemptStatus === "in_progress" && (
                  <ButtonLink
                    href={sessionHref}
                    variant="primary"
                    size="md"
                    className="min-h-11 rounded-xl px-4 text-xs sm:text-sm"
                  >
                    <span>Lanjutkan</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </ButtonLink>
                )}

                {task.attemptStatus === "submitted" && (
                  <ButtonLink
                    href="/student/progress"
                    variant="secondary"
                    size="md"
                    className="min-h-11 rounded-xl px-4 text-xs sm:text-sm"
                  >
                    <span>Lihat di Riwayat</span>
                  </ButtonLink>
                )}
              </div>
            </SurfaceCard>
          );
        })}
      </div>
    </section>
  );
}
