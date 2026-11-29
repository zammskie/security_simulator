export const PREVIEW_ROLE_COOKIE = "sas_preview_role";
export const PREVIEW_STUDENT_COOKIE = "sas_preview_student";
export const PREVIEW_MATERIALS_COOKIE = "sas_completed_materials";

/**
 * Role preview aktif otomatis di mode development (`npm run dev`).
 * Pada build produksi, hanya aktif bila `ENABLE_ROLE_PREVIEW=true` disetel eksplisit.
 */
export function isRolePreviewEnabled(): boolean {
  if (process.env.NODE_ENV === "development") {
    return true;
  }
  return process.env.ENABLE_ROLE_PREVIEW === "true";
}
