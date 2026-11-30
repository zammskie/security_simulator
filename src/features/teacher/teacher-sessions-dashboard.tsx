import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Lock,
  MessageSquareText,
  Plus,
} from "lucide-react";
import { Badge, ButtonLink, EmptyState, SurfaceCard } from "../../components/ui";
import { formatDateTime } from "../../lib/format";
import type {
  AssessmentSessionLabel,
  AssessmentSessionStatus,
  TeacherSessionSummaryItem,
} from "../../types";

const LABEL_BADGE: Record<AssessmentSessionLabel, string> = {
  pretest: "Pretest",
  posttest: "Posttest",
  "latihan nilai": "Latihan nilai",
};

const STATUS_BADGE: Record<
  AssessmentSessionStatus,
  { label: string; tone: "signal" | "warn" | "neutral" | "outline" }
> = {
  scheduled: { label: "Terjadwal", tone: "warn" },
  open: { label: "Sedang dibuka", tone: "signal" },
  closed: { label: "Ditutup", tone: "neutral" },
  archived: { label: "Diarsipkan", tone: "outline" },
};

export function TeacherSessionsDashboard({
  sessions,
}: {
  sessions: TeacherSessionSummaryItem[];
}) {
  return (
    <div className="space-y-6">
      {/* Header Navy Guru */}
      <SurfaceCard variant="navy" className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F7C02B]">
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              <span>Ruang Guru · Sesi Asesmen Kelas</span>
            </p>
            <h1 className="type-h1 text-white">Kelola & Nilai Sesi Asesmen</h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#CBD5F5]">
              Buka sesi asesmen untuk kelas, pantau pengerjaan 34 siswa secara langsung,
              tulis catatan evaluasi, rilis nilai, dan ekspor rapor CSV.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <ButtonLink
              href="/teacher/assessments/new"
              variant="accent"
              size="md"
              className="min-h-11 rounded-xl"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Buat Sesi Asesmen</span>
            </ButtonLink>
            <ButtonLink
              href="/teacher/practice"
              variant="secondary"
              size="md"
              className="min-h-11 rounded-xl border-white/20 bg-white/10 text-white hover:border-white hover:text-white"
            >
              <MessageSquareText className="h-4 w-4" aria-hidden="true" />
              <span>Coba Skenario</span>
            </ButtonLink>
          </div>
        </div>
      </SurfaceCard>

      {/* Tabel Sesi Asesmen */}
      {sessions.length === 0 ? (
        <EmptyState
          title="Belum ada sesi asesmen"
          description="Buat sesi asesmen pertama untuk membuka penugasan satu kali tanpa petunjuk bagi kelas Anda."
          action={
            <ButtonLink href="/teacher/assessments/new" variant="primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Buat Sesi Pertama</span>
            </ButtonLink>
          }
        />
      ) : (
        <SurfaceCard className="overflow-hidden p-0 sm:p-0">
          <div className="border-b border-line px-5 py-4">
            <h2 className="type-h2 text-fg">Daftar Sesi Asesmen</h2>
            <p className="mt-0.5 text-xs text-fg-muted">
              Pilih sesi untuk memantau tabel siswa, membaca transkrip, merilis hasil, atau mengunduh CSV.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-2 text-xs font-bold text-fg-muted">
                  <th className="px-4 py-3">Sesi Asesmen</th>
                  <th className="px-4 py-3">Kelas & Skenario</th>
                  <th className="px-4 py-3">Batas Waktu</th>
                  <th className="px-4 py-3">Selesai</th>
                  <th className="px-4 py-3">Status Sesi</th>
                  <th className="px-4 py-3">Hasil Siswa</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sessions.map((item) => {
                  const { session } = item;
                  const statusMeta = STATUS_BADGE[session.status];

                  return (
                    <tr
                      key={session.id}
                      data-teacher-session-row={session.id}
                      className="hover:bg-surface-2/45"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {session.label && (
                            <Badge tone="warn">{LABEL_BADGE[session.label]}</Badge>
                          )}
                          <Link
                            href={`/teacher/assessments/${session.id}`}
                            className="font-bold text-fg hover:text-brand"
                          >
                            {session.title}
                          </Link>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-fg-muted">
                        <span className="font-semibold text-fg">
                          {session.className}
                        </span>{" "}
                        · {session.scenarioId} ({item.scenarioTitle})
                      </td>
                      <td className="num-tabular px-4 py-3.5 text-xs text-fg-muted">
                        <div>Buka: {formatDateTime(session.opensAt)}</div>
                        <div>Tutup: {formatDateTime(session.closesAt)}</div>
                      </td>
                      <td className="num-tabular px-4 py-3.5 font-bold text-fg">
                        {item.completedCount} / {item.totalStudents} siswa
                        {item.inProgressCount > 0 && (
                          <span className="block text-[11px] font-medium text-brand">
                            {item.inProgressCount} sedang mengerjakan
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        {session.resultsReleased ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-safe">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Sudah dirilis</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-warn-fg">
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Dikunci</span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <ButtonLink
                          href={`/teacher/assessments/${session.id}`}
                          variant="primary"
                          size="sm"
                          className="min-h-10 rounded-xl"
                        >
                          <span>Pantau & Nilai</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </ButtonLink>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SurfaceCard>
      )}
    </div>
  );
}
