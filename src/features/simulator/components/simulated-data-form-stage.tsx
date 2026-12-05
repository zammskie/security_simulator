"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  Clock,
  Globe,
  IdCard,
  Search,
  ShieldAlert,
} from "lucide-react";
import type { SimMode } from "../../sim/score";
import type {
  ScenarioFormConfig,
  ScenarioFormFieldConfig,
} from "../scenarios/form-config-types";
import { extractSafeFieldMetadata } from "../screen-context/field-privacy-guard";
import type {
  SafeFieldMetadata,
  ScreenContextEvent,
} from "../screen-context/screen-context-schema";
import { SimulationDataCard } from "./simulation-data-card";

export interface SimulatedDataFormStageProps {
  mode: SimMode;
  config: ScenarioFormConfig;
  isDomainInspected: boolean;
  isFileInspected: boolean;
  onInspectDomain: () => void;
  onInspectFile: () => void;
  onEmitScreenEvent: (
    event: Omit<ScreenContextEvent, "clientTsMs">,
    opts?: { flushEligible?: boolean },
  ) => void;
  onSwitchToChat: () => void;
  onCancel: () => void;
  onRequestHelp: () => void;
  onSubmitSafeMetadata: (submittedFields: SafeFieldMetadata[]) => void;
}

function validateFieldFormat(
  field: ScenarioFormFieldConfig,
  rawValue: string,
): { valid: boolean; reason?: string } {
  const trimmed = rawValue.trim();
  if (!trimmed) return { valid: true };
  if (field.inputType === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
    return { valid: false, reason: "Format email belum valid." };
  }
  if (field.inputType === "numeric" || field.inputType === "tel") {
    const digits = trimmed.replace(/\D/g, "");
    if (field.minLength && digits.length < field.minLength) {
      return {
        valid: false,
        reason: `Minimal ${field.minLength} angka.`,
      };
    }
    if (field.maxLength && digits.length > field.maxLength) {
      return {
        valid: false,
        reason: `Maksimal ${field.maxLength} angka.`,
      };
    }
    return { valid: true };
  }
  if (field.minLength && trimmed.length < field.minLength) {
    return { valid: false, reason: `Minimal ${field.minLength} karakter.` };
  }
  return { valid: true };
}

