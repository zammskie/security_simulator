import type { AppServices } from "./contracts";
import { mockServices } from "./mock";

export type {
  AppServices,
  AuthService,
  ConversationEngine,
  ConversationTurnInput,
  ConversationTurnOutput,
  MaterialService,
  ProgressService,
  ScenarioService,
} from "./contracts";

/**
 * Titik akses tunggal ke service layer.
 * Pada Tahap 4, fungsi ini dapat memilih implementasi Supabase berdasarkan konfigurasi server.
 */
export function getServices(): AppServices {
  return mockServices;
}
