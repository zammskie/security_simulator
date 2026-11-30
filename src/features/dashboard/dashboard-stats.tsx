import { BookOpen, MessageCircle, ShieldAlert } from "lucide-react";
import type { DashboardStats } from "./build-dashboard-model";

/** Tiga angka ringkas dari data nyata. Angka tanpa sumber data tidak ditampilkan. */
export function DashboardStatRow({ stats }: { stats: DashboardStats }) {
  const items = [
    stats.simulationsTotal > 0 && {
      key: "sim",
      Icon: MessageCircle,
      label: "Simulasi selesai",
      value: `${stats.simulationsDone} dari ${stats.simulationsTotal} aktif`,
    },
    stats.materialsTotal > 0 && {
      key: "mat",
      Icon: BookOpen,
      label: "Materi dibaca",
      value: `${stats.materialsRead} dari ${stats.materialsTotal}`,
    },
    {
      key: "flag",
      Icon: ShieldAlert,
      label: "Tanda bahaya ditemukan",
      value: String(stats.redFlagsFound),
    },
  ].filter((i): i is Exclude<typeof i, false> => Boolean(i));

  return (
    <dl
      data-dashboard-stats="true"
      className="divide-y divide-line rounded-2xl border border-line bg-surface p-4 sm:grid sm:grid-cols-3 sm:gap-3 sm:divide-y-0"
    >
      {items.map(({ key, Icon, label, value }) => (
        <div
          key={key}
          className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 sm:block sm:space-y-1.5 sm:py-0"
        >
          <dt className="flex items-center gap-1.5 text-sm font-semibold text-fg-muted">
            <Icon className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            <span className="leading-snug">{label}</span>
          </dt>
          <dd className="num-tabular shrink-0 font-display text-lg font-bold text-fg sm:text-xl">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
