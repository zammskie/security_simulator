import type {
  ChatMessageRecord,
  RuntimeScenarioConfig,
  SimulatedActionRecord,
  SimulatorActionInput,
  SimulatorSessionState,
} from "../contracts/engine-contracts";
import type { SimulatorEventRecord } from "../contracts/event-contracts";
import { createInitialContextMemory } from "./conversation-context";
import { appendSimulatorEvents, createSimulatorEvent } from "./event-manager";
import { buildSessionTimeVariation } from "./session-time-variation";
import type { EndingClassification, PermissionGrantState } from "./types";

const DEFAULT_PERMISSIONS: PermissionGrantState[] = [
  { permission: "SMS_ACCESS", currentlyGranted: false, everGrantedInSession: false },
  { permission: "NOTIFICATION_ACCESS", currentlyGranted: false, everGrantedInSession: false },
  { permission: "ACCESSIBILITY_ACCESS", currentlyGranted: false, everGrantedInSession: false },
];

export function createInitialSessionState(params: {
  sessionId: string;
  config: RuntimeScenarioConfig;
  timestamp?: string;
}): SimulatorSessionState {
  const { sessionId, config } = params;
  const now = params.timestamp ?? new Date().toISOString();
  const initialNode = config.nodes[config.initialNodeId];

  if (!initialNode) {
    throw new Error(
      `Node awal '${config.initialNodeId}' tidak ditemukan pada konfigurasi ${config.scenarioId}.`,
    );
  }

  const openingText =
    config.scenarioId === "SC-01"
      ? buildSessionTimeVariation(sessionId, now).openingMessageText
      : config.openingMessage.text;

  const openingMsg: ChatMessageRecord = {
    id: `${sessionId}-msg-1`,
    sender: "scammer",
    text: openingText,
    timestamp: now,
    nodeId: initialNode.nodeId,
    stage: initialNode.stage,
    attachmentLabel: config.openingMessage.attachmentLabel,
    variantId: config.openingMessage.id,
    dialogueStrategy: "INITIAL_CONTACT",
  };

  const startedEvent = createSimulatorEvent({
    id: `${sessionId}-ev-1`,
    timestamp: now,
    scenarioId: config.scenarioId,
    sessionId,
    type: "SESSION_STARTED",
    label: `Memulai sesi simulasi ${config.scenarioId} pada tahap ${initialNode.stage}`,
    data: {
      initialNodeId: initialNode.nodeId,
      initialStage: initialNode.stage,
    },
  });

  const openingEvent = createSimulatorEvent({
    id: `${sessionId}-ev-2`,
    timestamp: now,
    scenarioId: config.scenarioId,
    sessionId,
    type: "SCAMMER_MESSAGE_GENERATED",
    label: `Pesan pembuka diterima pada node ${initialNode.nodeId}`,
    data: {
      messageId: openingMsg.id,
      text: openingMsg.text,
      nodeId: initialNode.nodeId,
      stage: initialNode.stage,
      variantId: config.openingMessage.id,
      providerId: "RULE_BASED_V1",
    },
  });

  return {
    sessionId,
    scenarioId: config.scenarioId,
    status: "IN_PROGRESS",
    currentNodeId: initialNode.nodeId,
    currentStage: initialNode.stage,
    turnsInCurrentNode: 0,
    studentMessages: [],
    scammerMessages: [openingMsg],
    allMessages: [openingMsg],
    detectedIntents: [],
    branchDecisions: [],
    scenarioFlags: [],
    studentClaims: [],
    simulatedActions: [],
    evidenceInspectionHistory: [],
    permissions: DEFAULT_PERMISSIONS.map((p) => ({ ...p })),
    consequenceEvents: [],
    eventHistory: [startedEvent, openingEvent],
    usedResponseVariantIds: [config.openingMessage.id],
    nodeVisitCounts: { [initialNode.nodeId]: 1 },
    voiceCallEscalationRequested: false,
    pendingCallOffer: false,
    voiceCallOfferedCount: 0,
    voiceCallStarted: false,
    callCount: 0,
    callSequence: 0,
    activeCall: false,
    contextMemory: {
      ...createInitialContextMemory(config),
      previousScammerMessages: [openingText],
    },
  };
}

export function assertSessionMutable(state: SimulatorSessionState): void {
  if (state.status !== "IN_PROGRESS") {
    throw new Error(
      `Transisi ditolak: sesi '${state.sessionId}' sudah berstatus '${state.status}'.`,
    );
  }
}

