import Link from "next/link";
import { ArrowRight, CheckCircle2, Lightbulb, ShieldAlert } from "lucide-react";
import {
  AttemptStatusPill,
  Badge,
  ChannelBadge,
  MaterialCategoryBadge,
  OutcomePill,
  PageHeader,
  ScenarioDevStatusBadge,
  ScenarioStatusPill,
  SectionHeader,
  SurfaceCard,
} from "../../components/ui";
import { StudentAssessmentHistorySection } from "../assessments/student-assessment-history-section";
import {
  ENDING_CLASSIFICATION_LABEL,
  formatDate,
  formatDateTime,
  formatTime,
} from "../../lib/format";
import type {
  StudentAssessmentHistoryView,
  StudentProgress,
} from "../../types";

export function StudentProgressView({
  progress,
  assessmentHistory = [],
}: {
  progress: StudentProgress;
  assessmentHistory?: StudentAssessmentHistoryView[];
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Riwayat & Rapor Latihan"
        description="Lihat hasil keputusanmu di ruang chat, status asesmen dari guru, serta progres bacaan materi."
      />

      <StudentAssessmentHistorySection items={assessmentHistory} />

      {/* Ringkasan Cepat */}
      <div className="grid gap-4 sm:grid-cols-3">
        <SurfaceCard className="p-5">
          <p className="text-xs font-semibold text-fg-muted">Kasus Selesai</p>
          <p className="num-tabular mt-1 font-display text-3xl font-bold text-fg">
            {progress.completedScenarios.length}
            <span className="text-base font-medium text-fg-muted">
              {" "}
              / {progress.scenarios.length}
            </span>
          </p>
          <p className="mt-1 text-xs text-fg-muted">Kasus latihan yang sudah tuntas</p>
        </SurfaceCard>

        <SurfaceCard className="p-5">
          <p className="text-xs font-semibold text-fg-muted">Materi Dibaca</p>
          <p className="num-tabular mt-1 font-display text-3xl font-bold text-brand">
            {progress.materialsReadCount}
            <span className="text-base font-medium text-fg-muted">
              {" "}
              / {progress.materials.length}
            </span>
          </p>
          <p className="mt-1 text-xs text-fg-muted">Bacaan singkat keamanan digital</p>
        </SurfaceCard>

        <SurfaceCard className="p-5">
          <p className="text-xs font-semibold text-fg-muted">Total Percobaan</p>
          <p className="num-tabular mt-1 font-display text-3xl font-bold text-fg">
            {progress.attempts.length}
            <span className="text-base font-medium text-fg-muted"> sesi</span>
          </p>
          <p className="mt-1 text-xs text-fg-muted">Riwayat percakapan yang tercatat</p>
        </SurfaceCard>
      </div>

      {/* Ringkasan Semua Kasus */}
      <SurfaceCard className="p-5 sm:p-6">
        <SectionHeader
          title="Status Semua Kasus Latihan"
          subtitle="Hasil terakhir dari setiap skenario penipuan."
        />

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-surface-2 text-xs font-bold text-fg-muted">
                <th className="rounded-tl-xl px-3.5 py-3">Kode</th>
                <th className="px-3.5 py-3">Kasus</th>
                <th className="px-3.5 py-3">Ketersediaan</th>
                <th className="px-3.5 py-3">Progresmu</th>
                <th className="px-3.5 py-3">Sesi</th>
                <th className="px-3.5 py-3">Hasil Terakhir</th>
                <th className="rounded-tr-xl px-3.5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {progress.scenarios.map(
                ({ scenario, status, attemptCount, latestOutcome, latestClassification }) => (
                  <tr
                    key={scenario.id}
                    className="transition-colors hover:bg-surface-2/50"
                  >
                    <td className="num-tabular px-3.5 py-3.5 font-bold text-brand">
                      {scenario.code}
                    </td>
                    <td className="px-3.5 py-3.5 font-semibold text-fg">{scenario.title}</td>
                    <td className="px-3.5 py-3.5">
                      <ScenarioDevStatusBadge status={scenario.developmentStatus} />
                    </td>
                    <td className="px-3.5 py-3.5">
                      <ScenarioStatusPill status={status} />
                    </td>
                    <td className="num-tabular px-3.5 py-3.5 text-fg-muted">
                      {attemptCount}x
                    </td>
                    <td className="px-3.5 py-3.5">
                      {latestOutcome && latestClassification ? (
                        <OutcomePill outcome={latestOutcome} />
                      ) : (
                        <span className="text-fg-subtle">Belum dicoba</span>
                      )}
                    </td>
                    <td className="px-3.5 py-3.5 text-right">
                      <Link
                        href={`/student/scenarios/${scenario.id}`}
                        className="inline-flex items-center gap-1 font-bold text-brand hover:underline"
                      >
                        <span>Buka</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </SurfaceCard>

      {/* Progres Materi */}
      <SurfaceCard className="p-5 sm:p-6">
        <SectionHeader
          title="Status Bacaan Materi"
          subtitle={`${progress.materialsReadCount} dari ${progress.materials.length} materi sudah selesai dibaca.`}
        />

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {progress.materials.map(({ material, readAt }) => (
            <div
              key={material.id}
              className="flex flex-col justify-between rounded-2xl border border-line bg-canvas p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <MaterialCategoryBadge category={material.category} />
                  {readAt ? (
                    <Badge className="bg-safe-soft text-safe">
                      <CheckCircle2 className="h-3 w-3" />
                      {formatDate(readAt)}
                    </Badge>
                  ) : (
                    <Badge tone="outline">Belum</Badge>
                  )}
                </div>
                <p className="mt-2.5 text-sm font-bold text-fg">{material.title}</p>
              </div>
              <div className="mt-3.5 border-t border-line pt-2.5">
                <Link
                  href={`/student/materials/${material.id}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
                >
                  <span>{readAt ? "Baca lagi" : "Baca sekarang"}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </SurfaceCard>

      {/* Riwayat Sesi Rinci */}
      <section className="space-y-4">
        <SectionHeader
          title="Rincian Sesi & Catatan Pelatih"
          subtitle="Rekaman keputusanmu dari waktu ke waktu."
        />

        {progress.attempts.map((attempt) => (
          <SurfaceCard key={attempt.id} className="p-5 sm:p-6">
            <div className="flex flex-col gap-2 border-b border-line pb-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="num-tabular text-xs font-bold text-brand">
                  {attempt.scenario.code}
                </span>
                <h3 className="text-base font-bold text-fg">{attempt.scenario.title}</h3>
                <ChannelBadge channel={attempt.scenario.channel} />
                <AttemptStatusPill status={attempt.status} />
                {attempt.ending && <OutcomePill outcome={attempt.ending.outcome} />}
              </div>
              <span className="num-tabular text-xs text-fg-muted">
                {formatDateTime(attempt.endedAt ?? attempt.startedAt)}
              </span>
            </div>

            <div className="num-tabular mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs font-medium text-fg-muted">
              <span>
                Tahap: {attempt.currentStage}/{attempt.stageCount}
              </span>
              <span>Pesan: {attempt.messageCount}</span>
              <span>
                Bukti dicek: {attempt.evidenceInspected}/{attempt.evidenceTotal}
              </span>
              {attempt.ending && (
                <span>
                  Hasil: {ENDING_CLASSIFICATION_LABEL[attempt.ending.classification]}
                </span>
              )}
            </div>

            {attempt.historicalPermissionsGranted.length > 0 && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-danger-fg/35 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger-fg">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>
                  Izin berbahaya yang sempat diberikan:{" "}
                  {attempt.historicalPermissionsGranted.join(", ")}
                </span>
              </div>
            )}

            {attempt.events.length > 0 && (
              <div className="mt-4 rounded-2xl bg-surface-2 p-4">
                <p className="text-xs font-bold text-fg">
                  Urutan Kejadian ({attempt.events.length})
                </p>
                <ol className="mt-2.5 space-y-1.5 text-xs">
                  {attempt.events.map((event) => (
                    <li key={event.id} className="flex items-baseline gap-3">
                      <span className="num-tabular shrink-0 font-semibold text-fg-muted">
                        {formatTime(event.at)}
                      </span>
                      <span className="text-fg">{event.label}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {attempt.status === "selesai" && attempt.coachNote ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#F0CA5E] bg-[#FFF3C4] p-4 text-xs leading-relaxed text-[#2B1F04] dark:border-[#6E5314] dark:bg-[#32260A] dark:text-[#FDE68A]">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  <strong className="font-bold">Catatan pelatih.</strong>{" "}
                  {attempt.coachNote}
                </p>
              </div>
            ) : attempt.status === "selesai" ? null : (
              <p className="mt-3 text-xs text-fg-muted">
                Catatan pelatih dikunci selama sesi masih {attempt.status}.
              </p>
            )}
          </SurfaceCard>
        ))}
      </section>
    </div>
  );
}
