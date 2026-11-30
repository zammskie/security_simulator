import Link from "next/link";
import { ArrowRight, BookOpen, Compass, MessageCircle } from "lucide-react";
import { SurfaceCard } from "../../components/ui";

export interface StartHereGuide {
  materialTitle: string;
  materialMinutes: number;
  materialHref: string;
  simulationName: string;
  simulationMinutes: number;
  simulationHref: string;
}

/**
 * Kartu keadaan kosong yang ramah untuk siswa baru (belum punya riwayat sama sekali).
 * Mengarahkan ke satu materi pendek dan satu simulasi tanpa menampilkan angka contoh.
 */
export function NewStudentStartCard({ guide }: { guide: StartHereGuide }) {
  return (
    <SurfaceCard
      data-start-here-card="true"
      className="space-y-4 border-2 border-brand/20 p-5 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"
        >
          <Compass className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold text-fg">
            Mulai dari sini
          </h2>
          <p className="mt-0.5 text-sm leading-relaxed text-fg-muted">
            Kamu belum punya riwayat. Pilih salah satu langkah ringan di bawah untuk memulai.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href={guide.materialHref}
          className="group flex min-h-14 flex-col justify-between rounded-xl border border-line bg-canvas p-3.5 transition-colors hover:border-brand motion-reduce:transition-none"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand">
              <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>1 Materi pendek · {guide.materialMinutes} menit</span>
            </span>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-brand motion-reduce:transition-none"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 line-clamp-2 text-sm font-semibold text-fg">
            {guide.materialTitle}
          </p>
        </Link>

        <Link
          href={guide.simulationHref}
          className="group flex min-h-14 flex-col justify-between rounded-xl border border-line bg-canvas p-3.5 transition-colors hover:border-brand motion-reduce:transition-none"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand">
              <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>1 Simulasi · {guide.simulationMinutes} menit</span>
            </span>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-brand motion-reduce:transition-none"
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 line-clamp-2 text-sm font-semibold text-fg">
            {guide.simulationName}
          </p>
        </Link>
      </div>
    </SurfaceCard>
  );
}
