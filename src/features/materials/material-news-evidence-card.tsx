import { Newspaper, ShieldCheck } from "lucide-react";
import type { MaterialNewsEvidenceCard } from "../../types";
import { MaterialNewsInlineLinks } from "./material-news-references-panel";

export function MaterialNewsEvidenceCardView({
  card,
}: {
  card: MaterialNewsEvidenceCard;
}) {
  return (
    <div data-material-news-card={card.id} className="space-y-4">
      {/* Header ala kliping laporan siber resmi */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-bold tracking-wide text-brand uppercase">
          <Newspaper className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Sorotan Berita & Data Resmi</span>
        </span>
        <span className="num-tabular text-xs font-medium text-fg-muted">
          {card.periode}
        </span>
      </div>

      {/* Judul & atribusi sumber resmi */}
      <div className="space-y-1.5">
        <h2 className="font-display text-lg leading-snug font-bold text-fg sm:text-xl">
          {card.judulBerita}
        </h2>
        <p className="text-xs font-semibold text-fg-muted">
          Sumber resmi:{" "}
          <span className="text-fg">{card.sumberResmi}</span>
        </p>
      </div>

      {/* Kotak Sorotan Fakta Kunci */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        {card.sorotanData.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-line bg-surface-2/75 p-3"
          >
            <p className="text-[11px] leading-snug font-medium text-fg-muted">
              {item.label}
            </p>
            <p className="mt-1 text-xs leading-snug font-bold text-fg sm:text-[13px]">
              {item.nilai}
            </p>
          </div>
        ))}
      </div>

      {/* Ringkasan Kasus Nyata */}
      <p className="text-sm leading-relaxed text-fg sm:text-[15px] sm:leading-7">
        {card.ringkasanKasus}
      </p>

      {/* Kotak Pelajaran Inti */}
      <div className="rounded-xl border border-brand/30 bg-brand-soft/60 p-3.5">
        <div className="flex items-start gap-2.5">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-brand"
            aria-hidden="true"
          />
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-brand">
              Pelajaran Penting untuk Pelajar
            </p>
            <p className="text-xs leading-relaxed text-fg sm:text-sm">
              {card.pelajaranInti}
            </p>
          </div>
        </div>
      </div>

      {/* Daftar Tautan Berita Asli */}
      <MaterialNewsInlineLinks references={card.rujukanBerita} />
    </div>
  );
}
