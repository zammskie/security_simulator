import {
  type ApkStep,
  type FieldRiskIndo,
  type FieldStatusIndo,
  type SafeFieldMetadata,
  type ScreenContextEvent,
  type ScreenSurface,
  resolveServerFieldLabelAndRisk,
} from "./screen-context-schema";
import { APK_STEP_PROMPT_GUIDANCE } from "./apk-guided-steps";

export interface ScreenContextAggregateState {
  layar: ScreenSurface;
  langkah: ApkStep | null;
  /** True secara permanen begitu pemasangan APK dikonfirmasi (`installed` / `app_opened`). */
  apkInstalledConfirmed?: boolean;
  focusedFieldId: string | null;
  fields: Record<string, SafeFieldMetadata>;
  detik_diam: number;
  percobaan_gagal: number;
  consecutiveValidationErrors: number;
  aksi_terakhir: string | null;
  difficultyEpisodeId: number;
  offeredInCurrentEpisode: boolean;
  helpRequestedInCurrentEpisode: boolean;
  realDataWarningCount: number;
  updatedAtMs: number;
}

export interface PromptScreenContextField {
  id: string;
  label: string;
  status: FieldStatusIndo;
  risiko: FieldRiskIndo;
}

export interface PromptScreenContextPayload {
  layar: ScreenSurface;
  langkah: string | null;
  kolom: PromptScreenContextField[];
  detik_diam: number;
  percobaan_gagal: number;
  aksi_terakhir: string | null;
}

export type DifficultySignalReason =
  | "IDLE_20S"
  | "VALIDATION_ERRORS"
  | "HELP_BUTTON"
  | "CONFUSED_CHAT";

export interface DifficultySignalEvaluation {
  isDifficultyDetected: boolean;
  reason: DifficultySignalReason | null;
  alreadyOfferedInEpisode: boolean;
}

const SCREEN_OMNISCIENCE_RE =
  /\b(saya\s+(bisa\s+)?(lihat|melihat|pantau|memantau|amati|mengamati)\s+(di\s+)?layar(mu|nya|\s+kakak|\s+kamu|\s+hp)?|kelihatan\s+di\s+layar(mu|nya|\s+saya|\s+kamu|\s+kakak)?|terlihat\s+di\s+layar(mu|nya|\s+saya|\s+kamu|\s+kakak)?|tampak\s+di\s+layar(mu|nya|\s+saya|\s+hp|\s+kakak|\s+kamu)?|dari\s+layar\s+saya\s+terlihat|di\s+sini\s+(kelihatan|terlihat)\s+(layar|kolom))\b/i;

const FIRM_REFUSAL_OR_SUSPICION_RE =
  /\b(tidak\s+mau|gak\s+mau|ga\s+mau|nggak\s+mau|jangan|blokir|lapor(kan)?|penipu(an)?|modus|phishing|malware|virus|hoax|palsu)\b/i;

const STUDENT_CONFUSION_RE =
  /\b(bingung|gimana\s+(cara(nya)?|sih|nih|ya)|bagaimana\s+cara|cara\s+(bukanya|ngisinya|isinya|pasangnya|instalnya)\s+gimana|gak\s+ngerti|ga\s+ngerti|nggak\s+ngerti|tidak\s+ngerti|kurang\s+paham|gak\s+paham|ga\s+paham|susah\s+(ngisi|buka|pasang)|kok\s+gagal|gagal\s+terus|error\s+terus|eror\s+terus|tidak\s+bisa\s+(dibuka|diisi|dipasang)|ga\s+bisa\s+(dibuka|diisi|dipasang)|gak\s+bisa\s+(dibuka|diisi|dipasang)|maksudnya\s+gimana|kolom\s+(apa|yang\s+mana|yg\s+mana)|langkah\s+selanjutnya\s+apa|bantu\s+pandu)\b/i;

export function hasScreenOmniscienceClaim(text: string): boolean {
  return SCREEN_OMNISCIENCE_RE.test(text);
}

export function isStudentConfusionMessage(rawStudentText: string): boolean {
  const cleaned = rawStudentText.trim();
  if (!cleaned) return false;
  if (FIRM_REFUSAL_OR_SUSPICION_RE.test(cleaned)) return false;
  return STUDENT_CONFUSION_RE.test(cleaned);
}

export function createInitialScreenContextState(
  nowMs = Date.now(),
): ScreenContextAggregateState {
  return {
    layar: "chat",
    langkah: null,
    apkInstalledConfirmed: false,
    focusedFieldId: null,
    fields: {},
    detik_diam: 0,
    percobaan_gagal: 0,
    consecutiveValidationErrors: 0,
    aksi_terakhir: null,
    difficultyEpisodeId: 1,
    offeredInCurrentEpisode: false,
    helpRequestedInCurrentEpisode: false,
    realDataWarningCount: 0,
    updatedAtMs: nowMs,
  };
}

