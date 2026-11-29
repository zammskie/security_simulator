import type {
  SimulatorEventPayloads,
  SimulatorEventRecord,
  SimulatorEventType,
} from "../contracts/event-contracts";
import type { ScenarioId } from "./types";

/**
 * Manajer Event Terpusat (`EventManager`).
 * Menjamin bahwa riwayat event bersifat append-only (immutable) dan tidak pernah
 * ditimpa secara diam-diam oleh perubahan state berikutnya.
 */
export function createSimulatorEvent<T extends SimulatorEventType>(params: {
  id: string;
  timestamp: string;
  scenarioId: ScenarioId;
  sessionId: string;
  type: T;
  label: string;
  data: SimulatorEventPayloads[T];
}): SimulatorEventRecord<T> {
  return {
    id: params.id,
    timestamp: params.timestamp,
    scenarioId: params.scenarioId,
    sessionId: params.sessionId,
    type: params.type,
    label: params.label,
    data: params.data,
  };
}

export function appendSimulatorEvents(
  history: readonly SimulatorEventRecord[],
  newEvents: readonly SimulatorEventRecord[],
): SimulatorEventRecord[] {
  return [...history, ...newEvents];
}

export function filterEventsByType<T extends SimulatorEventType>(
  history: readonly SimulatorEventRecord[],
  type: T,
): SimulatorEventRecord<T>[] {
  return history.filter((ev): ev is SimulatorEventRecord<T> => ev.type === type);
}

export function hasEventTypeOccurred(
  history: readonly SimulatorEventRecord[],
  type: SimulatorEventType,
): boolean {
  return history.some((ev) => ev.type === type);
}