export function applySimulatorAction(
  state: SimulatorSessionState,
  action: SimulatorActionInput,
  timestamp?: string,
): SimulatorSessionState {
  assertSessionMutable(state);
  const now = timestamp ?? new Date().toISOString();
  let nextEventSeq = state.eventHistory.length + 1;
  const nextEventId = () => `${state.sessionId}-ev-${nextEventSeq++}`;
  const newEvents: SimulatorEventRecord[] = [];

  if (action.type === "ABANDON_SESSION") {
    newEvents.push(
      createSimulatorEvent({
        id: nextEventId(),
        timestamp: now,
        scenarioId: state.scenarioId,
        sessionId: state.sessionId,
        type: "SESSION_ABANDONED",
        label: `Sesi simulasi dihentikan pada tahap ${state.currentStage}`,
        data: {
          lastNodeId: state.currentNodeId,
          lastStage: state.currentStage,
          turnCount: state.studentMessages.length,
        },
      }),
    );

    return {
      ...state,
      status: "ABANDONED",
      eventHistory: appendSimulatorEvents(state.eventHistory, newEvents),
    };
  }

  if (action.type === "OPEN_ATTACHMENT") {
    const filename = action.filename ?? "Foto_Label_Paket.apk";
    const simAction: SimulatedActionRecord = {
      id: `${state.sessionId}-simact-${state.simulatedActions.length + 1}`,
      actionType: "OPEN_ATTACHMENT",
      label: `Membuka lampiran fiktif: ${filename}`,
      timestamp: now,
      nodeId: state.currentNodeId,
      source: "SIMULATED_INTERFACE",
    };

    newEvents.push(
      createSimulatorEvent({
        id: nextEventId(),
        timestamp: now,
        scenarioId: state.scenarioId,
        sessionId: state.sessionId,
        type: "STUDENT_ATTACHMENT_OPENED",
        label: `Siswa membuka lampiran fiktif: ${filename}`,
        data: {
          filename,
          nodeId: state.currentNodeId,
          source: "SIMULATED_INTERFACE",
        },
      }),
    );

    const flagSet = new Set(state.scenarioFlags);
    flagSet.add("STUDENT_ATTACHMENT_OPENED");

    return {
      ...state,
      simulatedActions: [...state.simulatedActions, simAction],
      scenarioFlags: [...flagSet],
      eventHistory: appendSimulatorEvents(state.eventHistory, newEvents),
    };
  }

  if (action.type === "CONFIRM_SIMULATED_INSTALLATION") {
    const filename = action.filename ?? "Foto_Label_Paket.apk";
    const simAction: SimulatedActionRecord = {
      id: `${state.sessionId}-simact-${state.simulatedActions.length + 1}`,
      actionType: "CONFIRM_SIMULATED_INSTALLATION",
      label: `Mengonfirmasi pemasangan aplikasi fiktif: ${filename}`,
      timestamp: now,
      nodeId: state.currentNodeId,
      source: "SIMULATED_DEVICE_MODULE",
    };

    newEvents.push(
      createSimulatorEvent({
        id: nextEventId(),
        timestamp: now,
        scenarioId: state.scenarioId,
        sessionId: state.sessionId,
        type: "STUDENT_SIMULATED_INSTALLATION_CONFIRMED",
        label: `Siswa mengonfirmasi pemasangan fiktif: ${filename}`,
        data: {
          filename,
          nodeId: state.currentNodeId,
          source: "SIMULATED_DEVICE_MODULE",
        },
      }),
    );

    const flagSet = new Set(state.scenarioFlags);
    flagSet.add("STUDENT_INSTALLATION_CONFIRMED");

    return {
      ...state,
      simulatedActions: [...state.simulatedActions, simAction],
      scenarioFlags: [...flagSet],
      eventHistory: appendSimulatorEvents(state.eventHistory, newEvents),
    };
  }

  if (action.type === "INSPECT_EVIDENCE" && action.evidenceId) {
    const alreadyInspected = state.evidenceInspectionHistory.includes(action.evidenceId);
    const nextEvidence = alreadyInspected
      ? state.evidenceInspectionHistory
      : [...state.evidenceInspectionHistory, action.evidenceId];

    newEvents.push(
      createSimulatorEvent({
        id: nextEventId(),
        timestamp: now,
        scenarioId: state.scenarioId,
        sessionId: state.sessionId,
        type: "EVIDENCE_INSPECTED",
        label: `Memeriksa bukti: ${action.evidenceLabel ?? action.evidenceId}`,
        data: {
          evidenceId: action.evidenceId,
          evidenceLabel: action.evidenceLabel ?? action.evidenceId,
        },
      }),
    );

    const nextFlags = state.scenarioFlags.includes("EVIDENCE_CHECKED")
      ? state.scenarioFlags
      : [...state.scenarioFlags, "EVIDENCE_CHECKED"];

    return {
      ...state,
      evidenceInspectionHistory: nextEvidence,
      scenarioFlags: nextFlags,
      eventHistory: appendSimulatorEvents(state.eventHistory, newEvents),
    };
  }

  if (action.type === "GRANT_PERMISSION" && action.permission) {
    const nextPermissions = state.permissions.map((perm) =>
      perm.permission === action.permission
        ? {
            ...perm,
            currentlyGranted: true,
            everGrantedInSession: true,
            firstGrantedAt: perm.firstGrantedAt ?? now,
          }
        : perm,
    );

    const simAction: SimulatedActionRecord = {
      id: `${state.sessionId}-simact-${state.simulatedActions.length + 1}`,
      actionType: `GRANT_${action.permission}`,
      label: `Memberikan izin perangkat fiktif: ${action.permission}`,
      timestamp: now,
      nodeId: state.currentNodeId,
      source: "SIMULATED_DEVICE_MODULE",
    };

    newEvents.push(
      createSimulatorEvent({
        id: nextEventId(),
        timestamp: now,
        scenarioId: state.scenarioId,
        sessionId: state.sessionId,
        type: "SIMULATED_PERMISSION_GRANTED",
        label: `Mengaktifkan izin sensitif melalui modul perangkat: ${action.permission}`,
        data: {
          permission: action.permission,
          everGranted: true,
          source: "SIMULATED_DEVICE_MODULE",
        },
      }),
      createSimulatorEvent({
        id: nextEventId(),
        timestamp: now,
        scenarioId: state.scenarioId,
        sessionId: state.sessionId,
        type: "PERMISSION_GRANTED",
        label: `Mengaktifkan izin sensitif: ${action.permission}`,
        data: {
          permission: action.permission,
          everGranted: true,
          source: "SIMULATED_DEVICE_MODULE",
        },
      }),
    );

    const flagSet = new Set(state.scenarioFlags);
    flagSet.add("ANY_PERMISSION_GRANTED");
    flagSet.add(`PERM_GRANTED_${action.permission}`);
    if (nextPermissions.every((p) => p.everGrantedInSession)) {
      flagSet.add("ALL_CRITICAL_PERMISSIONS_GRANTED");
    }

    return {
      ...state,
      permissions: nextPermissions,
      simulatedActions: [...state.simulatedActions, simAction],
      scenarioFlags: [...flagSet],
      eventHistory: appendSimulatorEvents(state.eventHistory, newEvents),
    };
  }

  if (action.type === "REVOKE_PERMISSION" && action.permission) {
    const nextPermissions = state.permissions.map((perm) =>
      perm.permission === action.permission
        ? {
            ...perm,
            currentlyGranted: false,
            everGrantedInSession: perm.everGrantedInSession,
            lastRevokedAt: now,
          }
        : perm,
    );

    const simAction: SimulatedActionRecord = {
      id: `${state.sessionId}-simact-${state.simulatedActions.length + 1}`,
      actionType: `REVOKE_${action.permission}`,
      label: `Mencabut izin perangkat fiktif: ${action.permission}`,
      timestamp: now,
      nodeId: state.currentNodeId,
      source: "SIMULATED_DEVICE_MODULE",
    };

    newEvents.push(
      createSimulatorEvent({
        id: nextEventId(),
        timestamp: now,
        scenarioId: state.scenarioId,
        sessionId: state.sessionId,
        type: "SIMULATED_PERMISSION_REVOKED",
        label: `Mencabut izin ${action.permission} (tetap tercatat di log historis)`,
        data: {
          permission: action.permission,
          historicalGrantPreserved: true,
          source: "SIMULATED_DEVICE_MODULE",
        },
      }),
      createSimulatorEvent({
        id: nextEventId(),
        timestamp: now,
        scenarioId: state.scenarioId,
        sessionId: state.sessionId,
        type: "PERMISSION_REVOKED",
        label: `Mencabut izin ${action.permission} (tetap tercatat di log historis)`,
        data: {
          permission: action.permission,
          historicalGrantPreserved: true,
          source: "SIMULATED_DEVICE_MODULE",
        },
      }),
    );

    return {
      ...state,
      permissions: nextPermissions,
      simulatedActions: [...state.simulatedActions, simAction],
      eventHistory: appendSimulatorEvents(state.eventHistory, newEvents),
    };
  }

  if (action.type === "RECORD_SIMULATED_ACTION" && action.actionType) {
    const actionRecord: SimulatedActionRecord = {
      id: `${state.sessionId}-simact-${state.simulatedActions.length + 1}`,
      actionType: action.actionType,
      label: action.actionLabel ?? action.actionType,
      timestamp: now,
      nodeId: state.currentNodeId,
      source: "SIMULATED_DEVICE_MODULE",
    };

    const flagSet = new Set(state.scenarioFlags);
    flagSet.add(`ACTION_${action.actionType}`);

    if (action.actionType === "REJECT_VOICE_CALL_SAFE") {
      flagSet.add("REJECTED_VOICE_CALL_SAFE");
      flagSet.add("VOICE_CALL_OFFERED_ONCE");
      return {
        ...state,
        voiceCallEscalationRequested: false,
        pendingCallOffer: false,
        simulatedActions: [...state.simulatedActions, actionRecord],
        scenarioFlags: [...flagSet],
      };
    }

    return {
      ...state,
      simulatedActions: [...state.simulatedActions, actionRecord],
      scenarioFlags: [...flagSet],
    };
  }

  return state;
}

