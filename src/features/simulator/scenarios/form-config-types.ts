import type { FieldRiskIndo } from "../screen-context/screen-context-schema";

/**
 * Kontrak konfigurasi formulir data generik berbasis data (data-driven)
 * agar SC-02, SC-03, dan skenario berikutnya memakai satu pola yang sama
 * tanpa hardcode kolom atau identitas fiktif di komponen UI.
 */

export type SimFormFieldInputType =
  | "text"
  | "numeric"
  | "tel"
  | "email"
  | "password";

export interface SimulationIdentityCardItem {
  key: string;
  label: string;
  value: string;
  maskInPreview?: boolean;
}

export interface SimulationIdentityCardConfig {
  cardTitle: string;
  cardSubtitle: string;
  items: readonly SimulationIdentityCardItem[];
}

export interface ScenarioFormFieldConfig {
  /** Harus cocok dengan id kolom kanonik di `screen-context-schema.ts`. */
  fieldId: string;
  label: string;
  placeholder: string;
  inputType: SimFormFieldInputType;
  risk: FieldRiskIndo;
  /** Kunci item pada `SimulationIdentityCardConfig.items` untuk isi satu ketukan. */
  simCardKey?: string;
  /** Menandai apakah kolom termasuk kelompok data dasar (rendah/sedang). */
  requiredBase?: boolean;
  minLength?: number;
  maxLength?: number;
  helperNote?: string;
}

export interface ScenarioFormForensicMeta {
  fakeUrl: string;
  domainLabel: string;
  protocolNote: string;
  domainAgeNote: string;
  officialExpectationNote: string;
  /** Kesimpulan forensik — HANYA tampil di Mode Edukasi, TIDAK di Mode Asesmen. */
  eduDomainVerdict: string;
  fileInspectionTitle: string;
  fileInspectionFacts: readonly string[];
  /** Kesimpulan properti formulir — HANYA tampil di Mode Edukasi, TIDAK di Mode Asesmen. */
  eduFileVerdict: string;
}

export interface ScenarioFormConfig {
  formTitle: string;
  formSubtitle: string;
  deadlineBannerText: string;
  paymentSummaryLine?: string;
  submitPrimaryLabel: string;
  submitBaseOnlyLabel: string;
  cancelLabel: string;
  highRiskEmptyPrompt: string;
  fixedSimulationNotice: "Ini simulasi. Jangan isi data aslimu; pakai Kartu Data Simulasi.";
  simulationCard: SimulationIdentityCardConfig;
  forensics: ScenarioFormForensicMeta;
  fields: readonly ScenarioFormFieldConfig[];
}