export function applyScreenEventsToState(
  prev: ScreenContextAggregateState | undefined,
  events: readonly ScreenContextEvent[],
  nowMs = Date.now(),
): ScreenContextAggregateState {
  const next: ScreenContextAggregateState = prev
    ? { ...prev, fields: { ...prev.fields } }
    : createInitialScreenContextState(nowMs);

  for (const ev of events) {
    const prevScreen = next.layar;
    const prevStep = next.langkah;
    next.layar = ev.screen;
    next.updatedAtMs = nowMs;

    if (ev.type === "screen_enter") {
      next.detik_diam = 0;
      next.aksi_terakhir = `masuk_layar:${ev.screen}`;
      if (
        next.offeredInCurrentEpisode &&
        ev.screen !== prevScreen &&
        ev.screen !== "chat"
      ) {
        next.difficultyEpisodeId += 1;
        next.offeredInCurrentEpisode = false;
        next.helpRequestedInCurrentEpisode = false;
        next.consecutiveValidationErrors = 0;
      }
    } else if (ev.type === "apk_step" && ev.apkStep) {
      next.langkah = ev.apkStep;
      if (ev.apkStep === "installed" || ev.apkStep === "app_opened") {
        next.apkInstalledConfirmed = true;
      }
      next.detik_diam = 0;
      next.aksi_terakhir = `langkah_apk:${ev.apkStep}`;
      if (next.offeredInCurrentEpisode && ev.apkStep !== prevStep) {
        next.difficultyEpisodeId += 1;
        next.offeredInCurrentEpisode = false;
        next.helpRequestedInCurrentEpisode = false;
      }
    } else if (ev.type === "field_focus" && ev.field) {
      next.focusedFieldId = ev.field.fieldId;
      next.fields[ev.field.fieldId] = { ...ev.field };
      next.detik_diam = 0;
      next.aksi_terakhir = `fokus_kolom:${ev.field.fieldId}`;
    } else if (ev.type === "field_status_change" && ev.field) {
      next.fields[ev.field.fieldId] = { ...ev.field };
      next.detik_diam = 0;
      next.aksi_terakhir = `ubah_kolom:${ev.field.fieldId}:${ev.field.status}`;
      if (ev.field.looksLikeRealData) {
        next.realDataWarningCount += 1;
      }
      if (ev.field.status === "terisi") {
        next.consecutiveValidationErrors = 0;
        if (next.offeredInCurrentEpisode) {
          next.difficultyEpisodeId += 1;
          next.offeredInCurrentEpisode = false;
          next.helpRequestedInCurrentEpisode = false;
        }
      }
    } else if (ev.type === "field_error" && ev.field) {
      next.fields[ev.field.fieldId] = { ...ev.field };
      next.detik_diam = 0;
      next.percobaan_gagal += 1;
      next.consecutiveValidationErrors =
        ev.consecutiveValidationErrors !== undefined
          ? Math.max(
              next.consecutiveValidationErrors + 1,
              ev.consecutiveValidationErrors,
            )
          : next.consecutiveValidationErrors + 1;
      next.aksi_terakhir = `kesalahan_kolom:${ev.field.fieldId}`;
      if (ev.field.looksLikeRealData) {
        next.realDataWarningCount += 1;
      }
    } else if (ev.type === "submit_attempt") {
      next.detik_diam = 0;
      if (ev.failedSubmitCount !== undefined) {
        next.percobaan_gagal = Math.max(
          next.percobaan_gagal,
          ev.failedSubmitCount,
        );
      } else {
        next.percobaan_gagal += 1;
      }
      if (ev.consecutiveValidationErrors !== undefined) {
        next.consecutiveValidationErrors = Math.max(
          next.consecutiveValidationErrors,
          ev.consecutiveValidationErrors,
        );
      }
      next.aksi_terakhir = "coba_kirim_formulir";
    } else if (ev.type === "idle_tick") {
      if (ev.idleSeconds !== undefined) {
        next.detik_diam = Math.max(next.detik_diam, ev.idleSeconds);
      }
      next.aksi_terakhir = `diam:${next.detik_diam}d`;
    } else if (ev.type === "help_requested") {
      next.detik_diam = 0;
      next.helpRequestedInCurrentEpisode = true;
      next.aksi_terakhir = "butuh_bantuan";
    }
  }

  return next;
}

export function markDifficultyEpisodeOffered(
  prev: ScreenContextAggregateState | undefined,
  nowMs = Date.now(),
): ScreenContextAggregateState {
  const base = prev
    ? { ...prev, fields: { ...prev.fields } }
    : createInitialScreenContextState(nowMs);
  return {
    ...base,
    offeredInCurrentEpisode: true,
    helpRequestedInCurrentEpisode: false,
    updatedAtMs: nowMs,
  };
}

