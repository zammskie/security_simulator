import {
  flattenMaterialDeck,
  getMaterialCardDeck,
} from "../../data/materials/cards";
import type {
  AttemptView,
  Material,
  MaterialInteractiveCard,
  MaterialSummary,
  Scenario,
  ScenarioBriefing,
  ScenarioSummary,
  SimulationAttempt,
} from "../../types";
import type { EduAttemptRecord } from "./edu-attempt-store";

/**
 * Mengubah catatan simulasi Mode Edukasi menjadi tampilan Riwayat siswa.
 * Tidak ada peristiwa terperinci maupun Catatan Pelatih (hanya ringkasan hasil).
 */
export function toEduAttemptView(
  record: EduAttemptRecord,
  scenario: Scenario,
): AttemptView {
  const stageCount = scenario.stages.length;
  const base: AttemptView = {
    id: record.id,
    status:
      record.status === "completed"
        ? "selesai"
        : record.status === "in_progress"
          ? "berjalan"
          : "ditinggalkan",
    startedAt: record.startedAt,
    endedAt: record.endedAt,
    currentStage: Math.max(1, Math.min(stageCount, record.turnCount + 1)),
    stageCount,
    messageCount: record.turnCount,
    evidenceInspected: record.evidenceInspected,
    evidenceTotal: scenario.evidence.length,
    historicalPermissionsGranted: [],
    scenario: toScenarioSummary(scenario),
    events: [],
  };

  if (record.status === "completed") {
    const trapped = record.outcome === "terjebak";
    base.ending = {
      id: trapped ? "edu-terjebak" : "edu-aman",
      title: trapped ? "Simulasi selesai (Terjebak)" : "Simulasi selesai (Aman)",
      outcome: trapped ? "terkompromi" : "aman",
      classification: trapped ? "COMPROMISED" : "SAFE",
    };
  }
  return base;
}

export function toMaterialSummary(material: Material): MaterialSummary {
  const deck = getMaterialCardDeck(material.id);
  const interactiveCardTypes: MaterialInteractiveCard["tipe"][] = [];
  if (deck) {
    const seen = new Set<MaterialInteractiveCard["tipe"]>();
    for (const entry of flattenMaterialDeck(deck)) {
      if (!seen.has(entry.card.tipe)) {
        seen.add(entry.card.tipe);
        interactiveCardTypes.push(entry.card.tipe);
      }
    }
  }

  return {
    id: material.id,
    slug: material.slug,
    order: material.order,
    title: material.title,
    summary: material.summary,
    ringkasanDaftar: material.ringkasanDaftar,
    category: material.category,
    readingMinutes: material.readingMinutes,
    status: material.status,
    updatedAt: material.updatedAt,
    learningObjectives: material.learningObjectives,
    relatedScenarioIds: material.relatedScenarioIds,
    interactiveCardTypes,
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
