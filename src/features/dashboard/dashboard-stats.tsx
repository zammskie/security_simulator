import { BookOpen, MessageCircle, ShieldAlert } from "lucide-react";
import type { DashboardStats } from "./build-dashboard-model";

/** Tiga angka ringkas dari data nyata. Angka tanpa sumber data tidak ditampilkan. */
export function DashboardStatRow({ stats }: { stats: DashboardStats }) {
  const items = [
    stats.simulationsTotal > 0 && {
      key: "sim",
      Icon: MessageCircle,
      label: "Simulasi selesai",
      value: `${stats.simulationsDone} dari ${stats.simulationsTotal}`,
      hint: "simulasi aktif",
    },
    stats.materialsTotal > 0 && {
      key: "mat",
      Icon: BookOpen,
      label: "Materi dibaca",
      value: `${stats.materialsRead} dari ${stats.materialsTotal}`,
      hint: "materi",
    },
    {
      key: "flag",
      Icon: ShieldAlert,
      label: "Tanda bahaya ditemukan",
      value: String(stats.redFlagsFound),
      hint: "bukti yang kamu periksa",
    },
  ].filter((i): i is Exclude<typeof i, false> => Boolean(i));

  return (
    <dl
      data-dashboard-stats="true"
      className="grid grid-cols-3 gap-2 rounded-2xl border border-line bg-surface p-3 sm:gap-3 sm:p-4"
    >
      {items.map(({ key, Icon, label, value, hint }) => (
        <div key={key} className="min-w-0 space-y-1 px-1">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-fg-muted">
            <Icon className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
            <span className="leading-tight">{label}</span>
          </dt>
          <dd className="num-tabular font-display text-lg font-bold text-fg sm:text-xl">
            {value}
          </dd>
          <dd className="sr-only">{hint}</dd>
        </div>
      ))}
    </dl>
  );
}
