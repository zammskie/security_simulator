"use client";

import { IdCard, Sparkles } from "lucide-react";
import type { SimulationIdentityCardConfig } from "../scenarios/form-config-types";

export interface SimulationDataCardProps {
  variant: "briefing" | "form";
  config: SimulationIdentityCardConfig;
  onFillField?: (simCardKey: string, value: string) => void;
  onFillAllBaseFields?: () => void;
}

export function SimulationDataCard({
  variant,
  config,
  onFillField,
  onFillAllBaseFields,
}: SimulationDataCardProps) {
  if (variant === "briefing") {
    return (
      <div
        data-sim-identity-card="briefing"
        className="mt-4 rounded-2xl border border-brand/30 bg-brand-soft/60 p-3.5 text-left"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-brand">
          <IdCard className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{config.cardTitle}</span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-fg-muted">
          Gunakan identitas fiktif ini bila diminta mengisi data di dalam
          simulasi. Jangan pernah memakai data aslimu.
        </p>
        <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-xl border border-line bg-surface p-2.5 text-[11px]">
          {config.items.slice(0, 6).map((item) => (
            <div key={item.key} className="min-w-0">
              <dt className="truncate text-fg-muted">{item.label}</dt>
              <dd className="num-tabular truncate font-semibold text-fg">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    );
  }

  return (
    <div
      data-sim-identity-card="form"
      className="rounded-2xl border border-brand/35 bg-brand-soft/55 p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <IdCard className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <p className="truncate text-xs font-bold text-fg">
            {config.cardTitle}
          </p>
        </div>
        {onFillAllBaseFields && (
          <button
            type="button"
            data-sim-card-fill-base-btn="true"
            onClick={onFillAllBaseFields}
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-brand px-3 text-xs font-bold text-brand-ink transition-colors hover:bg-brand-hover"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Isi Kolom Dasar</span>
          </button>
        )}
      </div>

      <p className="mt-1 text-xs leading-relaxed text-fg-muted">
        {config.cardSubtitle}
      </p>

      <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {config.items.map((item) => (
          <button
            key={item.key}
            type="button"
            data-sim-card-fill-key={item.key}
            onClick={() => onFillField?.(item.key, item.value)}
            className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-left transition-colors hover:border-brand hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand"
          >
            <span className="min-w-0">
              <span className="block truncate text-[11px] text-fg-muted">
                {item.label}
              </span>
              <span className="num-tabular block truncate text-xs font-bold text-fg">
                {item.value}
              </span>
            </span>
            <span className="shrink-0 rounded-lg bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand">
              Isi
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
