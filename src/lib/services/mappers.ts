import type {
  AttemptView,
  Material,
  MaterialSummary,
  Scenario,
  ScenarioBriefing,
  ScenarioSummary,
  SimulationAttempt,
} from "../../types";

export function toMaterialSummary(material: Material): MaterialSummary {
  return {
    id: material.id,
    slug: material.slug,
    order: material.order,
    title: material.title,
    summary: material.summary,
    category: material.category,
    readingMinutes: material.readingMinutes,
    status: material.status,
    updatedAt: material.updatedAt,
    learningObjectives: material.learningObjectives,
    relatedScenarioIds: material.relatedScenarioIds,
  };
}

export function toScenarioSummary(scenario: Scenario): ScenarioSummary {
  return {
    id: scenario.id,
    code: scenario.code,
    slug: scenario.slug,
    title: scenario.title,
    teaser: scenario.teaser,
    category: scenario.category,
    iconKey: scenario.iconKey,
    channel: scenario.channel,
    difficulty: scenario.difficulty,
    estimatedMinutes: scenario.estimatedMinutes,
    developmentStatus: scenario.developmentStatus,
    status: scenario.status,
    technique: scenario.technique,
    learningGoals: scenario.learningGoals,
    stageCount: scenario.stages.length,
  };
}

export function toScenarioBriefing(
  scenario: Scenario,
  relatedMaterials: MaterialSummary[],
): ScenarioBriefing {
  return {
    ...toScenarioSummary(scenario),
    persona: scenario.persona,
    briefing: scenario.briefing,
    voiceCallMode: scenario.voiceCallMode,
    voiceCallTriggerDescription: scenario.voiceCallTriggerDescription,
    simulationModuleTitle: scenario.simulationModuleTitle,
    simulationModuleDescription: scenario.simulationModuleDescription,
    trackedPermissions: scenario.trackedPermissions,
    relatedMaterials,
  };
}

/**
 * Mengubah rekaman sesi mentah menjadi tampilan.
 * Aturan wajib (MASTER_BLUEPRINT §A.5):
 * Coach Note dan detail ending HANYA disertakan bila status === "selesai".
 */
export function toAttemptView(attempt: SimulationAttempt, scenario: Scenario): AttemptView {
  const base: AttemptView = {
    id: attempt.id,
    status: attempt.status,
    startedAt: attempt.startedAt,
    endedAt: attempt.endedAt,
    currentStage: attempt.currentStage,
    stageCount: scenario.stages.length,
    messageCount: attempt.messageCount,
    evidenceInspected: attempt.evidenceInspected,
    evidenceTotal: scenario.evidence.length,
    historicalPermissionsGranted: attempt.historicalPermissionsGranted ?? [],
    scenario: toScenarioSummary(scenario),
    events: attempt.events,
  };

  if (attempt.status === "selesai" && attempt.endingId) {
    const ending = scenario.endings.find((item) => item.id === attempt.endingId);
    if (ending) {
      base.ending = {
        id: ending.id,
        title: ending.title,
        outcome: ending.outcome,
        classification: ending.classification,
      };
      base.coachNote = ending.coachNote;
    }
  }

  return base;
}
