import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-ink-950 px-4 text-center text-paper-100">
      <p className="font-mono text-xs uppercase tracking-wider text-signal-400">
        KODE 404 · BERKAS TIDAK DITEMUKAN
      </p>
      <h1 className="mt-2 text-2xl font-semibold text-paper-100">
        Halaman atau berkas kasus tidak tersedia
      </h1>
      <p className="mt-2 max-w-md text-xs leading-relaxed text-paper-300">
        Periksa kembali alamat halaman atau kembali ke halaman pemilih peran untuk melanjutkan.
      </p>
      <Link
        href="/login"
        className="mt-5 inline-flex items-center gap-2 rounded-sm border border-ink-700 bg-ink-900 px-3.5 py-2 font-mono text-xs text-paper-100 hover:border-signal-500/50 hover:text-signal-300"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Kembali ke Beranda</span>
      </Link>
    </div>
  );
}
