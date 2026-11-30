import { ArrowRight, CheckCircle2, ClipboardList, Lock } from "lucide-react";
import { ButtonLink, SurfaceCard } from "../../components/ui";
import { formatDateTime } from "../../lib/format";

export function AssessmentSubmittedCard({
  sessionTitle,
  endedAt,
  autoClosed = false,
}: {
  sessionTitle: string;
  endedAt?: string;
  autoClosed?: boolean;
}) {
  return (
    <div
      data-assessment-submitted-screen="true"
      className="mx-auto max-w-lg py-6 sm:py-10"
    >
      <SurfaceCard className="space-y-5 border-2 border-line p-6 sm:p-8">
        <div className="flex items-start gap-3.5">
          <span
            aria-hidden="true"
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-safe-soft text-safe"
          >
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <div className="space-y-1">
            <p className="text-xs font-bold text-brand">{sessionTitle}</p>
            <h1 className="font-display text-xl leading-snug font-bold text-fg sm:text-2xl">
              Sudah dikirim. Hasil akan dibuka oleh gurumu.
            </h1>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-line bg-surface-2/70 p-4 text-xs leading-relaxed text-fg-muted sm:text-sm">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-warn-fg" aria-hidden="true" />
          <p>
            {autoClosed
              ? "Batas waktu sesi asesmen telah berakhir dan jawabanmu otomatis disimpan. Rincian penilaian tetap dikunci sampai dirilis oleh gurumu."
              : "Percobaan asesmen hanya dapat dikerjakan satu kali. Hasil penilaian tetap dikunci sampai dibuka oleh gurumu."}
          </p>
        </div>

        {endedAt && (
          <p className="num-tabular text-xs font-medium text-fg-muted">
            Waktu pengiriman: {formatDateTime(endedAt)}
          </p>
        )}

        <div className="flex flex-col gap-2.5 border-t border-line pt-4 sm:flex-row">
          <ButtonLink
            href="/student/progress"
            variant="primary"
            size="md"
            className="min-h-11 flex-1 rounded-xl"
          >
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            <span>Buka Riwayat</span>
          </ButtonLink>
          <ButtonLink
            href="/student/scenarios"
            variant="secondary"
            size="md"
            className="min-h-11 flex-1 rounded-xl"
          >
            <span>Kembali ke Latihan Chat</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </ButtonLink>
        </div>
      </SurfaceCard>
    </div>
  );
}
