import {
  ALL_STUDENTS,
  ASSIGNMENTS,
  ATTEMPTS,
  CLASS_GROUPS,
  MATERIAL_READS,
  MATERIALS,
  MOCK_NOW,
  PREVIEW_STUDENT_ID,
  PREVIEW_TEACHER_ID,
  SCENARIOS,
  STUDENTS,
  TEACHERS,
} from "../../data";
import type {
  ActivityItem,
  AssignmentView,
  AttentionItem,
  ClassOverview,
  Material,
  OutcomeCounts,
  Role,
  Scenario,
  ScenarioClassStat,
  ScenarioProgressStatus,
  SessionUser,
  StudentProgress,
  StudentScenarioState,
  StudentSummary,
} from "../../types";
import type { AppServices } from "./contracts";
import {
  toAttemptView,
  toEduAttemptView,
  toMaterialSummary,
  toScenarioBriefing,
  toScenarioSummary,
} from "./mappers";
import { defaultEduAttemptStore } from "./edu-attempt-store";
import { defaultMaterialProgressStore } from "./material-progress-store";

const SEVEN_DAYS_MS = 7 * 86_400_000;
const NOW_MS = Date.parse(MOCK_NOW);

function findScenarioByIdentifier(identifier: string): Scenario | undefined {
  const normalized = identifier.trim().toLowerCase();
  return SCENARIOS.find(
    (s) =>
      s.id.toLowerCase() === normalized ||
      s.code.toLowerCase() === normalized ||
      s.slug.toLowerCase() === normalized,
  );
}

function findMaterialByIdentifier(identifier: string): Material | undefined {
  const normalized = identifier.trim().toLowerCase();
  return MATERIALS.find(
    (m) => m.id.toLowerCase() === normalized || m.slug.toLowerCase() === normalized,
  );
}

function buildStudentProgressSync(
  studentId: string,
  extraCompletedMaterialIds: string[] = [],
  options: { realOnly?: boolean } = {},
): StudentProgress | null {
  const realOnly = options.realOnly === true;
  const student = ALL_STUDENTS.find((s) => s.id === studentId);
  if (!student) return null;

  const publishedMaterials = MATERIALS.filter((m) => m.status === "published").sort(
    (a, b) => a.order - b.order,
  );

  // Jalur siswa (`realOnly`): riwayat hanya dari catatan nyata di server, tanpa data contoh.
  const studentAttempts = realOnly
    ? []
    : ATTEMPTS.filter((a) => a.studentId === studentId).sort(
        (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt),
      );

  const attemptViews = realOnly
    ? defaultEduAttemptStore
        .listForUser(studentId)
        .map((record) => {
          const scenario = SCENARIOS.find((s) => s.id === record.scenarioId);
          return scenario ? toEduAttemptView(record, scenario) : null;
        })
        .filter((v): v is NonNullable<typeof v> => v !== null)
    : studentAttempts
        .map((attempt) => {
          const scenario = SCENARIOS.find((s) => s.id === attempt.scenarioId);
          return scenario ? toAttemptView(attempt, scenario) : null;
        })
        .filter((v): v is NonNullable<typeof v> => v !== null);

  // Memuat seluruh 8 skenario terdaftar (SC-01..SC-08)
  const scenarios: StudentScenarioState[] = SCENARIOS.map((scenario) => {
    const related = attemptViews.filter((a) => a.scenario.id === scenario.id);
    const completed = related.find((a) => a.status === "selesai");
    const latest = related[0];
    let status: ScenarioProgressStatus = "belum";
    if (completed) {
      status = "selesai";
    } else if (latest && (!realOnly || latest.status === "berjalan")) {
      status = "berjalan";
    }
    return {
      scenario: toScenarioSummary(scenario),
      status,
      attemptCount: related.length,
      latestAttempt: latest,
      latestOutcome: completed?.ending?.outcome,
      latestClassification: completed?.ending?.classification,
    };
  });

  const completedScenarios = scenarios.filter((s) => s.status === "selesai");
  const incompleteScenarios = scenarios.filter((s) => s.status !== "selesai");

  const reads = realOnly
    ? []
    : MATERIAL_READS.filter((r) => r.studentId === studentId);
  const extraSet = new Set(extraCompletedMaterialIds.map((id) => id.toLowerCase()));

  const materials = publishedMaterials.map((material) => {
    const found = reads.find((r) => r.materialId === material.id);
    const markedViaSession =
      extraSet.has(material.id.toLowerCase()) || extraSet.has(material.slug.toLowerCase());
    const interactive = defaultMaterialProgressStore.getMaterialSummary(
      studentId,
      material.id,
      extraCompletedMaterialIds,
    );
    const resolvedReadAt =
      interactive.readAt ??
      found?.readAt ??
      (markedViaSession
        ? realOnly
          ? new Date().toISOString()
          : MOCK_NOW
        : undefined);
    const resolvedStatus =
      interactive.status === "selesai" || Boolean(resolvedReadAt)
        ? ("selesai" as const)
        : interactive.status;

    return {
      material: toMaterialSummary(material),
      readAt: resolvedReadAt,
      status: resolvedStatus,
      completedSectionIds: interactive.completedSectionIds,
      completedSectionCount: interactive.completedSectionCount,
      totalSectionCount: interactive.totalSectionCount,
      lastCardIndex: interactive.lastCardIndex,
      totalCardCount: interactive.totalCardCount,
      pointsEarned: interactive.pointsEarned,
      lastOpenedAt: interactive.lastOpenedAt,
    };
  });

  const materialPointsTotal = defaultMaterialProgressStore.getTotalMaterialPoints(
    studentId,
    extraCompletedMaterialIds,
  );

  const activityDates = [
    ...attemptViews.map((a) => a.endedAt ?? a.startedAt),
    ...reads.map((r) => r.readAt),
  ];
  const lastActivityAt = activityDates.sort((a, b) => Date.parse(b) - Date.parse(a))[0];

  return {
    student,
    isSampleData: !realOnly,
    scenarios,
    completedScenarios,
    incompleteScenarios,
    materials,
    attempts: attemptViews,
    completedScenarioCount: completedScenarios.length,
    blueprintReadyScenarioCount: SCENARIOS.filter((s) => s.developmentStatus !== "PLANNED").length,
    materialsReadCount: materials.filter((m) => Boolean(m.readAt)).length,
    materialPointsTotal,
    lastActivityAt,
  };
}

