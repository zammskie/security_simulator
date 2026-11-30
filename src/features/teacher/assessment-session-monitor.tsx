"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  Circle,
  Download,
  Eye,
  Lock,
  LockOpen,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  Badge,
  Button,
  SearchField,
  SurfaceCard,
} from "../../components/ui";
import { HalfCircleStatusIcon } from "../materials/material-topic-theme";
import { cn } from "../../lib/cn";
import { formatDateTime } from "../../lib/format";
import type {
  TeacherSessionMonitorView,
  TeacherStudentAttemptDetail,
  TeacherStudentMonitorStatus,
} from "../../types";
import { AssessmentAttemptDetailSheet } from "./assessment-attempt-detail-sheet";

type RowStatusFilter = "ALL" | TeacherStudentMonitorStatus;

function StudentMonitorStatusBadge({
  status,
}: {
  status: TeacherStudentMonitorStatus;
}) {
  if (status === "selesai") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-safe">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Selesai</span>
      </span>
    );
  }
  if (status === "sedang_dikerjakan") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand">
        <HalfCircleStatusIcon className="h-3.5 w-3.5 shrink-0" />
        <span>Sedang dikerjakan</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted">
      <Circle className="h-3.5 w-3.5 shrink-0 text-fg-subtle" aria-hidden="true" />
      <span>Belum mulai</span>
    </span>
  );
}

