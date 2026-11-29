import { SCENARIO_REGISTRY } from "../../features/simulator/scenarios/registry";
import type { EndingClassification, ScenarioPackage } from "../../features/simulator/engine/types";
import { THREAT_CATEGORY_LABEL } from "../../lib/format";
import type { EndingKeyEvent, Outcome, Scenario } from "../../types";

const CLASSIFICATION_TO_OUTCOME: Record<EndingClassification, Outcome> = {
  SAFE: "aman",
  PARTIAL_COMPROMISE: "kompromi_parsial",
  RISKY: "berisiko",
  COMPROMISED: "terkompromi",
};

function defaultKeyEvents(classification: EndingClassification): EndingKeyEvent[] {
  switch (classification) {
    case "SAFE":
      return [
        { type: "verified_official_channel", label: "Memverifikasi lewat saluran resmi" },
        { type: "refused_request", label: "Menolak permintaan mencurigakan" },
      ];
    case "PARTIAL_COMPROMISE":
      return [
        { type: "installed_app", label: "Memasang aplikasi fiktif di lingkungan simulasi" },
        { type: "granted_permission", label: "Memberikan sebagian izin sensitif perangkat" },
        { type: "revoked_permission", label: "Mencabut kembali izin (tetap tercatat di log historis)" },
      ];
    case "RISKY":
      return [{ type: "link_opened", label: "Membuka lampiran/tautan sebelum membatalkan aksi" }];
    case "COMPROMISED":
      return [
        { type: "installed_app", label: "Memasang aplikasi fiktif / mengikuti instruksi penipu" },
        { type: "granted_permission", label: "Memberikan seluruh izin kritis / menyerahkan akses" },
      ];
  }
}

function mapPackageToScenario(pkg: ScenarioPackage): Scenario {
  return {
    id: pkg.scenarioId,
    code: pkg.scenarioId,
    slug: pkg.slug,
    title: pkg.title,
    teaser: pkg.description,
    category: pkg.category,
    iconKey: pkg.iconKey,
    channel: pkg.scammerPersona.initialChannel,
    difficulty: pkg.difficulty,
    estimatedMinutes: pkg.estimatedMinutes,
    developmentStatus: pkg.status,
    status: pkg.status === "PLANNED" ? "draft" : "published",
    technique: THREAT_CATEGORY_LABEL[pkg.category],
    persona: {
      displayName: pkg.scammerPersona.displayName,
      contactLabel: pkg.scammerPersona.contactLabel,
      claimedIdentity: pkg.scammerPersona.claimedIdentity,
    },
    briefing: {
      situation: pkg.scenarioFacts.backgroundSituation,
      studentRole: pkg.scenarioFacts.studentRole,
      importantWarnings: pkg.scenarioFacts.importantWarnings,
      simulationInstructions: pkg.scenarioFacts.simulationInstructions,
    },
    learningGoals: pkg.learningObjectives,
    voiceCallMode: pkg.voiceCallConfiguration.mode,
    voiceCallTriggerDescription: pkg.voiceCallConfiguration.escalationTriggerDescription,
    simulationModuleKind: pkg.simulationConfiguration.moduleKind,
    simulationModuleTitle: pkg.simulationConfiguration.moduleTitle,
    simulationModuleDescription: pkg.simulationConfiguration.moduleDescription,
    trackedPermissions: pkg.simulationConfiguration.trackedPermissions,
    stages: pkg.conversationNodes.map((node) => ({
      id: node.nodeId,
      order: node.order,
      title: node.title,
      scammerGoal: node.scammerGoal,
      pressureTactic: node.pressureTactic,
      isApprovedBlueprint: node.isApprovedBlueprint,
    })),
    evidence: pkg.evidenceItems.map((item) => ({
      id: item.id,
      kind: item.kind,
      label: item.label,
      surfaceValue: item.surfaceValue,
      finding: item.inspectionFinding,
    })),
    endings: pkg.endingDefinitions.map((ending) => ({
      id: ending.id,
      title: ending.title,
      outcome: CLASSIFICATION_TO_OUTCOME[ending.classification],
      classification: ending.classification,
      trigger: ending.conditionSummary,
      keyEvents: defaultKeyEvents(ending.classification),
      coachNote: ending.coachNote,
      mockWeight: ending.classification === "SAFE" ? 4 : 2,
    })),
    relatedMaterialIds: pkg.relatedMaterialIds,
  };
}

export const SCENARIOS: Scenario[] = SCENARIO_REGISTRY.map(mapPackageToScenario);
