import type { SimulatorSessionState } from "../contracts/engine-contracts";
import type { ScenarioId } from "../engine/types";

/**
 * Antarmuka repository untuk penyimpanan sesi simulasi.
 * Disiapkan agar pada Tahap 04 dapat diimplementasikan menggunakan Supabase PostgreSQL.
 */
export interface SimulationSessionRepository {
  save(session: SimulatorSessionState): void;
  getById(sessionId: string): SimulatorSessionState | null;
  listByScenario(scenarioId: ScenarioId): SimulatorSessionState[];
  deleteById(sessionId: string): void;
  clearAll(): void;
}

export class InMemorySessionManager implements SimulationSessionRepository {
  private readonly sessions = new Map<string, SimulatorSessionState>();

  save(session: SimulatorSessionState): void {
    this.sessions.set(session.sessionId, session);
  }

  getById(sessionId: string): SimulatorSessionState | null {
    return this.sessions.get(sessionId) ?? null;
  }

  listByScenario(scenarioId: ScenarioId): SimulatorSessionState[] {
    return [...this.sessions.values()].filter((s) => s.scenarioId === scenarioId);
  }

  deleteById(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  clearAll(): void {
    this.sessions.clear();
  }
}

export const defaultSessionManager = new InMemorySessionManager();
