import type { DialogueStrategyPlan } from "../contracts/dialogue-contracts";
import type {
  BranchTransitionSpec,
  IntentCategory,
  RuntimeScenarioConfig,
  SimulatorSessionState,
} from "../contracts/engine-contracts";
import { hasEventTypeOccurred } from "./event-manager";

export interface GraphValidationResult {
  valid: boolean;
  errors: string[];
  unreachableNodeIds: string[];
  deadEndNodeIds: string[];
}

const MAX_VISITS_PER_NODE = 3;

/**
 * Memeriksa integritas grafik percakapan skenario:
 * - Mencegah referensi node tidak valid
 * - Mendeteksi dead-end pada node non-terminal
 * - Mendeteksi node yang tidak terjangkau dari initialNodeId
 */
export function validateScenarioGraph(
  config: RuntimeScenarioConfig,
): GraphValidationResult {
  const errors: string[] = [];
  const nodeIds = new Set(Object.keys(config.nodes));

  if (!nodeIds.has(config.initialNodeId)) {
    errors.push(`initialNodeId '${config.initialNodeId}' tidak ditemukan pada daftar node.`);
  }
  if (!nodeIds.has(config.resolutionNodeId)) {
    errors.push(
      `resolutionNodeId '${config.resolutionNodeId}' tidak ditemukan pada daftar node.`,
    );
  }

  for (const tr of config.transitions) {
    if (tr.sourceNodeId !== "*" && !nodeIds.has(tr.sourceNodeId)) {
      errors.push(
        `Transisi '${tr.id}' memiliki sourceNodeId tidak valid: '${tr.sourceNodeId}'.`,
      );
    }
    if (!nodeIds.has(tr.targetNodeId)) {
      errors.push(
        `Transisi '${tr.id}' memiliki targetNodeId tidak valid: '${tr.targetNodeId}'.`,
      );
    }
  }

  for (const [fromId, toId] of Object.entries(config.fallbackTransitions)) {
    if (!nodeIds.has(fromId)) {
      errors.push(`Fallback memiliki sourceNodeId tidak valid: '${fromId}'.`);
    }
    if (!nodeIds.has(toId)) {
      errors.push(`Fallback dari '${fromId}' menunjuk ke target tidak valid: '${toId}'.`);
    }
  }

  const deadEndNodeIds: string[] = [];
  for (const node of Object.values(config.nodes)) {
    if (node.isTerminal) continue;
    const hasSpecificTransition = config.transitions.some(
      (t) =>
        (t.sourceNodeId === node.nodeId || t.sourceNodeId === "*") &&
        t.targetNodeId !== node.nodeId &&
        nodeIds.has(t.targetNodeId),
    );
    const fallbackTarget = config.fallbackTransitions[node.nodeId];
    const hasValidFallback = Boolean(
      fallbackTarget && fallbackTarget !== node.nodeId && nodeIds.has(fallbackTarget),
    );
    if (!hasSpecificTransition && !hasValidFallback) {
      deadEndNodeIds.push(node.nodeId);
      errors.push(`Node non-terminal '${node.nodeId}' tidak memiliki jalur keluar (dead-end).`);
    }
  }

  // BFS untuk memeriksa keterjangkauan dari initialNodeId
  const visited = new Set<string>();
  if (nodeIds.has(config.initialNodeId)) {
    const queue: string[] = [config.initialNodeId];
    visited.add(config.initialNodeId);

    while (queue.length > 0) {
      const current = queue.shift()!;
      const outgoing = config.transitions
        .filter((t) => t.sourceNodeId === current || t.sourceNodeId === "*")
        .map((t) => t.targetNodeId);
      const fallback = config.fallbackTransitions[current];
      if (fallback) outgoing.push(fallback);

      for (const target of outgoing) {
        if (nodeIds.has(target) && !visited.has(target)) {
          visited.add(target);
          queue.push(target);
        }
      }
    }
  }

  const unreachableNodeIds = [...nodeIds].filter((id) => !visited.has(id));
  for (const unreachable of unreachableNodeIds) {
    errors.push(`Node '${unreachable}' tidak dapat dijangkau dari '${config.initialNodeId}'.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    unreachableNodeIds,
    deadEndNodeIds,
  };
}

function matchesTransitionCondition(
  transition: BranchTransitionSpec,
  state: SimulatorSessionState,
  intent: IntentCategory,
): boolean {
  const { condition } = transition;
  const nextTurnsInNode = state.turnsInCurrentNode + 1;
  const nextStudentTurns = state.studentMessages.length + 1;

  if (condition.intents && condition.intents.length > 0) {
    if (!condition.intents.includes(intent)) return false;
  }

  if (condition.requiredFlags && condition.requiredFlags.length > 0) {
    for (const flag of condition.requiredFlags) {
      if (!state.scenarioFlags.includes(flag)) return false;
    }
  }

  if (condition.forbiddenFlags && condition.forbiddenFlags.length > 0) {
    for (const flag of condition.forbiddenFlags) {
      if (state.scenarioFlags.includes(flag)) return false;
    }
  }

  if (condition.requiredEventTypes && condition.requiredEventTypes.length > 0) {
    for (const evType of condition.requiredEventTypes) {
      if (!hasEventTypeOccurred(state.eventHistory, evType)) return false;
    }
  }

  if (
    typeof condition.minTurnsInCurrentNode === "number" &&
    nextTurnsInNode < condition.minTurnsInCurrentNode
  ) {
    return false;
  }

  if (
    typeof condition.minTotalStudentTurns === "number" &&
    nextStudentTurns < condition.minTotalStudentTurns
  ) {
    return false;
  }

  return true;
}

/**
 * Mengevaluasi transisi percakapan berdasarkan node aktif, intent siswa, rencana strategi dialog, flag, dan riwayat event.
 */
export function resolveBranchTransition(
  state: SimulatorSessionState,
  config: RuntimeScenarioConfig,
  intent: IntentCategory,
  dialoguePlan?: DialogueStrategyPlan,
): BranchTransitionSpec | undefined {
  const currentNode = config.nodes[state.currentNodeId];
  if (!currentNode || currentNode.isTerminal) {
    return undefined;
  }

  // Jika Dialogue Strategy Engine memutuskan untuk bertahan di tahap saat ini
  // (mis. klarifikasi input tidak jelas, kebingungan, keluhan jawaban tidak relevan,
  // pergantian topik, atau menjawab rentetan pertanyaan siswa yang ingin tahu di PACKAGE_CONTEXT):
  if (dialoguePlan?.progressionDecision === "STAY_IN_CURRENT_STAGE") {
    return undefined;
  }

  // Jika siswa secara eksplisit mengakhiri percakapan pada tahap lanjut / setelah menolak
  if (
    dialoguePlan?.progressionDecision === "RESOLVE_CONVERSATION" &&
    state.currentNodeId !== config.resolutionNodeId
  ) {
    return {
      id: `policy-resolve-from-${state.currentNodeId}`,
      sourceNodeId: state.currentNodeId,
      targetNodeId: config.resolutionNodeId,
      priority: 99,
      description:
        "Siswa mengakhiri percakapan secara tegas; menutup sesi dengan aman.",
      condition: {},
      effects: {
        resolveConversationWithSummary: {
          classification: "SAFE",
          summary:
            "Kamu memutuskan mengakhiri percakapan dan menolak instruksi mencurigakan dari pengirim.",
        },
      },
    };
  }

  const candidates = config.transitions
    .filter(
      (t) =>
        (t.sourceNodeId === state.currentNodeId || t.sourceNodeId === "*") &&
        Boolean(config.nodes[t.targetNodeId]),
    )
    .filter((t) => matchesTransitionCondition(t, state, intent))
    .sort((a, b) => b.priority - a.priority);

  for (const candidate of candidates) {
    const targetVisits = state.nodeVisitCounts[candidate.targetNodeId] ?? 0;
    const isMovingToOtherNode = candidate.targetNodeId !== state.currentNodeId;
    const isResolution = candidate.targetNodeId === config.resolutionNodeId;

    // Cegah perulangan tak terbatas antar-node non-terminal
    if (isMovingToOtherNode && !isResolution && targetVisits >= MAX_VISITS_PER_NODE) {
      continue;
    }
    return candidate;
  }

  const nextTurnsInNode = state.turnsInCurrentNode + 1;
  const fallbackTarget = config.fallbackTransitions[state.currentNodeId];
  const allowFallbackProgression =
    dialoguePlan?.progressionDecision === "ADVANCE_STAGE" &&
    (intent === "COMPLY" ||
      Boolean(dialoguePlan?.subTopicsToAnswer.includes("HOW_TO_OPEN_OR_INSTALL")));

  // Jangan memajukan tahap secara otomatis untuk pertanyaan umum, kebingungan, kata kasar, atau pesan tidak jelas
  if (
    allowFallbackProgression &&
    nextTurnsInNode >= 2 &&
    fallbackTarget &&
    config.nodes[fallbackTarget] &&
    fallbackTarget !== state.currentNodeId
  ) {
    const fallbackVisits = state.nodeVisitCounts[fallbackTarget] ?? 0;
    if (fallbackVisits < MAX_VISITS_PER_NODE || fallbackTarget === config.resolutionNodeId) {
      return {
        id: `fallback-${state.currentNodeId}-to-${fallbackTarget}`,
        sourceNodeId: state.currentNodeId,
        targetNodeId: fallbackTarget,
        priority: 0,
        description: `Transisi progresi naratif otomatis dari ${state.currentNodeId} ke ${fallbackTarget}.`,
        condition: {},
      };
    }
  }

  return undefined;
}
