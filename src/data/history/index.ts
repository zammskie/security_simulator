import type { MaterialRead, SimulationAttempt } from "../../types";
import { GENERATED_ATTEMPTS, GENERATED_MATERIAL_READS } from "./generator";
import { PREVIEW_ATTEMPTS, PREVIEW_MATERIAL_READS } from "./preview-student";

export { ASSIGNMENTS } from "./preview-student";

export const ATTEMPTS: SimulationAttempt[] = [...PREVIEW_ATTEMPTS, ...GENERATED_ATTEMPTS];
export const MATERIAL_READS: MaterialRead[] = [...PREVIEW_MATERIAL_READS, ...GENERATED_MATERIAL_READS];
