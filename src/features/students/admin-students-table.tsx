"use client";

import { useCallback } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  Badge,
  EmptyState,
  FilterOption,
  OutcomePill,
  SearchField,
  SegmentedFilter,
} from "@/components/ui";
import { useFilterState } from "@/hooks";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import type { StudentSummary } from "@/types";

type RosterFilter = "all" | "attention" | "ontrack";

function trailDotClass(
  status: StudentSummary["scenarioTrail"][number]["status"],
  outcome?: StudentSummary["scenarioTrail"][number]["outcome"],
): string {
  if (status === "belum") return "border-ink-700 bg-ink-950 text-paper-400";
  if (status === "berjalan") return "border-warn-400/50 bg-warn-950 text-warn-300";
  if (outcome === "aman") return "border-signal-500/50 bg-signal-950 text-signal-300";
  if (outcome === "kompromi_parsial" || outcome === "berisiko") {
    return "border-warn-400/50 bg-warn-950 text-warn-300";
  }
  return "border-danger-400/50 bg-danger-950 text-danger-300";
}

export function AdminStudentsTable({
  students,
  publishedScenarioCount,
  publishedMaterialCount,
}: {
  students: StudentSummary[];
  publishedScenarioCount: number;
  publishedMaterialCount: number;
}) {
  const predicate = useCallback(
    (item: StudentSummary, filter: RosterFilter, query: string) => {
      if (filter === "attention" && !item.needsAttention) return false;
      if (filter === "ontrack" && item.needsAttention) return false;
      if (!query) return true;
      return (
        item.student.fullName.toLowerCase().includes(query) ||
        item.student.nis.toLowerCase().includes(query)
      );
    },
    [],
  );

  const { filter, setFilter, query, setQuery, filtered } = useFilterState(
    students,
    "all" as RosterFilter,
    predicate,
  );

  const attentionCount = students.filter((s) => s.needsAttention).length;
  const onTrackCount = students.length - attentionCount;

  const options: FilterOption<RosterFilter>[] = [
    { value: "all", label: "Semua Siswa", count: students.length },
    { value: "attention", label: "Perlu Pendampingan", count: attentionCount },
    { value: "ontrack", label: "Terkendali", count: onTrackCount },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedFilter
          options={options}
          value={filter}
          onChange={setFilter}
          ariaLabel="Filter daftar siswa"
        />
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Cari nama siswa atau NIS..."
          ariaLabel="Cari siswa"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Tidak ada siswa yang cocok"
          description="Coba ubah filter atau kata kunci pencarian nama/NIS."
        />
      ) : (
        <div className="overflow-x-auto rounded-sm border border-ink-800 bg-ink-900">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-ink-800 bg-ink-950 font-mono text-[11px] uppercase tracking-wider text-paper-400">
                <th className="px-4 py-3">NIS</th>
                <th className="px-4 py-3">Nama Siswa</th>
                <th className="px-4 py-3">Jejak Skenario (SC-01..08)</th>
                <th className="px-4 py-3">Selesai</th>
                <th className="px-4 py-3">Materi</th>
                <th className="px-4 py-3">Hasil Terakhir</th>
                <th className="px-4 py-3">Aktivitas</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-800">
              {filtered.map((item) => (
                <tr key={item.student.id} className="hover:bg-ink-850">
                  <td className="px-4 py-3 font-mono text-paper-300">{item.student.nis}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/students/${item.student.id}`}
                        className="font-semibold text-paper-100 hover:text-signal-300"
                      >
                        {item.student.fullName}
                      </Link>
                      {item.needsAttention && (
                        <Badge tone="danger" mono>
                          Pendampingan
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      {item.scenarioTrail.map((cell) => (
                        <span
                          key={cell.scenarioCode}
                          title={`${cell.scenarioCode}: ${cell.outcome ?? cell.status}`}
                          className={cn(
                            "inline-flex h-5 items-center rounded-xs border px-1.5 font-mono text-[10px]",
                            trailDotClass(cell.status, cell.outcome),
                          )}
                        >
                          {cell.scenarioCode.replace("SC-0", "")}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-paper-200">
                    {item.completedScenarioCount}/{publishedScenarioCount}
                  </td>
                  <td className="px-4 py-3 font-mono text-paper-200">
                    {item.materialsReadCount}/{publishedMaterialCount}
                  </td>
                  <td className="px-4 py-3">
                    {item.latestOutcome ? (
                      <OutcomePill outcome={item.latestOutcome} />
                    ) : (
                      <span className="font-mono text-paper-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-paper-300">
                    {item.lastActivityAt ? formatDate(item.lastActivityAt) : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/students/${item.student.id}`}
                      className="inline-flex items-center gap-1 font-mono text-xs text-signal-300 hover:underline"
                    >
                      <span>Detail</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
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
