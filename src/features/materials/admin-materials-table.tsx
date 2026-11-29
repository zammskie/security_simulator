"use client";

import { useCallback } from "react";
import {
  EmptyState,
  FilterOption,
  PublishBadge,
  SearchField,
  SegmentedFilter,
} from "@/components/ui";
import { useFilterState } from "@/hooks";
import { formatDate } from "@/lib/format";
import type { MaterialSummary, PublishStatus } from "@/types";

type StatusFilter = "all" | PublishStatus;

export function AdminMaterialsTable({
  materials,
  scenarioCodeById,
}: {
  materials: MaterialSummary[];
  scenarioCodeById: Record<string, string>;
}) {
  const predicate = useCallback(
    (item: MaterialSummary, filter: StatusFilter, query: string) => {
      if (filter !== "all" && item.status !== filter) return false;
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.summary.toLowerCase().includes(query)
      );
    },
    [],
  );

  const { filter, setFilter, query, setQuery, filtered } = useFilterState(
    materials,
    "all" as StatusFilter,
    predicate,
  );

  const publishedCount = materials.filter((m) => m.status === "published").length;
  const draftCount = materials.filter((m) => m.status === "draft").length;

  const options: FilterOption<StatusFilter>[] = [
    { value: "all", label: "Semua", count: materials.length },
    { value: "published", label: "Terbit", count: publishedCount },
    { value: "draft", label: "Draf", count: draftCount },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedFilter
          options={options}
          value={filter}
          onChange={setFilter}
          ariaLabel="Filter status materi"
        />
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Cari judul atau ringkasan materi..."
          ariaLabel="Cari materi"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Tidak ada materi yang cocok"
          description="Ubah kata kunci pencarian atau pilih filter status lain."
        />
      ) : (
        <div className="overflow-x-auto rounded-sm border border-ink-800 bg-ink-900">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-ink-800 bg-ink-950 font-mono text-[11px] uppercase tracking-wider text-paper-400">
                <th className="px-4 py-3">Urutan</th>
                <th className="px-4 py-3">Judul & Ringkasan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Durasi</th>
                <th className="px-4 py-3">Skenario Terkait</th>
                <th className="px-4 py-3">Diperbarui</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-800">
              {filtered.map((material) => (
                <tr key={material.id} className="hover:bg-ink-850">
                  <td className="px-4 py-3.5 align-top font-mono text-signal-400">
                    MOD-{String(material.order).padStart(2, "0")}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <p className="font-semibold text-paper-100">{material.title}</p>
                    <p className="mt-1 max-w-xl text-paper-300">{material.summary}</p>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <PublishBadge status={material.status} />
                  </td>
                  <td className="px-4 py-3.5 align-top font-mono text-paper-200">
                    {material.readingMinutes} mnt
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    {material.relatedScenarioIds.length === 0 ? (
                      <span className="font-mono text-paper-400">—</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {material.relatedScenarioIds.map((id) => (
                          <span
                            key={id}
                            className="rounded-xs border border-ink-700 bg-ink-950 px-1.5 py-0.5 font-mono text-[11px] text-paper-200"
                          >
                            {scenarioCodeById[id] ?? id}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top font-mono text-paper-300">
                    {formatDate(material.updatedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
