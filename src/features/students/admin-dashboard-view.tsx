import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import {
  AttemptStatusPill,
  ChannelBadge,
  KeyValue,
  OutcomeBar,
  OutcomePill,
  PageHeader,
  SectionHeader,
} from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import type { ClassOverview } from "@/types";

export function AdminDashboardView({
  overview,
}: {
  overview: ClassOverview;
}) {
  const { classGroup } = overview;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`PANTAUAN KELAS · ${classGroup.school.toUpperCase()}`}
        title={`Kelas ${classGroup.name} — ${classGroup.program}`}
        description={`Tahun ajaran ${classGroup.academicYear} (${classGroup.semester}). Seluruh metrik di bawah dihitung langsung dari riwayat sesi simulasi siswa.`}
        actions={
          <Link
            href="/admin/students"
            className="inline-flex items-center gap-2 rounded-sm bg-signal-500 px-3.5 py-2 text-xs font-semibold text-ink-950 transition-colors hover:bg-signal-400"
          >
            <span>Lihat Daftar Siswa</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      {/* Metrik kelas nyata */}
      <section className="grid gap-4 rounded-sm border border-ink-800 bg-ink-900 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <KeyValue
          label="Jumlah Siswa"
          value={overview.studentCount}
          detail={`Rombel ${classGroup.name}`}
          mono
        />
        <KeyValue
          label="Aktif 7 Hari Terakhir"
          value={`${overview.activeLast7Days} / ${overview.studentCount}`}
          detail="Siswa dengan aktivitas terbaru"
          mono
        />
        <KeyValue
          label="Sesi Selesai"
          value={overview.completedSessions}
          detail="Total simulasi tuntas di kelas"
          mono
        />
        <KeyValue
          label="Skenario Terbit"
          value={`${overview.publishedScenarioCount} / ${overview.totalScenarioCount}`}
          detail={`${overview.totalScenarioCount - overview.publishedScenarioCount} skenario berstatus draf`}
          mono
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Capaian per skenario */}
        <section className="space-y-4 rounded-sm border border-ink-800 bg-ink-900 p-5 lg:col-span-2">
          <SectionHeader
            code="01 · DISTRIBUSI SKENARIO"
            title="Hasil Kelas per Skenario Terbit"
            subtitle="Perbandingan jumlah siswa dengan hasil Aman, Berisiko, dan Terkompromi."
            action={
              <Link
                href="/admin/scenarios"
                className="font-mono text-xs text-signal-300 hover:underline"
              >
                Kelola skenario
              </Link>
            }
          />

          <div className="divide-y divide-ink-800">
            {overview.scenarioStats.map((stat) => (
              <div key={stat.scenario.id} className="space-y-2 py-3.5 first:pt-1 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-signal-400">
                      {stat.scenario.code}
                    </span>
                    <Link
                      href={`/admin/scenarios/${stat.scenario.slug}`}
                      className="text-sm font-medium text-paper-100 hover:text-signal-300"
                    >
                      {stat.scenario.title}
                    </Link>
                    <ChannelBadge channel={stat.scenario.channel} />
                  </div>

                  <span className="font-mono text-xs text-paper-300">
                    {stat.completedStudents}/{overview.studentCount} selesai ·{" "}
                    {stat.inProgressStudents} berjalan
                  </span>
                </div>

                <OutcomeBar counts={stat.outcomes} total={stat.completedStudents} />
              </div>
            ))}
          </div>
        </section>

        {/* Siswa yang perlu pendampingan */}
        <aside className="space-y-4 rounded-sm border border-ink-800 bg-ink-900 p-5">
          <SectionHeader
            code="02 · TINDAK LANJUT"
            title="Perlu Pendampingan"
            subtitle="Sesi terakhir berakhir Terkompromi."
          />

          <div className="divide-y divide-ink-800">
            {overview.attention.map((item) => (
              <div
                key={`${item.student.id}-${item.scenario.id}`}
                className="space-y-1 py-3 first:pt-1 last:pb-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/admin/students/${item.student.id}`}
                    className="text-xs font-semibold text-paper-100 hover:text-signal-300"
                  >
                    {item.student.fullName}
                  </Link>
                  <span className="font-mono text-[11px] text-danger-300">
                    {item.scenario.code}
                  </span>
                </div>
                <p className="text-xs text-paper-300">{item.endingTitle}</p>
                <p className="font-mono text-[11px] text-paper-400">{formatDateTime(item.at)}</p>
              </div>
            ))}
          </div>

          <div className="border-t border-ink-800 pt-3">
            <Link
              href="/admin/students"
              className="inline-flex items-center gap-1 font-mono text-xs text-signal-300 hover:underline"
            >
              <span>Buka Roster Lengkap</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </aside>
      </div>

      {/* Aktivitas terbaru kelas */}
      <section className="rounded-sm border border-ink-800 bg-ink-900 p-5">
        <SectionHeader
          code="03 · AKTIVITAS KELAS"
          title="Sesi Terbaru Siswa"
          subtitle="8 aktivitas simulasi paling mutakhir di kelas X BC 1."
        />

        <div className="mt-4 divide-y divide-ink-800">
          {overview.recentActivity.map(({ student, attempt }) => (
            <div
              key={attempt.id}
              className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/students/${student.id}`}
                    className="text-xs font-semibold text-paper-100 hover:text-signal-300"
                  >
                    {student.fullName}
                  </Link>
                  <span className="font-mono text-xs text-signal-400">
                    {attempt.scenario.code}
                  </span>
                  <span className="text-xs text-paper-200">{attempt.scenario.title}</span>
                  <AttemptStatusPill status={attempt.status} />
                  {attempt.ending && <OutcomePill outcome={attempt.ending.outcome} />}
                </div>
                <p className="font-mono text-[11px] text-paper-400">
                  {formatDateTime(attempt.endedAt ?? attempt.startedAt)} · {attempt.messageCount}{" "}
                  pesan · {attempt.evidenceInspected}/{attempt.evidenceTotal} bukti diperiksa
                </p>
              </div>

              <Link
                href={`/admin/students/${student.id}`}
                className="inline-flex items-center gap-1 font-mono text-xs text-paper-300 hover:text-signal-300"
              >
                <span>Riwayat Siswa</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