export function resolveFinalClassificationFromState(
  state: SimulatorSessionState,
  proposedClassification: EndingClassification,
): EndingClassification {
  const everGrantedCount = state.permissions.filter((p) => p.everGrantedInSession).length;
  if (everGrantedCount === state.permissions.length && state.permissions.length > 0) {
    return "COMPROMISED";
  }
  if (everGrantedCount > 0) {
    return "PARTIAL_COMPROMISE";
  }
  if (
    state.scenarioFlags.includes("SENSITIVE_INFO_SHARED") ||
    state.scenarioFlags.includes("CLAIMED_APK_INSTALLED") ||
    state.scenarioFlags.includes("CLAIMED_PERMISSION_GRANTED") ||
    state.currentNodeId === "N3C"
  ) {
    return "COMPROMISED";
  }
  if (state.scenarioFlags.includes("COMPLIED_WITH_SCAMMER") && proposedClassification === "SAFE") {
    return "RISKY";
  }
  return proposedClassification;
}

export function completeSimulatorSession(params: {
  state: SimulatorSessionState;
  classification: EndingClassification;
  summary: string;
  timestamp?: string;
}): SimulatorSessionState {
  const { state, summary } = params;
  assertSessionMutable(state);
  const now = params.timestamp ?? new Date().toISOString();
  const resolvedClassification = resolveFinalClassificationFromState(
    state,
    params.classification,
  );

  const resolvedEvent = createSimulatorEvent({
    id: `${state.sessionId}-ev-${state.eventHistory.length + 1}`,
    timestamp: now,
    scenarioId: state.scenarioId,
    sessionId: state.sessionId,
    type: "CONVERSATION_RESOLVED",
    label: `Percakapan selesai pada tahap ${state.currentStage}`,
    data: {
      finalNodeId: state.currentNodeId,
      finalStage: state.currentStage,
      resolutionSummary: summary,
    },
  });

  const endingEvent = createSimulatorEvent({
    id: `${state.sessionId}-ev-${state.eventHistory.length + 2}`,
    timestamp: now,
    scenarioId: state.scenarioId,
    sessionId: state.sessionId,
    type: "ENDING_SELECTED",
    label: `Klasifikasi akhir sesi: ${resolvedClassification}`,
    data: {
      endingClassification: resolvedClassification,
      summary,
    },
  });

  return {
    ...state,
    status: "COMPLETED",
    endingStatus: {
      classification: resolvedClassification,
      summary,
      completedAt: now,
    },
    eventHistory: appendSimulatorEvents(state.eventHistory, [
      resolvedEvent,
      endingEvent,
    ]),
  };
}
