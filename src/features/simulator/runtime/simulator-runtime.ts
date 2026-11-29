import type {
  RuntimeScenarioConfig,
  SimulatorActionInput,
  SimulatorSessionState,
  TurnExecutionResult,
} from "../contracts/engine-contracts";
import {
  UniversalConversationEngine,
  defaultConversationEngine,
} from "../engine/conversation-engine";
import {
  applySimulatorAction,
  completeSimulatorSession,
  createInitialSessionState,
} from "../engine/state-machine";
import type { EndingClassification, ScenarioId } from "../engine/types";
import { getRuntimeScenarioConfig } from "../scenarios/registry";
import {
  InMemorySessionManager,
  type SimulationSessionRepository,
  defaultSessionManager,
} from "./session-manager";

export class SimulatorRuntime {
  private readonly engine: UniversalConversationEngine;
  private readonly sessions: SimulationSessionRepository;
  private sessionCounter = 0;

  constructor(
    engine: UniversalConversationEngine = defaultConversationEngine,
    sessions: SimulationSessionRepository = defaultSessionManager,
  ) {
    this.engine = engine;
    this.sessions = sessions;
  }

  getScenarioConfig(scenarioId: ScenarioId): RuntimeScenarioConfig {
    const config = getRuntimeScenarioConfig(scenarioId);
    if (!config) {
      throw new Error(
        `Konfigurasi runtime untuk skenario '${scenarioId}' belum tersedia (status masih PLANNED).`,
      );
    }
    return config;
  }

  startSession(params: {
    scenarioId: ScenarioId;
    sessionId?: string;
    timestamp?: string;
  }): SimulatorSessionState {
    const config = this.getScenarioConfig(params.scenarioId);
    this.sessionCounter += 1;
    const sessionId =
      params.sessionId ??
      `sim-${params.scenarioId.toLowerCase()}-${Date.now()}-${this.sessionCounter}`;

    const state = createInitialSessionState({
      sessionId,
      config,
      timestamp: params.timestamp,
    });
    this.sessions.save(state);
    return state;
  }

  syncSession(state: SimulatorSessionState): void {
    this.sessions.save(state);
  }

  sendMessage(params: {
    sessionId: string;
    studentText: string;
    timestamp?: string;
  }): TurnExecutionResult {
    const current = this.sessions.getById(params.sessionId);
    if (!current) {
      throw new Error(`Sesi '${params.sessionId}' tidak ditemukan.`);
    }
    const config = this.getScenarioConfig(current.scenarioId);
    const result = this.engine.processStudentTurn({
      state: current,
      config,
      studentText: params.studentText,
      timestamp: params.timestamp,
    });
    this.sessions.save(result.nextState);
    return result;
  }

  recordAction(params: {
    sessionId: string;
    action: SimulatorActionInput;
    timestamp?: string;
  }): SimulatorSessionState {
    const current = this.sessions.getById(params.sessionId);
    if (!current) {
      throw new Error(`Sesi '${params.sessionId}' tidak ditemukan.`);
    }
    const nextState = applySimulatorAction(
      current,
      params.action,
      params.timestamp,
    );
    this.sessions.save(nextState);
    return nextState;
  }

  finishSession(params: {
    sessionId: string;
    classification?: EndingClassification;
    summary?: string;
    timestamp?: string;
  }): SimulatorSessionState {
    const current = this.sessions.getById(params.sessionId);
    if (!current) {
      throw new Error(`Sesi '${params.sessionId}' tidak ditemukan.`);
    }
    const nextState = completeSimulatorSession({
      state: current,
      classification: params.classification ?? "SAFE",
      summary:
        params.summary ??
        "Siswa mengakhiri sesi simulasi secara mandiri.",
      timestamp: params.timestamp,
    });
    this.sessions.save(nextState);
    return nextState;
  }

  getSession(sessionId: string): SimulatorSessionState | null {
    return this.sessions.getById(sessionId);
  }
}

export function createIsolatedRuntime(): SimulatorRuntime {
  return new SimulatorRuntime(
    new UniversalConversationEngine(),
    new InMemorySessionManager(),
  );
}

export const defaultSimulatorRuntime = new SimulatorRuntime();
