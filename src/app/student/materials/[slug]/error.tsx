"use client";

import Link from "next/link";

export default function StudentMaterialDetailError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      data-materi-page="true"
      className="mx-auto max-w-[680px] space-y-4 border-y border-line py-10"
    >
      <h1 className="type-materi-title text-fg">Materi belum bisa dibuka</h1>
      <p className="type-materi-prose text-fg-muted">
        Layar belajar mengalami gangguan sementara. Kamu bisa memuat ulang halaman
        ini atau kembali ke daftar materi.
      </p>
      <div className="flex flex-wrap items-center gap-4 pt-2">
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover"
        >
          Coba muat ulang
        </button>
        <Link
          href="/student/materials"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-fg-muted hover:text-brand"
        >
          Kembali ke Materi
        </Link>
      </div>
    </div>
  );
}