export function AssessmentSessionMonitor({
  initialMonitor,
  onDeletedRedirect,
}: {
  initialMonitor: TeacherSessionMonitorView;
  onDeletedRedirect?: () => void;
}) {
  const [monitor, setMonitor] = useState(initialMonitor);
  const [statusFilter, setStatusFilter] = useState<RowStatusFilter>("ALL");
  const [query, setQuery] = useState("");
  const [confirmReleaseOpen, setConfirmReleaseOpen] = useState(false);
  const [activeDetail, setActiveDetail] =
    useState<TeacherStudentAttemptDetail | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const { session } = monitor;

  const filteredRows = useMemo(() => {
    const norm = query.trim().toLowerCase();
    return monitor.rows.filter((r) => {
      if (statusFilter !== "ALL" && r.monitorStatus !== statusFilter) {
        return false;
      }
      if (!norm) return true;
      return (
        r.nis.toLowerCase().includes(norm) ||
        r.fullName.toLowerCase().includes(norm)
      );
    });
  }, [monitor.rows, statusFilter, query]);

  async function patchSession(payload: Record<string, unknown>) {
    if (isMutating) return;
    setIsMutating(true);
    setFeedbackMsg(null);
    try {
      const res = await fetch(
        `/api/teacher/assessments/${encodeURIComponent(session.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        monitor?: TeacherSessionMonitorView;
      };
      if (res.ok && data.ok && data.monitor) {
        setMonitor(data.monitor);
        setConfirmReleaseOpen(false);
      } else {
        setFeedbackMsg(data.error ?? "Gagal memperbarui sesi.");
      }
    } catch {
      setFeedbackMsg("Koneksi ke server terputus.");
    } finally {
      setIsMutating(false);
    }
  }

  async function handleDeleteEmptySession() {
    if (isMutating || monitor.hasAnyAttempt) return;
    setIsMutating(true);
    try {
      const res = await fetch(
        `/api/teacher/assessments/${encodeURIComponent(session.id)}`,
        { method: "DELETE" },
      );
      if (res.ok && onDeletedRedirect) {
        onDeletedRedirect();
      }
    } finally {
      setIsMutating(false);
    }
  }

  function handleNoteSaved(attemptId: string, nextNote: string | null) {
    setMonitor((prev) => ({
      ...prev,
      rows: prev.rows.map((r) =>
        r.attemptId === attemptId
          ? {
              ...r,
              hasTeacherNote: Boolean(nextNote),
              detail: r.detail ? { ...r.detail, teacherNote: nextNote } : null,
            }
          : r,
      ),
    }));
    setActiveDetail((curr) =>
      curr && curr.attemptId === attemptId
        ? { ...curr, teacherNote: nextNote }
        : curr,
    );
  }

  return (
    <div className="space-y-5">
      <Link
        href="/teacher"
        className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-fg-muted hover:text-brand sm:text-sm"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Kembali ke Daftar Sesi</span>
      </Link>

      {/* Ringkasan Atas Sesi Asesmen */}
      <SurfaceCard variant="navy" className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {session.label && (
                <span className="rounded-md bg-[#F7C02B] px-2 py-0.5 font-bold text-[#141B2D] uppercase">
                  {session.label}
                </span>
              )}
              <span className="font-semibold text-[#CBD5F5]">
                Kelas {session.className} · {session.scenarioId} ({monitor.scenarioTitle})
              </span>
            </div>
            <h1 className="type-h1 text-white">{session.title}</h1>
            <p className="num-tabular text-xs text-[#CBD5F5]">
              Dibuka {formatDateTime(session.opensAt)} · Ditutup{" "}
              {formatDateTime(session.closesAt)} · Status:{" "}
              <strong className="text-white uppercase">{session.status}</strong>
            </p>
          </div>

          {/* Angka Ringkasan Utama: Berapa Siswa Selesai dari 34 */}
          <div
            data-session-completion-summary="true"
            className="rounded-xl border border-[#283572] bg-[#18204A] px-4 py-3 text-white"
          >
            <p className="num-tabular font-display text-xl font-bold">
              {monitor.completedCount} dari {monitor.totalStudents} siswa selesai
            </p>
            <p className="num-tabular mt-0.5 text-xs text-[#CBD5F5]">
              {monitor.inProgressCount} sedang dikerjakan ·{" "}
              {monitor.notStartedCount} belum mulai
            </p>
          </div>
        </div>

        {/* Baris Aksi Sesi: Rilis Hasil, Ekspor CSV, Tutup Lebih Awal, Arsip/Hapus */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/15 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {!session.resultsReleased ? (
              <Button
                type="button"
                variant="accent"
                size="sm"
                disabled={isMutating}
                data-open-release-confirm="true"
                onClick={() => setConfirmReleaseOpen(true)}
                className="min-h-11 rounded-xl px-4"
              >
                <LockOpen className="h-4 w-4" aria-hidden="true" />
                <span>Rilis hasil ke siswa</span>
              </Button>
            ) : (
              <span className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white/12 px-3.5 text-xs font-bold text-[#6EE7B7]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Hasil sudah dirilis ke siswa</span>
              </span>
            )}

            <a
              href={`/api/teacher/assessments/${encodeURIComponent(session.id)}/export`}
              download
              data-export-csv-link="true"
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-white/30 bg-[#18204A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-white hover:bg-[#222D66]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Ekspor CSV</span>
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {session.status === "open" && (
              <button
                type="button"
                disabled={isMutating}
                onClick={() => void patchSession({ action: "close_early" })}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[#F7C02B]/55 bg-[#18204A] px-3.5 py-2 text-xs font-semibold text-[#FDE68A] transition-colors hover:border-[#F7C02B] hover:bg-[#222D66] disabled:pointer-events-none disabled:opacity-50"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Tutup sesi lebih awal</span>
              </button>
            )}

            {monitor.hasAnyAttempt ? (
              session.status !== "archived" && (
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => void patchSession({ action: "archive" })}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-white/30 bg-[#18204A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-white hover:bg-[#222D66] disabled:pointer-events-none disabled:opacity-50"
                >
                  <Archive className="h-4 w-4" aria-hidden="true" />
                  <span>Arsipkan sesi</span>
                </button>
              )
            ) : (
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={isMutating}
                onClick={() => void handleDeleteEmptySession()}
                className="min-h-11 rounded-xl px-3.5"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Hapus sesi kosong</span>
              </Button>
            )}
          </div>
        </div>

        {/* Konfirmasi Rilis Hasil ke Siswa */}
        {confirmReleaseOpen && (
          <div
            role="alertdialog"
            aria-label="Konfirmasi rilis hasil ke siswa"
            data-release-confirm-box="true"
            className="flex flex-col gap-3 rounded-xl border border-[#F7C02B] bg-[#18204A] p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-xs leading-relaxed text-white sm:text-sm">
              <strong>Konfirmasi rilis hasil:</strong> siswa kelas {session.className} yang
              sudah mengirim percobaan akan dapat melihat skor, rincian komponen, dan catatan
              Anda di halaman Riwayat mereka.
            </p>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="accent"
                size="sm"
                disabled={isMutating}
                data-confirm-release-btn="true"
                onClick={() =>
                  void patchSession({ action: "release_results", released: true })
                }
                className="min-h-11 rounded-xl px-4"
              >
                <span>Ya, rilis sekarang</span>
              </Button>
              <button
                type="button"
                onClick={() => setConfirmReleaseOpen(false)}
                className="min-h-11 cursor-pointer rounded-xl px-3 text-xs font-semibold text-[#CBD5F5] hover:text-white"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        {feedbackMsg && (
          <p className="text-xs font-semibold text-[#FCA5A5]">{feedbackMsg}</p>
        )}
      </SurfaceCard>

      {/* Filter Status & Pencarian Siswa */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter status pengerjaan siswa"
          className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1"
        >
          {(
            [
              { key: "ALL", label: "Semua", count: monitor.totalStudents },
              { key: "selesai", label: "Selesai", count: monitor.completedCount },
              {
                key: "sedang_dikerjakan",
                label: "Sedang dikerjakan",
                count: monitor.inProgressCount,
              },
              {
                key: "belum_mulai",
                label: "Belum mulai",
                count: monitor.notStartedCount,
              },
            ] as const
          ).map((chip) => {
            const active = statusFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(chip.key)}
                className={cn(
                  "inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold whitespace-nowrap",
                  active
                    ? "border-brand bg-brand text-brand-ink"
                    : "border-line bg-surface text-fg-muted hover:text-fg",
                )}
              >
                <span>{chip.label}</span>
                <span className="num-tabular opacity-80">{chip.count}</span>
              </button>
            );
          })}
        </div>

        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Cari NIS atau nama siswa..."
          ariaLabel="Cari siswa"
        />
      </div>

      {/* Tabel Rapi 34 Siswa (Bisa Digeser Horizontal di 390px) */}
      <SurfaceCard className="overflow-hidden p-0 sm:p-0">
        <div className="overflow-x-auto">
          <table
            data-students-monitor-table="true"
            className="w-full min-w-[820px] border-collapse text-left text-xs sm:text-sm"
          >
            <thead>
              <tr className="border-b border-line bg-surface-2 text-xs font-bold text-fg-muted">
                <th className="px-3.5 py-3">NIS</th>
                <th className="px-3.5 py-3">Nama Siswa</th>
                <th className="px-3.5 py-3">Status</th>
                <th className="px-3.5 py-3">Skor Total</th>
                <th className="px-3.5 py-3">R / F / E</th>
                <th className="px-3.5 py-3">COMPROMISED</th>
                <th className="px-3.5 py-3">Node Akhir</th>
                <th className="px-3.5 py-3">Catatan</th>
                <th className="px-3.5 py-3 text-right">Rincian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredRows.map((row) => (
                <tr
                  key={row.studentId}
                  data-student-monitor-row={row.studentId}
                  className="hover:bg-surface-2/45"
                >
                  <td className="num-tabular px-3.5 py-3 font-semibold text-fg-muted">
                    {row.nis}
                  </td>
                  <td className="px-3.5 py-3 font-semibold text-fg">
                    {row.fullName}
                  </td>
                  <td className="px-3.5 py-3">
                    <StudentMonitorStatusBadge status={row.monitorStatus} />
                  </td>
                  <td className="num-tabular px-3.5 py-3 font-bold text-fg">
                    {typeof row.scoreTotal === "number" ? (
                      <span>{row.scoreTotal}/100</span>
                    ) : (
                      <span className="font-normal text-fg-subtle">—</span>
                    )}
                  </td>
                  <td className="num-tabular px-3.5 py-3 text-xs text-fg-muted">
                    {typeof row.scoreResponse === "number" ? (
                      <span>
                        {row.scoreResponse} / {row.scoreForensic} /{" "}
                        {row.scoreEfficiency}
                      </span>
                    ) : (
                      <span className="text-fg-subtle">—</span>
                    )}
                  </td>
                  <td className="px-3.5 py-3">
                    {typeof row.hasCompromised === "boolean" ? (
                      row.hasCompromised ? (
                        <Badge tone="danger">Ya</Badge>
                      ) : (
                        <Badge tone="signal">Tidak</Badge>
                      )
                    ) : (
                      <span className="text-xs text-fg-subtle">—</span>
                    )}
                  </td>
                  <td className="num-tabular px-3.5 py-3 text-xs font-semibold text-fg">
                    {row.finalNode ?? <span className="font-normal text-fg-subtle">—</span>}
                  </td>
                  <td className="px-3.5 py-3 text-xs">
                    {row.hasTeacherNote ? (
                      <span className="font-semibold text-brand">Ada catatan</span>
                    ) : (
                      <span className="text-fg-subtle">Belum ada</span>
                    )}
                  </td>
                  <td className="px-3.5 py-3 text-right">
                    {row.detail ? (
                      <button
                        type="button"
                        data-inspect-attempt-btn={row.attemptId}
                        onClick={() => setActiveDetail(row.detail)}
                        className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-brand bg-brand-soft/60 px-3.5 py-2 text-xs font-bold text-brand hover:bg-brand-soft"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Lihat Detail</span>
                      </button>
                    ) : row.monitorStatus === "sedang_dikerjakan" ? (
                      <span className="inline-flex items-center gap-1 text-xs text-fg-muted">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        <span>Masih berjalan</span>
                      </span>
                    ) : (
                      <span className="text-xs text-fg-subtle">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SurfaceCard>

      {activeDetail && (
        <AssessmentAttemptDetailSheet
          detail={activeDetail}
          resultsReleased={session.resultsReleased}
          onClose={() => setActiveDetail(null)}
          onNoteSaved={handleNoteSaved}
        />
      )}
    </div>
  );
}

export function AssessmentSessionMonitorWithRouter({
  initialMonitor,
}: {
  initialMonitor: TeacherSessionMonitorView;
}) {
  const router = useRouter();
  return (
    <AssessmentSessionMonitor
      initialMonitor={initialMonitor}
      onDeletedRedirect={() => router.push("/teacher")}
    />
  );
}