export const mockServices: AppServices = {
  auth: {
    async getSessionUser(role: Role | undefined, studentId?: string): Promise<SessionUser | null> {
      if (!role) return null;
      if (role === "admin") {
        const teacher = TEACHERS.find((t) => t.id === PREVIEW_TEACHER_ID) ?? TEACHERS[0]!;
        const group = CLASS_GROUPS[0]!;
        return {
          id: teacher.id,
          role: "admin",
          displayName: teacher.fullName,
          shortName: "Bu Rina",
          subtitle: `Guru ${teacher.subject} · ${group.name}`,
          classId: group.id,
          className: group.name,
        };
      }
      const student =
        ALL_STUDENTS.find((s) => s.id === (studentId ?? PREVIEW_STUDENT_ID)) ?? STUDENTS[0]!;
      const group = CLASS_GROUPS.find((c) => c.id === student.classId) ?? CLASS_GROUPS[0]!;
      return {
        id: student.id,
        role: "student",
        displayName: student.fullName,
        shortName: student.nickname,
        subtitle: `Kelas ${group.name} · NIS ${student.nis}`,
        classId: group.id,
        className: group.name,
      };
    },
    async getPreviewStudents() {
      return STUDENTS.slice(0, 6);
    },
    async getActiveClassGroup() {
      return CLASS_GROUPS[0]!;
    },
  },

  materials: {
    async listPublished() {
      return MATERIALS.filter((m) => m.status === "published")
        .sort((a, b) => a.order - b.order)
        .map(toMaterialSummary);
    },
    async listAll() {
      return [...MATERIALS].sort((a, b) => a.order - b.order).map(toMaterialSummary);
    },
    async getBySlug(identifier, options) {
      const material = findMaterialByIdentifier(identifier);
      if (!material) return null;
      if (!options?.includeDraft && material.status !== "published") return null;
      return material;
    },
  },

  scenarios: {
    async listPublished() {
      return SCENARIOS.filter((s) => s.status === "published").map(toScenarioSummary);
    },
    async listAll() {
      return SCENARIOS.map(toScenarioSummary);
    },
    async getBriefingBySlug(identifier) {
      const scenario = findScenarioByIdentifier(identifier);
      if (!scenario) return null;
      const relatedMaterials = MATERIALS.filter(
        (m) => m.status === "published" && scenario.relatedMaterialIds.includes(m.id),
      ).map(toMaterialSummary);
      return toScenarioBriefing(scenario, relatedMaterials);
    },
    async getBlueprintBySlug(identifier) {
      return findScenarioByIdentifier(identifier) ?? null;
    },
  },

  progress: {
    async getStudentProgress(studentId, extraCompletedMaterialIds) {
      return buildStudentProgressSync(studentId, extraCompletedMaterialIds, {
        realOnly: true,
      });
    },

    async getStudentAssignments(studentId, extraCompletedMaterialIds): Promise<AssignmentView[]> {
      const progress = buildStudentProgressSync(studentId, extraCompletedMaterialIds, {
        realOnly: true,
      });
      return ASSIGNMENTS.map((assignment) => {
        if (assignment.target.kind === "material") {
          const material = MATERIALS.find((m) => m.id === assignment.target.id);
          const done = Boolean(
            progress?.materials.find((m) => m.material.id === assignment.target.id)?.readAt,
          );
          return {
            ...assignment,
            targetTitle: material ? `${material.id.toUpperCase()} · ${material.title}` : "Materi",
            targetHref: material ? `/student/materials/${material.id}` : "/student/materials",
            done,
          };
        }
        const scenario = SCENARIOS.find((s) => s.id === assignment.target.id);
        const done =
          progress?.scenarios.find((s) => s.scenario.id === assignment.target.id)?.status ===
          "selesai";
        return {
          ...assignment,
          targetTitle: scenario ? `${scenario.code} · ${scenario.title}` : "Skenario",
          targetHref: scenario ? `/student/scenarios/${scenario.id}` : "/student/scenarios",
          done,
        };
      });
    },

    async listStudentSummaries(): Promise<StudentSummary[]> {
      return STUDENTS.map((student) => {
        const progress = buildStudentProgressSync(student.id)!;
        const latestCompleted = progress.attempts.find((a) => a.status === "selesai");
        const latestOutcome = latestCompleted?.ending?.outcome;
        const hasCompromisedScenario = progress.scenarios.some(
          (s) =>
            s.latestOutcome === "terkompromi" || s.latestOutcome === "kompromi_parsial",
        );
        return {
          student,
          completedScenarioCount: progress.completedScenarioCount,
          inProgressCount: progress.scenarios.filter((s) => s.status === "berjalan").length,
          materialsReadCount: progress.materialsReadCount,
          latestOutcome,
          lastActivityAt: progress.lastActivityAt,
          needsAttention: hasCompromisedScenario || progress.completedScenarioCount === 0,
          scenarioTrail: progress.scenarios.map((s) => ({
            scenarioCode: s.scenario.code,
            status: s.status,
            outcome: s.latestOutcome,
          })),
        };
      });
    },

    async getClassOverview(): Promise<ClassOverview> {
      const classGroup = CLASS_GROUPS[0]!;
      const publishedScenarios = SCENARIOS.filter((s) => s.status === "published");
      const allProgress = STUDENTS.map((s) => buildStudentProgressSync(s.id)!);

      const activeLast7Days = allProgress.filter(
        (p) => p.lastActivityAt && NOW_MS - Date.parse(p.lastActivityAt) <= SEVEN_DAYS_MS,
      ).length;

      const completedSessions = allProgress.reduce(
        (acc, p) => acc + p.attempts.filter((a) => a.status === "selesai").length,
        0,
      );

      const scenarioStats: ScenarioClassStat[] = publishedScenarios.map((scenario) => {
        const outcomes: OutcomeCounts = {
          aman: 0,
          kompromi_parsial: 0,
          berisiko: 0,
          terkompromi: 0,
        };
        let completedStudents = 0;
        let inProgressStudents = 0;
        for (const p of allProgress) {
          const state = p.scenarios.find((s) => s.scenario.id === scenario.id);
          if (!state) continue;
          if (state.status === "selesai" && state.latestOutcome) {
            completedStudents += 1;
            outcomes[state.latestOutcome] += 1;
          } else if (state.status === "berjalan") {
            inProgressStudents += 1;
          }
        }
        return {
          scenario: toScenarioSummary(scenario),
          completedStudents,
          inProgressStudents,
          outcomes,
        };
      });

      const attention: AttentionItem[] = [];
      for (const p of allProgress) {
        for (const s of p.scenarios) {
          if (
            (s.latestOutcome === "terkompromi" || s.latestOutcome === "kompromi_parsial") &&
            s.latestAttempt?.ending
          ) {
            attention.push({
              student: p.student,
              scenario: s.scenario,
              endingTitle: s.latestAttempt.ending.title,
              outcome: s.latestOutcome,
              at: s.latestAttempt.endedAt ?? s.latestAttempt.startedAt,
            });
          }
        }
      }
      attention.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

      const recentActivity: ActivityItem[] = allProgress
        .flatMap((p) => p.attempts.map((attempt) => ({ student: p.student, attempt })))
        .sort(
          (a, b) =>
            Date.parse(b.attempt.endedAt ?? b.attempt.startedAt) -
            Date.parse(a.attempt.endedAt ?? a.attempt.startedAt),
        )
        .slice(0, 8);

      return {
        classGroup,
        studentCount: STUDENTS.length,
        activeLast7Days,
        completedSessions,
        publishedScenarioCount: publishedScenarios.length,
        totalScenarioCount: SCENARIOS.length,
        scenarioStats,
        attention: attention.slice(0, 6),
        recentActivity,
      };
    },
  },
};
