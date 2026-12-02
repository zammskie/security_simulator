import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ButtonLink } from "../../../components/ui";

/**
 * Layar penutup materi: mengajak mencoba simulasi secara sukarela (bukan syarat).
 */
export function PracticeClosingScreen({
  judulPenutup,
  ringkasan,
  labelTombolSimulasi,
  hrefSimulasi,
  pointsEarned,
  onRestart,
}: {
  judulPenutup: string;
  ringkasan: string;
  labelTombolSimulasi: string;
  hrefSimulasi: string;
  pointsEarned: number;
  onRestart: () => void;
}) {
  return (
    <section data-materi-screen="practice_closing" className="space-y-6">
      <div className="space-y-3">
        <h2 className="font-display text-2xl leading-snug font-bold text-fg">
          {judulPenutup}
        </h2>
        <p className="type-materi-prose text-fg">{ringkasan}</p>
        <p className="num-tabular text-sm text-fg-muted">
          {pointsEarned > 0
            ? `Poin Detektif dari materi ini (+${pointsEarned} poin) sudah tercatat di server.`
            : "Progres materi tercatat di server saat kamu menyelesaikan langkah ini."}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <ButtonLink
          href={hrefSimulasi}
          variant="primary"
          size="lg"
          className="min-h-12 rounded-xl px-6 shadow-none"
        >
          <span>{labelTombolSimulasi}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </ButtonLink>

        <Link
          href="/student/materials"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-fg-muted hover:text-brand"
        >
          Kembali ke daftar materi
        </Link>

        <button
          type="button"
          onClick={onRestart}
          className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-fg-muted hover:text-brand"
        >
          Ulangi dari awal
        </button>
      </div>
    </section>
  );
}