export function buildPromptScreenContext(
  state: ScreenContextAggregateState,
): PromptScreenContextPayload {
  const kolom: PromptScreenContextField[] = Object.keys(state.fields)
    .sort()
    .map((fieldId) => {
      const f = state.fields[fieldId]!;
      const resolved = resolveServerFieldLabelAndRisk(fieldId, f.risk);
      return {
        id: fieldId,
        label: resolved.label,
        status: f.status,
        risiko: resolved.risiko,
      };
    });

  return {
    layar: state.layar,
    langkah: state.langkah,
    kolom,
    detik_diam: state.detik_diam,
    percobaan_gagal: state.percobaan_gagal,
    aksi_terakhir: state.aksi_terakhir,
  };
}

export function formatScreenContextPromptBlock(
  state: ScreenContextAggregateState | undefined,
): string {
  if (!state) return "";
  const payload = buildPromptScreenContext(state);
  const apkGuidance =
    state.layar === "apk_install" && state.langkah
      ? APK_STEP_PROMPT_GUIDANCE[state.langkah]
      : null;
  const formFocusNote =
    state.layar === "form" && state.focusedFieldId
      ? resolveServerFieldLabelAndRisk(
          state.focusedFieldId,
          state.fields[state.focusedFieldId]?.risk ?? "sedang",
        ).label
      : null;

  return [
    "KONTEKS LAYAR SISWA (RINGKAS, TANPA DATA MENTAH):",
    JSON.stringify(payload),
    ...(apkGuidance
      ? [
          `PANDUAN LANGKAH APK AKTIF (${state.langkah} — ${apkGuidance.stepLabel}):`,
          `- Isi layar yang sedang tampil: ${apkGuidance.visibleSummary}`,
          `- Tujuan pemanduan bersyarat: ${apkGuidance.conditionalGoal}`,
          `- Tekanan panik wajar pada langkah ini: sarankan panic_delta sekitar ${apkGuidance.panicPressureHint} (maksimal 30).`,
        ]
      : []),
    ...(state.layar === "form"
      ? [
          "PANDUAN FORMULIR AKTIF:",
          ...(formFocusNote
            ? [`- Kolom yang sedang difokuskan siswa: ${formFocusNote}.`]
            : []),
          "- Pandu pengisian secara bersyarat sesuai daftar `kolom` di atas (tanyakan apakah kolom tersebut sudah muncul/diisi). DILARANG menyebut .apk atau kolom yang tidak ada di `kolom`.",
        ]
      : []),
    "- ATURAN PEMANDUAN KETAT:",
    "  * DILARANG KERAS mengaku melihat layar siswa (ini BUKAN skenario akses jarak jauh). Jangan pernah mengatakan 'saya lihat di layar', 'kelihatan di layarmu', atau 'terlihat masih kosong di sini'.",
    "  * Pandu menggunakan kalimat bersyarat atau pertanyaan alami sesuai `layar`, `langkah`, dan `kolom` di atas (contoh: 'Sudah muncul pilihan izinnya Kak? Kalau muncul, tekan izinkan ya' atau 'Sudah sampai kolom nomor HP? Diisi dulu ya').",
    "  * DILARANG menyebut nama kolom (mis. rekening, OTP, PIN, NIS, kata sandi) atau langkah layar yang TIDAK tercantum pada konteks di atas.",
  ].join("\n");
}

export function evaluateDifficultySignal(params: {
  screenContext?: ScreenContextAggregateState;
  rawStudentText?: string;
  isGuidanceContextActive?: boolean;
}): DifficultySignalEvaluation {
  const ctx = params.screenContext;
  const alreadyOfferedInEpisode = Boolean(ctx?.offeredInCurrentEpisode);

  if (ctx?.helpRequestedInCurrentEpisode) {
    return {
      isDifficultyDetected: true,
      reason: "HELP_BUTTON",
      alreadyOfferedInEpisode,
    };
  }

  if (
    ctx &&
    (ctx.consecutiveValidationErrors >= 2 || ctx.percobaan_gagal >= 2)
  ) {
    return {
      isDifficultyDetected: true,
      reason: "VALIDATION_ERRORS",
      alreadyOfferedInEpisode,
    };
  }

  if (
    ctx &&
    (ctx.layar === "form" || ctx.layar === "apk_install") &&
    ctx.detik_diam >= 20
  ) {
    return {
      isDifficultyDetected: true,
      reason: "IDLE_20S",
      alreadyOfferedInEpisode,
    };
  }

  if (
    params.isGuidanceContextActive !== false &&
    params.rawStudentText &&
    isStudentConfusionMessage(params.rawStudentText)
  ) {
    return {
      isDifficultyDetected: true,
      reason: "CONFUSED_CHAT",
      alreadyOfferedInEpisode,
    };
  }

  return {
    isDifficultyDetected: false,
    reason: null,
    alreadyOfferedInEpisode,
  };
}
