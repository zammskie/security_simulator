import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { ButtonLink, PageHeader, SurfaceCard } from "@/components/ui";
import { getExplicitTeacherApiUser } from "@/features/auth/session";
import { formatDateTime } from "@/lib/format";
import {
  SimulatorDebugHttpError,
  defaultSimulatorDebugStore,
} from "@/lib/services/simulator-debug-store";

export const metadata: Metadata = {
  title: "Diagnostik Percobaan",
};

export default async function TeacherAttemptDebugPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  const user = await getExplicitTeacherApiUser();

  let record: ReturnType<
    typeof defaultSimulatorDebugStore.getAttemptDebugForTeacherOrThrow
  > = null;
  let recentList: ReturnType<
    typeof defaultSimulatorDebugStore.listRecentAttemptsForTeacherOrThrow
  > = [];
  let forbiddenError: string | null = null;

  try {
    record = defaultSimulatorDebugStore.getAttemptDebugForTeacherOrThrow(
      user,
      attemptId,
    );
    recentList = defaultSimulatorDebugStore.listRecentAttemptsForTeacherOrThrow(
      user,
    );
  } catch (err) {
    forbiddenError =
      err instanceof SimulatorDebugHttpError
        ? err.message
        : "Akses diagnostik ditolak (403).";
  }

  if (forbiddenError) {
    return (
      <div className="mx-auto max-w-lg py-10" data-debug-forbidden="403">
        <SurfaceCard className="space-y-4 border-2 border-danger-fg/35 p-6">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-danger-fg" />
            <div>
              <p className="text-xs font-bold text-danger-fg">403 · Akses Ditolak</p>
              <h1 className="font-display text-lg font-bold text-fg">
                Diagnostik Khusus Guru & Admin
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-fg-muted">
                {forbiddenError}
              </p>
            </div>
          </div>
          <ButtonLink href="/teacher" variant="primary" size="md">
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Ruang Guru</span>
          </ButtonLink>
        </SurfaceCard>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-teacher-debug-page="true">
      <PageHeader
        backHref="/teacher"
        backLabel="Kembali ke Ruang Guru"
        title="Diagnostik Percobaan Simulasi"
        description={`ID percobaan: ${attemptId} · Hanya tampil untuk Guru/Admin saat SIMULATOR_DEBUG=true.`}
      />

      {recentList.length > 0 && (
        <SurfaceCard className="space-y-2.5 p-4">
          <p className="text-xs font-bold text-fg">Percobaan Terbaru yang Tercatat</p>
          <div className="flex flex-wrap gap-2">
            {recentList.slice(0, 10).map((item) => (
              <Link
                key={item.attemptId}
                href={`/teacher/debug/${encodeURIComponent(item.attemptId)}`}
                className={
                  item.attemptId === attemptId
                    ? "rounded-xl border border-brand bg-brand px-3 py-1.5 text-xs font-bold text-brand-ink"
                    : "rounded-xl border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-fg hover:border-brand"
                }
              >
                {item.userDisplayName} · {item.mode === "exam" ? "Asesmen" : "Edukasi"} (
                {item.turns.length} giliran)
              </Link>
            ))}
          </div>
        </SurfaceCard>
      )}

      {!record ? (
        <SurfaceCard className="space-y-3 p-6">
          <h2 className="font-display text-base font-bold text-fg">
            Belum ada jejak giliran untuk ID tersebut
          </h2>
          <p className="text-sm text-fg-muted">
            Pilih salah satu percobaan terbaru di atas atau jalankan minimal satu giliran
            percakapan terlebih dahulu.
          </p>
        </SurfaceCard>
      ) : (
        <div className="space-y-4">
          <SurfaceCard className="grid gap-3 p-4 sm:grid-cols-4">
            <div>
              <p className="text-xs text-fg-muted">Peserta</p>
              <p className="text-sm font-bold text-fg">{record.userDisplayName}</p>
            </div>
            <div>
              <p className="text-xs text-fg-muted">Mode & Skenario</p>
              <p className="text-sm font-bold text-fg">
                {record.scenarioId} ·{" "}
                {record.mode === "exam" ? "Tugas dari Guru" : "Mode Edukasi"}
              </p>
            </div>
            <div>
              <p className="text-xs text-fg-muted">Jumlah Giliran</p>
              <p className="num-tabular text-sm font-bold text-fg">
                {record.turns.length} giliran
              </p>
            </div>
            <div>
              <p className="text-xs text-fg-muted">Pembaruan Terakhir</p>
              <p className="text-sm font-bold text-fg">
                {formatDateTime(record.updatedAt)}
              </p>
            </div>
          </SurfaceCard>

          <SurfaceCard className="overflow-x-auto p-0 sm:p-0">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-2 text-fg-muted">
                  <th className="px-3.5 py-2.5 font-bold">#</th>
                  <th className="px-3.5 py-2.5 font-bold">Pesan Siswa</th>
                  <th className="px-3.5 py-2.5 font-bold">Intent & Alasan</th>
                  <th className="px-3.5 py-2.5 font-bold">Node & Call</th>
                  <th className="px-3.5 py-2.5 font-bold">Model & Latensi</th>
                  <th className="px-3.5 py-2.5 font-bold">Teks Mentah AI vs Tampil</th>
                  <th className="px-3.5 py-2.5 font-bold">Validator & Panik</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {record.turns.map((entry) => {
                  const t = entry.trace;
                  return (
                    <tr key={`${t.turnNumber}-${entry.recordedAt}`} className="align-top">
                      <td className="num-tabular px-3.5 py-3 font-bold text-fg">
                        {t.turnNumber}
                        <span className="mt-0.5 block text-[11px] font-normal text-fg-muted">
                          {t.channel}
                        </span>
                      </td>
                      <td className="max-w-[200px] px-3.5 py-3 text-fg">
                        {t.studentText}
                      </td>
                      <td className="px-3.5 py-3">
                        <span className="inline-block rounded-md bg-brand-soft px-2 py-0.5 font-mono font-bold text-brand">
                          {t.classifiedIntent}
                        </span>
                        <p className="mt-1 text-[11px] text-fg-muted">
                          conf {entry.classificationReason.confidence.toFixed(2)} · kw:{" "}
                          {entry.classificationReason.matchedKeywords.join(", ") || "-"}
                        </p>
                      </td>
                      <td className="px-3.5 py-3 font-mono text-fg">
                        <div>
                          {t.nodeBefore} {"->"} {t.nodeAfter}
                        </div>
                        <div className="mt-1 text-[11px] text-fg-muted">
                          call: {t.callAction}
                        </div>
                      </td>
                      <td className="num-tabular px-3.5 py-3 text-fg">
                        <div className="font-semibold">
                          {t.modelName ?? `fallback (${t.fallbackReason})`}
                        </div>
                        <div className="mt-0.5 text-[11px] text-fg-muted">
                          {t.latencyMs} ms
                        </div>
                      </td>
                      <td className="max-w-[290px] space-y-1.5 px-3.5 py-3">
                        <div className="rounded-lg bg-surface-2 p-2 text-[11px] text-fg-muted">
                          <strong className="text-fg">Mentah: </strong>
                          {t.rawAiText ?? t.preValidationText}
                        </div>
                        <div className="rounded-lg border border-line bg-canvas p-2 text-[11px] text-fg">
                          <strong>Tampil: </strong>
                          {t.finalDisplayedText}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-mono text-[11px] text-fg">
                          {t.appliedModifiers.length > 0
                            ? t.appliedModifiers.join(", ")
                            : "NONE"}
                        </div>
                        <div className="num-tabular mt-1 text-[11px] text-fg-muted">
                          panic_delta: {entry.panicDelta >= 0 ? `+${entry.panicDelta}` : entry.panicDelta}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </SurfaceCard>

          {(record.callLogs?.length || record.voiceTurns?.length) ? (
            <SurfaceCard className="space-y-3 p-4" data-debug-voice-logs="true">
              <p className="text-xs font-bold text-fg">
                Telemetri Suara Panggilan & Transkrip (Khusus Guru & Penelitian)
              </p>
              {record.callLogs && record.callLogs.length > 0 ? (
                <div className="space-y-2.5">
                  {record.callLogs.map((log) => (
                    <div
                      key={log.callId}
                      className="space-y-1.5 rounded-xl border border-line bg-canvas p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-fg">
                        <span>
                          {log.callId} · {log.direction} ·{" "}
                          {log.answered
                            ? `durasi ${log.durationSeconds} dtk`
                            : "tidak dijawab"}
                        </span>
                        <span className="num-tabular text-fg-muted">
                          {formatDateTime(log.endedAt)}
                        </span>
                      </div>
                      {log.entries.map((entry, idx) => (
                        <div
                          key={`${log.callId}-${idx}`}
                          className="rounded-lg bg-surface px-2.5 py-1.5"
                        >
                          <span className="font-bold text-fg">
                            {entry.speaker}:{" "}
                          </span>
                          <span className="text-fg">{entry.text}</span>
                          {entry.voiceSource && (
                            <span className="ml-2 font-mono text-[11px] text-brand">
                              [voice_source={entry.voiceSource}
                              {entry.voiceName ? ` · voice=${entry.voiceName}` : ""}
                              {entry.fallbackReason
                                ? ` · reason=${entry.fallbackReason}`
                                : ""}
                              ]
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-1.5 text-xs">
                  {(record.voiceTurns ?? []).map((vt, idx) => (
                    <div
                      key={`${vt.callId}-${vt.turnIndex}-${idx}`}
                      className="rounded-xl border border-line bg-canvas px-3 py-2"
                    >
                      <span className="font-mono font-bold text-brand">
                        voice_source={vt.voiceSource}
                        {vt.voiceName ? ` (${vt.voiceName})` : ""}
                        {vt.fallbackReason ? ` · reason=${vt.fallbackReason}` : ""}
                      </span>
                      <p className="mt-1 text-fg">{vt.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>
          ) : null}

          {record.coachNoteEvents && record.coachNoteEvents.length > 0 && (
            <SurfaceCard className="space-y-2.5 p-4" data-debug-coach-telemetry="true">
              <p className="text-xs font-bold text-fg">
                Telemetri Penelitian Catatan Pelatih (Waktu Tampil & Dibuka Siswa)
              </p>
              <div className="space-y-1.5 text-xs">
                {record.coachNoteEvents.map((ev) => (
                  <div
                    key={ev.noteId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-canvas px-3 py-2"
                  >
                    <div className="max-w-xl">
                      <span className="font-bold text-fg">
                        Giliran #{ev.turnNumber}:{" "}
                      </span>
                      <span className="text-fg-muted">{ev.text}</span>
                    </div>
                    <div className="num-tabular font-mono text-[11px] text-fg">
                      tampil: {formatDateTime(ev.shownAt)} · dibuka:{" "}
                      {ev.openedByStudent && ev.openedAt
                        ? `Ya (${formatDateTime(ev.openedAt)})`
                        : "Belum"}
                    </div>
                  </div>
                ))}
              </div>
            </SurfaceCard>
          )}
        </div>
      )}
    </div>
  );
}
