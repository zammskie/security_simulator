"use client";

import { useCallback } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  ChannelBadge,
  DifficultyBadge,
  EmptyState,
  FilterOption,
  OutcomeBar,
  ScenarioDevStatusBadge,
  SearchField,
  SegmentedFilter,
  ThreatCategoryBadge,
} from "@/components/ui";
import { useFilterState } from "@/hooks";
import type { ScenarioClassStat, ScenarioDevelopmentStatus, ScenarioSummary } from "@/types";
import { ScenarioIcon } from "./scenario-icon";

type StatusFilter = "all" | ScenarioDevelopmentStatus;

export function AdminScenariosCatalog({
  scenarios,
  statsByScenarioId,
  studentCount,
}: {
  scenarios: ScenarioSummary[];
  statsByScenarioId: Record<string, ScenarioClassStat>;
  studentCount: number;
}) {
  const predicate = useCallback(
    (item: ScenarioSummary, filter: StatusFilter, query: string) => {
      if (filter !== "all" && item.developmentStatus !== filter) return false;
      if (!query) return true;
      return (
        item.code.toLowerCase().includes(query) ||
        item.title.toLowerCase().includes(query) ||
        item.technique.toLowerCase().includes(query)
      );
    },
    [],
  );

  const { filter, setFilter, query, setQuery, filtered } = useFilterState(
    scenarios,
    "all" as StatusFilter,
    predicate,
  );

  const readyCount = scenarios.filter((s) => s.developmentStatus !== "PLANNED").length;
  const plannedCount = scenarios.filter((s) => s.developmentStatus === "PLANNED").length;

  const options: FilterOption<StatusFilter>[] = [
    { value: "all", label: "Semua (8)", count: scenarios.length },
    { value: "IMPLEMENTED", label: "Implemented (SC-01)", count: readyCount },
    { value: "PLANNED", label: "Planned", count: plannedCount },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedFilter
          options={options}
          value={filter}
          onChange={setFilter}
          ariaLabel="Filter status skenario"
        />
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Cari kode (SC-01), judul, atau kategori..."
          ariaLabel="Cari skenario"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Tidak ada skenario yang cocok"
          description="Coba ubah filter status atau kata kunci pencarian."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((scenario) => {
            const stat = statsByScenarioId[scenario.id];
            return (
              <article
                key={scenario.id}
                className="flex flex-col justify-between rounded-sm border border-ink-800 bg-ink-900 p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-800 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-sm border border-signal-500/40 bg-signal-950 text-signal-300">
                        <ScenarioIcon iconKey={scenario.iconKey} className="h-3.5 w-3.5" />
                      </span>
                      <span className="font-mono text-xs font-semibold text-signal-400">
                        {scenario.code}
                      </span>
                      <ChannelBadge channel={scenario.channel} />
                      <DifficultyBadge difficulty={scenario.difficulty} />
                    </div>
                    <ScenarioDevStatusBadge status={scenario.developmentStatus} />
                  </div>

                  <div className="mt-3">
                    <ThreatCategoryBadge category={scenario.category} />
                  </div>

                  <h2 className="mt-2.5 text-base font-semibold text-paper-100">
                    <Link
                      href={`/admin/scenarios/${scenario.id}`}
                      className="hover:text-signal-300"
                    >
                      {scenario.title}
                    </Link>
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-paper-300">{scenario.teaser}</p>
                </div>

                <div className="mt-5 space-y-3 border-t border-ink-800 pt-3.5">
                  {stat ? (
                    <div className="space-y-1.5">
                      <div className="flex justify-between font-mono text-[11px] text-paper-300">
                        <span>
                          Sesi Contoh Selesai: {stat.completedStudents}/{studentCount} siswa
                        </span>
                        <span>{scenario.stageCount} node</span>
                      </div>
                      <OutcomeBar counts={stat.outcomes} total={stat.completedStudents} />
                    </div>
                  ) : (
                    <p className="font-mono text-[11px] text-paper-400">
                      Status PLANNED — terdaftar di Scenario Registry ({scenario.stageCount} node
                      kerangka).
                    </p>
                  )}

                  <div className="flex justify-end">
                    <Link
                      href={`/admin/scenarios/${scenario.id}`}
                      className="inline-flex items-center gap-1.5 rounded-sm border border-ink-700 bg-ink-950 px-3 py-1.5 font-mono text-xs text-paper-100 transition-colors hover:border-signal-500/50 hover:text-signal-300"
                    >
                      <span>Tinjau Cetak Biru</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
