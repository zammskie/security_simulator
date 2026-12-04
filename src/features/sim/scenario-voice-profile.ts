/**
 * Profil suara telepon per skenario (hanya dipakai di sisi server).
 * SC-01 (Andi) memakai konfigurasi global `VOICE_*`; skenario lain wajib punya suara sendiri
 * agar tidak terdengar sama dengan suara kurir SC-01 dan tidak memakai kloning suara Andi.
 */
export interface ScenarioVoiceProfile {
  voiceName: string;
  voiceStyle: string;
  /** ID suara ElevenLabs khusus skenario (kosong = tidak ada, jangan pinjam suara Andi). */
  voiceId: string;
}

export const SC02_DEFAULT_GEMINI_VOICE = "Kore";

export const SC02_DEFAULT_VOICE_STYLE =
  "Ucapkan dalam bahasa Indonesia dengan logat orang Indonesia sehari-hari, suara perempuan dewasa admin ruang staf sekolah, nada sopan, resmi, tegas, dan sedikit terburu-buru seperti sedang mengejar tenggat rekap data.";

/**
 * Mengembalikan profil suara khusus skenario, atau `null` bila skenario memakai suara global (SC-01).
 */
export function resolveScenarioVoiceProfile(
  scenarioId: string | undefined,
  env: Record<string, string | undefined> = process.env,
): ScenarioVoiceProfile | null {
  if (scenarioId === "SC-02") {
    return {
      voiceName:
        (env.VOICE_NAME_SC02 ?? "").trim() || SC02_DEFAULT_GEMINI_VOICE,
      voiceStyle:
        (env.VOICE_STYLE_SC02 ?? "").trim() || SC02_DEFAULT_VOICE_STYLE,
      voiceId: (env.VOICE_ID_SC02 ?? "").trim(),
    };
  }
  return null;
}
