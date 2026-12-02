import { ExternalLink } from "lucide-react";
import type { MaterialNewsItem } from "../../../data/news/material-news";

/**
 * Layar Berita bergaya potongan media editorial.
 * Hanya dirender apabila item memiliki `terverifikasi === true`.
 */
export function NewsClippingScreen({ item }: { item: MaterialNewsItem }) {
  if (!item.terverifikasi) return null;

  return (
    <article data-materi-screen="news_clipping" className="space-y-5">
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-b border-line pb-3 text-sm text-fg-muted">
        <span className="font-bold text-fg">{item.outlet}</span>
        <span aria-hidden="true">·</span>
        <time className="num-tabular">{item.tanggal}</time>
      </div>

      <h2 className="font-display text-2xl leading-snug font-bold text-fg sm:text-[1.75rem]">
        {item.judulAsli}
      </h2>

      <p className="type-materi-prose text-fg">{item.ringkasan}</p>

      {item.kutipanLangsung && (
        <blockquote className="max-w-[60ch] border-l-2 border-brand pl-4 text-base leading-relaxed italic text-fg-muted">
          &ldquo;{item.kutipanLangsung}&rdquo;
        </blockquote>
      )}

      <div className="pt-2">
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-brand transition-colors hover:border-brand"
        >
          <span>Baca berita aslinya</span>
          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}
