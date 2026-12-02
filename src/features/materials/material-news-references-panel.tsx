"use client";

import { useState } from "react";
import { ChevronDown, ExternalLink, Link2 } from "lucide-react";
import { cn } from "../../lib/cn";
import type { MaterialNewsReference } from "../../types";

/**
 * Daftar sumber berita asli di dalam kartu "Berita & Data".
 * Terlipat secara default supaya kartu tetap ringkas; siswa membuka bila ingin membaca beritanya.
 */
export function MaterialNewsInlineLinks({
  references,
}: {
  references: MaterialNewsReference[];
}) {
  const [open, setOpen] = useState(false);

  if (references.length === 0) return null;

  const mediaNames = Array.from(new Set(references.map((r) => r.media)));

  return (
    <div
      data-material-news-inline-links="true"
      className="border-t border-line pt-3"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-lg text-left"
      >
        <span className="inline-flex min-w-0 items-center gap-2">
          <Link2 className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-xs font-bold text-fg">
              Baca berita aslinya ({references.length} sumber)
            </span>
            <span className="block truncate text-[11px] text-fg-muted">
              {mediaNames.join(" · ")}
            </span>
          </span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-fg-muted transition-transform duration-200",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul className="mt-2 space-y-1.5">
          {references.map((ref) => (
            <li key={ref.id}>
              <a
                href={ref.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start justify-between gap-2 rounded-lg border border-line bg-surface-2/55 px-3 py-2 text-xs transition-colors hover:border-brand hover:bg-brand-soft/40"
              >
                <span className="min-w-0 leading-snug">
                  <span className="font-bold text-brand">{ref.media}</span>
                  <span className="mt-0.5 block font-medium text-fg group-hover:text-brand">
                    {ref.judul}
                  </span>
                </span>
                <ExternalLink
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-fg-subtle group-hover:text-brand"
                  aria-hidden="true"
                />
              </a>
            </li>
          ))}
          <li className="pt-1 text-[11px] leading-relaxed text-fg-muted">
            Tautan dibuka di tab baru dan berasal dari situs media atau lembaga resmi.
          </li>
        </ul>
      )}
    </div>
  );
}