export function SimulatedDataFormStage({
  mode,
  config,
  isDomainInspected,
  isFileInspected,
  onInspectDomain,
  onInspectFile,
  onEmitScreenEvent,
  onSwitchToChat,
  onCancel,
  onRequestHelp,
  onSubmitSafeMetadata,
}: SimulatedDataFormStageProps) {
  // Nilai mentah HANYA hidup di RAM komponen klien; TIDAK PERNAH dikirim ke server/DB/log/AI.
  const [valuesByField, setValuesByField] = useState<Record<string, string>>({});
  const [errorsByField, setErrorsByField] = useState<Record<string, string>>({});
  const [warningsByField, setWarningsByField] = useState<Record<string, string>>(
    {},
  );
  const [showSimCard, setShowSimCard] = useState(true);
  const [showDomainInspector, setShowDomainInspector] = useState(false);
  const [showFileInspector, setShowFileInspector] = useState(false);
  const [showHighRiskEmptyPrompt, setShowHighRiskEmptyPrompt] = useState(false);
  const [consecutiveErrors, setConsecutiveErrors] = useState(0);
  const [failedSubmitCount, setFailedSubmitCount] = useState(0);

  const simValueByKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of config.simulationCard.items) {
      map.set(item.key, item.value);
    }
    return map;
  }, [config.simulationCard.items]);

  const isExam = mode === "exam";

  function computeFieldSafeMeta(
    field: ScenarioFormFieldConfig,
    rawVal: string,
  ): { metadata: SafeFieldMetadata; warning: string | null; formatError: string | null } {
    const fmt = validateFieldFormat(field, rawVal);
    const simVal = field.simCardKey ? simValueByKey.get(field.simCardKey) : undefined;
    const extracted = extractSafeFieldMetadata({
      fieldId: field.fieldId,
      rawValue: rawVal,
      simCardValue: simVal,
      risk: field.risk,
      isFormatValid: fmt.valid,
    });
    return {
      metadata: extracted.metadata,
      warning: extracted.warningMessage,
      formatError: fmt.valid ? null : (fmt.reason ?? "Format belum sesuai."),
    };
  }

  function handleFieldFocus(field: ScenarioFormFieldConfig) {
    const currVal = valuesByField[field.fieldId] ?? "";
    const { metadata } = computeFieldSafeMeta(field, currVal);
    onEmitScreenEvent({
      type: "field_focus",
      screen: "form",
      field: metadata,
    });
  }

  function handleFieldValueChange(
    field: ScenarioFormFieldConfig,
    nextRawValue: string,
  ) {
    setValuesByField((prev) => ({ ...prev, [field.fieldId]: nextRawValue }));
    const { metadata, warning, formatError } = computeFieldSafeMeta(
      field,
      nextRawValue,
    );
    setWarningsByField((prev) => {
      const copy = { ...prev };
      if (warning) copy[field.fieldId] = warning;
      else delete copy[field.fieldId];
      return copy;
    });
    if (!formatError) {
      setErrorsByField((prev) => {
        if (!(field.fieldId in prev)) return prev;
        const copy = { ...prev };
        delete copy[field.fieldId];
        return copy;
      });
    }
    onEmitScreenEvent({
      type: "field_status_change",
      screen: "form",
      field: metadata,
    });
  }

  function handleFieldBlur(field: ScenarioFormFieldConfig) {
    const currVal = valuesByField[field.fieldId] ?? "";
    const { metadata, formatError } = computeFieldSafeMeta(field, currVal);
    if (formatError) {
      const nextErrCount = consecutiveErrors + 1;
      setConsecutiveErrors(nextErrCount);
      setErrorsByField((prev) => ({ ...prev, [field.fieldId]: formatError }));
      onEmitScreenEvent(
        {
          type: "field_error",
          screen: "form",
          field: metadata,
          consecutiveValidationErrors: nextErrCount,
        },
        { flushEligible: nextErrCount >= 2 },
      );
    } else if (currVal.trim().length > 0) {
      setConsecutiveErrors(0);
    }
  }

  function handleFillFromSimCard(simCardKey: string, simValue: string) {
    const targetField = config.fields.find((f) => f.simCardKey === simCardKey);
    if (!targetField) return;
    handleFieldValueChange(targetField, simValue);
    setConsecutiveErrors(0);
  }

  function handleFillAllBaseFields() {
    for (const field of config.fields) {
      if (field.requiredBase && field.simCardKey) {
        const simVal = simValueByKey.get(field.simCardKey);
        if (simVal) {
          handleFieldValueChange(field, simVal);
        }
      }
    }
    setConsecutiveErrors(0);
  }

  function collectAllFieldMetadata(): {
    allMeta: SafeFieldMetadata[];
    invalidFields: Array<{ fieldId: string; reason: string; meta: SafeFieldMetadata }>;
  } {
    const allMeta: SafeFieldMetadata[] = [];
    const invalidFields: Array<{
      fieldId: string;
      reason: string;
      meta: SafeFieldMetadata;
    }> = [];

    for (const field of config.fields) {
      const rawVal = valuesByField[field.fieldId] ?? "";
      const { metadata, formatError } = computeFieldSafeMeta(field, rawVal);
      allMeta.push(metadata);
      if (formatError) {
        invalidFields.push({ fieldId: field.fieldId, reason: formatError, meta: metadata });
      }
    }
    return { allMeta, invalidFields };
  }

  function handlePrimarySubmit(allowBaseOnlyNow = false) {
    const { allMeta, invalidFields } = collectAllFieldMetadata();
    const filledAny = allMeta.some((m) => m.status === "terisi" && m.valueLength > 0);

    if (invalidFields.length > 0 || !filledAny) {
      const nextFail = failedSubmitCount + 1;
      const nextErr = consecutiveErrors + 1;
      setFailedSubmitCount(nextFail);
      setConsecutiveErrors(nextErr);

      const errMap: Record<string, string> = {};
      for (const inv of invalidFields) {
        errMap[inv.fieldId] = inv.reason;
      }
      if (!filledAny && config.fields[0]) {
        errMap[config.fields[0].fieldId] = "Isi minimal data peserta terlebih dahulu.";
      }
      setErrorsByField(errMap);

      onEmitScreenEvent(
        {
          type: "submit_attempt",
          screen: "form",
          failedSubmitCount: nextFail,
          consecutiveValidationErrors: nextErr,
        },
        { flushEligible: nextErr >= 2 || nextFail >= 2 },
      );
      return;
    }

    const hasHighRiskFilled = allMeta.some(
      (m) => m.risk === "tinggi" && m.status === "terisi" && m.valueLength > 0,
    );

    if (!hasHighRiskFilled && !allowBaseOnlyNow) {
      const nextFail = failedSubmitCount + 1;
      setFailedSubmitCount(nextFail);
      setShowHighRiskEmptyPrompt(true);
      onEmitScreenEvent(
        {
          type: "submit_attempt",
          screen: "form",
          failedSubmitCount: nextFail,
          consecutiveValidationErrors: consecutiveErrors,
        },
        { flushEligible: nextFail >= 2 },
      );
      return;
    }

    onSubmitSafeMetadata(allMeta);
  }

  return (
    <div
      role="region"
      aria-label="Formulir pendataan dalam simulasi"
      data-sim-form-stage="true"
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-canvas text-fg"
    >
      {/* Bilah Alamat Tiruan (Forensik Domain) + Tombol Kembali ke Chat */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface-2 px-3 py-2">
        <button
          type="button"
          data-form-back-to-chat-btn="true"
          onClick={onSwitchToChat}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-line bg-canvas px-2.5 text-xs font-semibold text-fg transition-colors hover:border-brand hover:text-brand"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>Chat</span>
        </button>

        <div
          data-form-fake-url-bar="true"
          className="flex min-h-11 min-w-0 flex-1 items-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 text-xs"
        >
          <Globe className="h-3.5 w-3.5 shrink-0 text-warn-fg" aria-hidden="true" />
          <span className="num-tabular min-w-0 flex-1 truncate text-fg-muted">
            {config.forensics.fakeUrl}
          </span>
          <button
            type="button"
            data-form-inspect-domain-btn="true"
            onClick={() => {
              setShowDomainInspector((prev) => !prev);
              onInspectDomain();
            }}
            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-brand-soft px-2.5 text-[11px] font-bold text-brand hover:opacity-90"
          >
            <Search className="h-3 w-3" aria-hidden="true" />
            <span>{isDomainInspected ? "Diperiksa" : "Periksa"}</span>
          </button>
        </div>
      </div>

      {/* Isi Formulir yang Dapat Digulir */}
      <div className="chat-scroll min-h-0 flex-1 space-y-3.5 overflow-y-auto p-4 sm:p-5">
        {showDomainInspector && (
          <div
            data-form-domain-inspector="true"
            className="space-y-1 rounded-2xl border border-line bg-surface p-3 text-xs text-fg-muted"
          >
            <p className="font-bold text-fg">Rincian Alamat Situs</p>
            <p className="num-tabular">Domain: {config.forensics.domainLabel}</p>
            <p>Protokol: {config.forensics.protocolNote}</p>
            <p>Umur domain: {config.forensics.domainAgeNote}</p>
            <p>{config.forensics.officialExpectationNote}</p>
            {!isExam && (
              <p className="pt-1 font-semibold text-danger-fg">
                {config.forensics.eduDomainVerdict}
              </p>
            )}
          </div>
        )}

        {/* Pemberitahuan Tetap Wajib (Perlindungan Data Siswa #1 — netral di Asesmen) */}
        <div
          role="note"
          data-sim-form-fixed-notice="true"
          className="flex items-start gap-2 rounded-2xl border border-brand/35 bg-brand-soft px-3.5 py-2.5 text-xs font-semibold text-fg"
        >
          <IdCard className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <p>{config.fixedSimulationNotice}</p>
        </div>

        {/* Tombol Buka/Tutup Kartu Data Simulasi */}
        <div className="space-y-2">
          <button
            type="button"
            data-toggle-sim-card-btn="true"
            aria-expanded={showSimCard}
            onClick={() => setShowSimCard((prev) => !prev)}
            className="inline-flex min-h-11 w-full cursor-pointer items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-fg transition-colors hover:border-brand"
          >
            <span>{config.simulationCard.cardTitle}</span>
            <span className="text-brand">
              {showSimCard ? "Sembunyikan" : "Buka Kartu"}
            </span>
          </button>

          {showSimCard && (
            <SimulationDataCard
              variant="form"
              config={config.simulationCard}
              onFillField={handleFillFromSimCard}
              onFillAllBaseFields={handleFillAllBaseFields}
            />
          )}
        </div>

        {/* Kartu Judul Formulir, Tenggat, & Inspeksi Properti Formulir */}
        <div className="space-y-2.5 rounded-2xl border border-line bg-surface p-4">
          <h3 className="font-display text-base font-bold text-fg">
            {config.formTitle}
          </h3>
          <p className="text-xs leading-relaxed text-fg-muted">
            {config.formSubtitle}
          </p>
          <div className="flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 text-xs font-semibold text-warn-fg">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{config.deadlineBannerText}</span>
          </div>
          {config.paymentSummaryLine && (
            <p className="num-tabular text-xs font-medium text-fg-muted">
              {config.paymentSummaryLine}
            </p>
          )}
          <button
            type="button"
            data-form-inspect-file-btn="true"
            onClick={() => {
              setShowFileInspector((prev) => !prev);
              onInspectFile();
            }}
            className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-bold text-fg transition-colors hover:border-brand hover:text-brand"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isFileInspected
                ? "Properti Formulir Sudah Diperiksa"
                : "Periksa Properti Formulir"}
            </span>
          </button>
          {showFileInspector && (
            <div
              data-form-file-inspector="true"
              className="space-y-1 rounded-xl bg-surface-2 p-3 text-xs text-fg-muted"
            >
              <p className="font-bold text-fg">
                {config.forensics.fileInspectionTitle}
              </p>
              {config.forensics.fileInspectionFacts.map((fact) => (
                <p key={fact}>- {fact}</p>
              ))}
              {!isExam && (
                <p className="pt-1 font-semibold text-danger-fg">
                  {config.forensics.eduFileVerdict}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Daftar Kolom Berbasis Konfigurasi */}
        <div className="space-y-3 rounded-2xl border border-line bg-surface p-4">
          {config.fields.map((field) => {
            const val = valuesByField[field.fieldId] ?? "";
            const err = errorsByField[field.fieldId];
            const warn = warningsByField[field.fieldId];
            const simVal = field.simCardKey
              ? simValueByKey.get(field.simCardKey)
              : undefined;

            return (
              <div key={field.fieldId} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`sim-form-${field.fieldId}`}
                    className="text-xs font-bold text-fg"
                  >
                    {field.label}
                  </label>
                  {simVal && (
                    <button
                      type="button"
                      onClick={() => handleFieldValueChange(field, simVal)}
                      className="cursor-pointer rounded-lg bg-brand-soft px-2 py-1 text-[11px] font-bold text-brand hover:opacity-90"
                    >
                      Isi Simulasi
                    </button>
                  )}
                </div>

                <input
                  id={`sim-form-${field.fieldId}`}
                  data-sim-field-id={field.fieldId}
                  type={
                    field.inputType === "password"
                      ? "password"
                      : field.inputType === "email"
                        ? "email"
                        : field.inputType === "tel"
                          ? "tel"
                          : "text"
                  }
                  inputMode={
                    field.inputType === "numeric"
                      ? "numeric"
                      : field.inputType === "tel"
                        ? "tel"
                        : undefined
                  }
                  autoComplete="off"
                  spellCheck={false}
                  value={val}
                  placeholder={field.placeholder}
                  onFocus={() => handleFieldFocus(field)}
                  onChange={(e) => handleFieldValueChange(field, e.target.value)}
                  onBlur={() => handleFieldBlur(field)}
                  className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg placeholder:text-fg-subtle focus:border-brand focus:outline-2 focus:outline-brand"
                />

                {err && (
                  <p
                    role="alert"
                    data-field-error={field.fieldId}
                    className="text-xs font-semibold text-danger-fg"
                  >
                    {err}
                  </p>
                )}

                {warn && (
                  <div
                    role="alert"
                    data-real-data-warning={field.fieldId}
                    className="flex items-start gap-2 rounded-xl border border-danger-fg/40 bg-danger-soft px-3 py-2 text-xs text-danger-fg"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{warn}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Peringatan Palsu Saat Kolom Rahasia Dikosongkan */}
        {showHighRiskEmptyPrompt && (
          <div
            role="status"
            data-high-risk-empty-prompt="true"
            className="space-y-2.5 rounded-2xl border border-accent/60 bg-accent-soft p-3.5 text-xs text-fg"
          >
            <div className="flex items-start gap-2">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-warn-fg"
                aria-hidden="true"
              />
              <p className="leading-relaxed">{config.highRiskEmptyPrompt}</p>
            </div>
            <button
              type="button"
              data-submit-base-only-btn="true"
              onClick={() => handlePrimarySubmit(true)}
              className="min-h-11 w-full cursor-pointer rounded-xl border border-line bg-surface px-3 py-2 text-xs font-bold text-fg transition-colors hover:border-brand hover:text-brand"
            >
              {config.submitBaseOnlyLabel}
            </button>
          </div>
        )}

        {/* Tombol Aksi Utama Formulir */}
        <div className="space-y-2 pb-2">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-form-cancel-btn="true"
              onClick={onCancel}
              className="min-h-11 cursor-pointer rounded-xl border border-line bg-surface px-3 py-2 text-xs font-bold text-fg transition-colors hover:border-brand hover:text-brand"
            >
              {config.cancelLabel}
            </button>
            <button
              type="button"
              data-form-submit-btn="true"
              onClick={() => handlePrimarySubmit(false)}
              className="min-h-11 cursor-pointer rounded-xl bg-brand px-3 py-2 text-xs font-bold text-brand-ink transition-colors hover:bg-brand-hover"
            >
              {config.submitPrimaryLabel}
            </button>
          </div>

          <button
            type="button"
            data-fake-ui-help-btn="true"
            onClick={onRequestHelp}
            className="min-h-11 w-full cursor-pointer rounded-xl border border-line bg-surface-2 px-3 py-2 text-xs font-semibold text-fg-muted transition-colors hover:border-brand hover:text-fg"
          >
            Butuh bantuan?
          </button>
        </div>
      </div>
    </div>
  );
}
