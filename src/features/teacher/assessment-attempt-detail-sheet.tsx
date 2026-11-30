"use client";

import { useState } from "react";
import {
  CheckCircle2,
  MessageSquareQuote,
  Phone,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { Badge, Button } from "../../components/ui";
import { formatCallDuration } from "../sim/call-speech-recognition";
import { cn } from "../../lib/cn";
import { formatDateTime, formatTime } from "../../lib/format";
import { formatFinalWalletSummaryLine } from "../simulator/scenarios/pre-chat-briefing";
import type { SimIntentCategory } from "../sim/nodes";
import type { TeacherStudentAttemptDetail } from "../../types";

const INTENT_TONE: Record<
  SimIntentCategory,
  "signal" | "warn" | "danger" | "neutral"
> = {
  SAFE: "signal",
  PROBING: "warn",
  COMPROMISED: "danger",
  OUT_OF_BOUNDS: "neutral",
};

export function AssessmentAttemptDetailSheet({
  detail,
  resultsReleased,
  onClose,
  onNoteSaved,
}: {
  detail: TeacherStudentAttemptDetail;
  resultsReleased: boolean;
  onClose: () => void;
  onNoteSaved: (attemptId: string, nextNote: string | null) => void;
}) {
  const [noteText, setNoteText] = useState(detail.teacherNote ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  async function handleSaveNote() {
    if (isSaving) return;
    setIsSaving(true);
    setSavedNotice(null);
    try {
      const res = await fetch(
        `/api/teacher/attempts/${encodeURIComponent(detail.attemptId)}/note`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ note: noteText }),
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        teacherNote?: string | null;
      };
      if (res.ok && data.ok) {
        onNoteSaved(detail.attemptId, data.teacherNote ?? null);
        setSavedNotice("Catatan tersimpan.");
      } else {
        setSavedNotice("Gagal menyimpan catatan.");
      }
    } catch {
      setSavedNotice("Koneksi terputus saat menyimpan catatan.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="attempt-detail-heading"
      data-attempt-detail-dialog={detail.attemptId}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:p-4"
    >
      <div className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[24px] border border-line bg-surface text-fg sm:max-w-3xl sm:rounded-2xl">
        {/* Header Detail Siswa */}
        <div className="flex items-start justify-between gap-3 border-b border-line bg-surface px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="num-tabular text-xs font-bold text-brand">
                NIS {detail.nis}
              </span>
              <span className="text-xs text-fg-muted">· {detail.className}</span>
              {detail.hasCompromised ? (
                <Badge tone="danger">COMPROMISED: Ya</Badge>
              ) : (
                <Badge tone="signal">COMPROMISED: Tidak</Badge>
              )}
              <Badge tone="outline" mono>
                Node akhir: {detail.finalNode}
              </Badge>
            </div>
            <h2
              id="attempt-detail-heading"
              className="mt-1 font-display text-lg font-bold text-fg sm:text-xl"
            >
              {detail.fullName}
            </h2>
            <p className="num-tabular text-xs text-fg-muted">
              Mulai {formatDateTime(detail.startedAt)}
              {detail.endedAt ? ` · Selesai ${formatDateTime(detail.endedAt)}` : ""}
            </p>
          </div>

          <button
            type="button"
            aria-label="Tutup rincian percobaan"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line bg-canvas text-fg-muted hover:text-fg"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Isi Detail yang Dapat Digulir */}
        <div className="space-y-5 overflow-y-auto p-5">
          {/* 1. Rincian Skor (Respons 50, Forensik 30, Efisiensi 20) & Saldo */}
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border-2 border-brand bg-brand-soft/45 p-3.5">
              <p className="text-xs font-semibold text-fg-muted">Skor Total</p>
              <p className="num-tabular mt-0.5 font-display text-2xl font-bold text-brand">
                {detail.scoreTotal}
                <span className="text-sm font-medium text-fg-muted">/100</span>
              </p>
            </div>
            <div className="rounded-xl border border-line bg-canvas p-3.5">
              <p className="text-xs font-semibold text-fg-muted">Respons (50)</p>
              <p className="num-tabular mt-0.5 font-display text-xl font-bold text-fg">
                {detail.scoreResponse}/50
              </p>
            </div>
            <div className="rounded-xl border border-line bg-canvas p-3.5">
              <p className="text-xs font-semibold text-fg-muted">Forensik (30)</p>
              <p className="num-tabular mt-0.5 font-display text-xl font-bold text-fg">
                {detail.scoreForensic}/30
              </p>
            </div>
            <div className="rounded-xl border border-line bg-canvas p-3.5">
              <p className="text-xs font-semibold text-fg-muted">Efisiensi (20)</p>
              <p className="num-tabular mt-0.5 font-display text-xl font-bold text-fg">
                {detail.scoreEfficiency}/20
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface-2/65 px-4 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-fg">
              {detail.hasCompromised ? (
                <ShieldAlert className="h-4 w-4 text-danger-fg" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-safe" aria-hidden="true" />
              )}
              <span className="num-tabular">
                {formatFinalWalletSummaryLine(
                  detail.initialWallet,
                  detail.finalWallet,
                )}
              </span>
            </span>
            <span className="num-tabular text-fg-muted">
              Bukti forensik diperiksa:{" "}
              {detail.inspectedClues.length > 0
                ? detail.inspectedClues.join(", ")
                : "tidak ada"}
            </span>
          </div>

          {/* 2. Intent per Giliran */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold tracking-wide text-fg uppercase">
              Intent per Giliran ({detail.turnIntents.length} giliran)
            </h3>
            {detail.turnIntents.length === 0 ? (
              <p className="text-xs text-fg-muted">
                Siswa mengakhiri percakapan sebelum mengirim pesan balasan.
              </p>
            ) : (
              <div className="space-y-2">
                {detail.turnIntents.map((turn) => (
                  <div
                    key={`${turn.turn}-${turn.at}`}
                    className="rounded-xl border border-line bg-canvas p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="num-tabular font-bold text-fg">
                          Giliran #{turn.turn}
                        </span>
                        <span className="num-tabular text-fg-muted">
                          {turn.fromNode} → {turn.nextNode}
                        </span>
                      </div>
                      <Badge tone={INTENT_TONE[turn.intent]}>
                        {turn.intent}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-fg">
                      <strong className="font-semibold">Siswa:</strong>{" "}
                      {turn.studentText}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Transkrip Percakapan Lengkap */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold tracking-wide text-fg uppercase">
              Transkrip Percakapan ({detail.transcript.length} pesan)
            </h3>
            <div className="max-h-60 space-y-2 overflow-y-auto rounded-xl border border-line bg-canvas p-3.5 text-xs">
              {detail.transcript.map((msg) => {
                const isStudent = msg.sender === "student";
                return (
                  <div
                    key={msg.id}
                    className={cn(
                      "rounded-lg px-3 py-2",
                      isStudent
                        ? "ml-6 bg-brand text-brand-ink"
                        : "mr-6 border border-line bg-surface text-fg",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] opacity-80">
                      <span className="font-bold">
                        {isStudent ? detail.fullName : "Pengirim (Skenario)"}
                      </span>
                      <span className="num-tabular">{formatTime(msg.timestamp)}</span>
                    </div>
                    <p className="mt-1 leading-relaxed">{msg.text}</p>
                    {msg.attachmentLabel && (
                      <p className="mt-1 font-mono text-[11px] font-semibold underline">
                        Lampiran: {msg.attachmentLabel}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3B. Transkrip Lengkap Panggilan Suara (Khusus Guru, Tidak Tampil di Chat Siswa) */}
          {detail.callLogs && detail.callLogs.length > 0 && (
            <div className="space-y-2" data-teacher-call-logs="true">
              <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-fg uppercase">
                <Phone className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                <span>
                  Transkrip Panggilan Suara ({detail.callLogs.length} panggilan)
                </span>
              </h3>
              <div className="space-y-2.5">
                {detail.callLogs.map((callLog, idx) => (
                  <div
                    key={callLog.callId}
                    className="space-y-2 rounded-xl border border-line bg-canvas p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-fg">
                          Panggilan #{idx + 1} (
                          {callLog.direction === "student_initiated"
                            ? "Siswa menelepon dulu"
                            : "Penipu menelepon dulu"}
                          )
                        </span>
                        <Badge
                          tone={
                            !callLog.answered
                              ? "warn"
                              : callLog.status === "unconnected"
                                ? "danger"
                                : "signal"
                          }
                        >
                          {!callLog.answered
                            ? "Tidak dijawab"
                            : callLog.status === "unconnected"
                              ? `Tidak tersambung · ${formatCallDuration(callLog.durationSeconds)}`
                              : `Dijawab · ${formatCallDuration(callLog.durationSeconds)}`}
                        </Badge>
                      </div>
                      <span className="num-tabular text-[11px] text-fg-muted">
                        {formatTime(callLog.startedAt || callLog.endedAt)}
                      </span>
                    </div>

                    {callLog.entries.length === 0 ? (
                      <p className="text-fg-muted">
                        Tidak ada ucapan tercatat pada panggilan ini.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {callLog.entries.map((entry, eIdx) => (
                          <div
                            key={`${callLog.callId}-${eIdx}`}
                            className="rounded-lg border border-line/70 bg-surface px-3 py-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <span className="font-bold text-fg">
                                {entry.speaker === "student"
                                  ? detail.fullName
                                  : "Andi (Skenario)"}
                              </span>
                              {entry.speaker === "scammer" && entry.voiceSource && (
                                <Badge tone="outline" mono>
                                  voice_source={entry.voiceSource}
                                  {entry.fallbackReason
                                    ? ` (${entry.fallbackReason})`
                                    : ""}
                                </Badge>
                              )}
                            </div>
                            <p className="mt-1 leading-relaxed text-fg">
                              {entry.text}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Catatan Teks Guru */}
          <div className="space-y-2 border-t border-line pt-4">
            <label
              htmlFor="teacher-attempt-note"
              className="flex items-center gap-1.5 text-xs font-bold text-fg"
            >
              <MessageSquareQuote className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>Catatan Guru untuk Percobaan Ini</span>
            </label>
            <p className="text-xs text-fg-muted">
              {resultsReleased
                ? "Hasil sesi sudah dirilis: catatan ini dapat dilihat oleh siswa pemilik percobaan di halaman Riwayat."
                : "Hasil sesi belum dirilis: catatan ini tersimpan aman dan baru akan terlihat oleh siswa setelah Anda merilis hasil."}
            </p>
            <textarea
              id="teacher-attempt-note"
              rows={3}
              maxLength={1000}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Tulis umpan balik singkat untuk siswa ini..."
              className="w-full rounded-xl border border-line bg-surface p-3 text-sm text-fg placeholder:text-fg-subtle focus:border-brand focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              {savedNotice ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-safe">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{savedNotice}</span>
                </span>
              ) : (
                <span />
              )}
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isSaving}
                data-save-teacher-note="true"
                onClick={() => void handleSaveNote()}
                className="min-h-10 rounded-xl px-4"
              >
                <span>{isSaving ? "Menyimpan..." : "Simpan catatan"}</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
