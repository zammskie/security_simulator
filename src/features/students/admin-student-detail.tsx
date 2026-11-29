import {
  AttemptStatusPill,
  ChannelBadge,
  KeyValue,
  OutcomePill,
  PageHeader,
  ScenarioStatusPill,
  SectionHeader,
} from "@/components/ui";
import { formatDate, formatDateTime, formatTime } from "@/lib/format";
import type { StudentProgress } from "@/types";

export function AdminStudentDetail({
  progress,
}: {
  progress: StudentProgress;
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        backHref="/admin/students"
        backLabel="Daftar Siswa"
        eyebrow={`PROFIL SISWA · NIS ${progress.student.nis}`}
        title={progress.student.fullName}
        description="Rincian capaian skenario, bacaan materi, serta log interaksi per sesi simulasi."
      />

      <section className="grid gap-4 rounded-sm border border-ink-800 bg-ink-900 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <KeyValue
          label="Skenario Selesai"
          value={`${progress.completedScenarioCount} / ${progress.scenarios.length}`}
          mono
        />
        <KeyValue
          label="Materi Dibaca"
          value={`${progress.materialsReadCount} / ${progress.materials.length}`}
          mono
        />
        <KeyValue label="Total Sesi" value={progress.attempts.length} mono />
        <KeyValue
          label="Aktivitas Terakhir"
          value={progress.lastActivityAt ? formatDate(progress.lastActivityAt) : "—"}
          mono
        />
      </section>

      <section className="rounded-sm border border-ink-800 bg-ink-900 p-5">
        <SectionHeader
          code="01 · MATRIKS SKENARIO"
          title="Status Penyelesaian per Skenario"
        />

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-ink-800 bg-ink-950 font-mono text-[11px] uppercase tracking-wider text-paper-400">
                <th className="px-3.5 py-2.5">Kode</th>
                <th className="px-3.5 py-2.5">Judul</th>
                <th className="px-3.5 py-2.5">Kanal</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5">Percobaan</th>
                <th className="px-3.5 py-2.5">Hasil Terakhir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-800">
              {progress.scenarios.map(({ scenario, status, attemptCount, latestOutcome }) => (
                <tr key={scenario.id}>
                  <td className="px-3.5 py-2.5 font-mono text-signal-400">{scenario.code}</td>
                  <td className="px-3.5 py-2.5 font-medium text-paper-100">{scenario.title}</td>
                  <td className="px-3.5 py-2.5">
                    <ChannelBadge channel={scenario.channel} />
                  </td>
                  <td className="px-3.5 py-2.5">
                    <ScenarioStatusPill status={status} />
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-paper-300">{attemptCount}x</td>
                  <td className="px-3.5 py-2.5">
                    {latestOutcome ? (
                      <OutcomePill outcome={latestOutcome} />
                    ) : (
                      <span className="font-mono text-paper-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-4">
        <SectionHeader
          code="02 · LOG INTERAKSI"
          title="Riwayat Sesi Simulasi Siswa"
          subtitle="Linimasa tindakan yang terekam pada setiap sesi."
        />

        {progress.attempts.length === 0 ? (
          <p className="text-xs text-paper-300">Belum ada sesi simulasi untuk siswa ini.</p>
        ) : (
          progress.attempts.map((attempt) => (
            <article
              key={attempt.id}
              className="rounded-sm border border-ink-800 bg-ink-900 p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-800 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-signal-400">
                    {attempt.scenario.code}
                  </span>
                  <h3 className="text-sm font-semibold text-paper-100">
                    {attempt.scenario.title}
                  </h3>
                  <AttemptStatusPill status={attempt.status} />
                  {attempt.ending && <OutcomePill outcome={attempt.ending.outcome} />}
                </div>
                <span className="font-mono text-xs text-paper-400">
                  {formatDateTime(attempt.endedAt ?? attempt.startedAt)}
                </span>
              </div>

              <div className="mt-3 rounded-sm border border-ink-800 bg-ink-950 p-3.5">
                <ol className="space-y-1.5 font-mono text-xs">
                  {attempt.events.map((event) => (
                    <li key={event.id} className="flex items-baseline gap-3">
                      <span className="shrink-0 text-paper-400">{formatTime(event.at)}</span>
                      <span className="text-paper-200">{event.label}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
