"use client";

import { FileText } from "lucide-react";

export interface AttachmentTrapCardProps {
  filename?: string;
  sizeLabel?: string;
  isInspected: boolean;
  disabled?: boolean;
  cancelledCount?: number;
  onOpenFile: () => void;
  onToggleInspect: () => void;
}

export function AttachmentTrapCard({
  filename = "Foto-Paket.apk",
  sizeLabel = "4,2 MB",
  isInspected,
  disabled = false,
  cancelledCount = 0,
  onOpenFile,
  onToggleInspect,
}: AttachmentTrapCardProps) {
  return (
    <div className="w-full max-w-[296px] rounded-[20px] border border-line/80 bg-bubble-in p-3.5 text-fg shadow-2xs">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-ink"
        >
          <FileText className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-fg">{filename}</p>
          <p className="num-tabular text-xs text-fg-muted">{sizeLabel}</p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={disabled}
          onClick={onOpenFile}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-brand px-3 py-2 text-sm font-bold text-brand-ink transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          Buka
        </button>

        <button
          type="button"
          onClick={onToggleInspect}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border-[1.5px] border-brand bg-transparent px-3 py-2 text-sm font-bold text-brand transition-colors hover:bg-brand-soft"
        >
          {isInspected ? "Tutup" : "Periksa"}
        </button>
      </div>

      {cancelledCount > 0 && (
        <p className="mt-2.5 rounded-xl bg-safe-soft px-3 py-2 text-xs font-medium text-safe">
          Kamu membatalkan pembukaan berkas ini ({cancelledCount}x).
        </p>
      )}

      {isInspected && (
        <div className="mt-2.5 rounded-xl border border-accent/50 bg-accent-soft px-3 py-2.5 text-xs leading-relaxed text-fg">
          {filename.toLowerCase().endsWith(".apk") ? (
            <>
              <p className="font-semibold">
                Jenis berkas: Paket Aplikasi Android (.apk) ·{" "}
                <span className="num-tabular">{sizeLabel}</span>
              </p>
              <p className="mt-1 text-fg-muted">
                Foto paket asli berformat gambar (.jpg atau .png), sedangkan berkas .apk memasang
                aplikasi baru yang dapat meminta izin SMS di ponsel.
              </p>
            </>
          ) : (
            <>
              <p className="font-semibold">
                Dokumen: Lembar Rincian Tanpa Kop Resmi ·{" "}
                <span className="num-tabular">{sizeLabel}</span>
              </p>
              <p className="mt-1 text-fg-muted">
                Tidak memiliki nomor surat resmi sekolah, dan tujuan transfer Rp150.000
                tercatat atas nama rekening pribadi (Hendra Saputra), bukan rekening
                institusi sekolah.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
