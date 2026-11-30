import type { Metadata } from "next";
import { requireTeacherPageSession } from "@/features/auth/session";
import { getScenarioPreChatBriefingConfig } from "@/features/simulator/scenarios/pre-chat-briefing";
import {
  SCENARIO_REGISTRY,
  isScenarioPlayable,
} from "@/features/simulator/scenarios/registry";
import { AssessmentCreateFormWithRouter } from "@/features/teacher/assessment-create-form";

export const metadata: Metadata = {
  title: "Buat Sesi Asesmen",
};

function toJakartaDatetimeLocal(date: Date): string {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  return `${pick("year")}-${pick("month")}-${pick("day")}T${pick("hour")}:${pick("minute")}`;
}

export default async function TeacherNewAssessmentPage() {
  await requireTeacherPageSession();

  const activeScenarios = SCENARIO_REGISTRY.filter((pkg) =>
    isScenarioPlayable(pkg.scenarioId),
  ).map((pkg) => ({
    id: pkg.scenarioId,
    code: pkg.scenarioId,
    teacherTitle: pkg.title,
    neutralStudentTitle: getScenarioPreChatBriefingConfig(pkg).neutralCardTitle,
  }));

  const now = new Date();
  const closes = new Date(now.getTime() + 2 * 3600_000);

  return (
    <AssessmentCreateFormWithRouter
      activeScenarios={activeScenarios}
      defaultOpensLocal={toJakartaDatetimeLocal(now)}
      defaultClosesLocal={toJakartaDatetimeLocal(closes)}
    />
  );
}
