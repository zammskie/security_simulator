import { formatDate } from "../../lib/format";
import { formatDeadlineDotClock } from "../assessments/student-teacher-tasks-section";

/** Teks batas waktu singkat: "Ditutup 14.30" bila hari ini, selain itu "Ditutup 2 Des 2026, 14.30". */
export function formatClosesLabel(closesAtIso: string, nowIso: string): string {
  const dot = formatDeadlineDotClock(closesAtIso);
  const sameDay = formatDate(closesAtIso) === formatDate(nowIso);
  return sameDay
    ? `Ditutup ${dot}`
    : `Ditutup ${formatDate(closesAtIso)}, ${dot}`;
}
