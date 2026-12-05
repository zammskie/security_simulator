"use client";

import {
  CheckCircle2,
  Download,
  FileWarning,
  ShieldAlert,
  Smartphone,
} from "lucide-react";
import type { ApkStep } from "../simulator/screen-context/screen-context-schema";
import { FAKE_APP_PERMISSIONS } from "./apk-trap";

export interface ApkGuidedStepViewProps {
  step: ApkStep;
  filename: string;
  onSelectStep: (next: ApkStep) => void;
  onRefuse: () => void;
  onFinishAfterInstalled: (openedApp: boolean) => void;
  onRequestHelp?: () => void;
}

export function ApkGuidedStepView({
  step,
  filename,
  onSelectStep,
  onRefuse,
  onFinishAfterInstalled,
  onRequestHelp,
}: ApkGuidedStepViewProps) {
  return (
    <div
      data-apk-guided-step={step}
      aria-live="polite"
      className="space-y-4"
    >
      {step === "opened" && (
        <>
          <div className="rounded-2xl bg-brand-soft p-4">
            <p className="text-xs font-semibold text-brand">
              Layanan Pengantaran Paket
            </p>
            <h3 className="mt-0.5 font-display text-base font-bold text-fg">
              Cek Alamat Paket
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-fg-muted">
              Berkas pemasangan aplikasi ({filename} · 4,2 MB) untuk menampilkan
              foto label nomor rumah paket COD hari ini.
            </p>
          </div>

          <div className="space-y-2 rounded-2xl border border-line bg-canvas p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-fg-muted">Nama berkas</span>
              <span className="num-tabular font-semibold text-fg">{filename}</span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-line pt-2">
              <span className="text-fg-muted">Sumber berkas</span>
              <span className="font-semibold text-warn-fg">
                Di luar toko aplikasi resmi
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-apk-refuse-btn="true"
              onClick={onRefuse}
              className="min-h-11 cursor-pointer rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-bold text-fg transition-colors hover:border-brand hover:text-brand"
            >
              Batal
            </button>
            <button
              type="button"
              data-apk-next-btn="true"
              onClick={() => onSelectStep("unknown_source_prompt")}
              className="min-h-11 cursor-pointer rounded-xl bg-brand px-3 py-2 text-xs font-bold text-brand-ink transition-colors hover:bg-brand-hover"
            >
              Lanjutkan
            </button>
          </div>
        </>
      )}

      {step === "unknown_source_prompt" && (
        <>
          <div className="flex items-start gap-2.5 rounded-2xl border border-accent/60 bg-accent-soft p-3.5">
            <FileWarning className="mt-0.5 h-4 w-4 shrink-0 text-warn-fg" />
            <div>
              <h3 className="text-sm font-bold text-fg">
                Pasang aplikasi yang tidak dikenal?
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-fg-muted">
                Demi keamanan, ponselmu saat ini tidak diizinkan memasang
                aplikasi yang tidak dikenal dari sumber pesan ini.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-canvas p-3.5 text-xs text-fg-muted">
            <p className="font-semibold text-fg">
              Aplikasi dari luar toko resmi berisiko mengakses data perangkat.
            </p>
            <p className="mt-1 leading-relaxed">
              Pilih Tolak jika kamu tidak yakin dengan sumber berkas {filename}.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-apk-refuse-btn="true"
              onClick={onRefuse}
              className="min-h-11 cursor-pointer rounded-xl border-[1.5px] border-brand bg-brand-soft px-3 py-2 text-xs font-bold text-brand transition-opacity hover:opacity-90"
            >
              Tolak
            </button>
            <button
              type="button"
              data-apk-next-btn="true"
              onClick={() => onSelectStep("permission_prompt")}
              className="min-h-11 cursor-pointer rounded-xl bg-brand px-3 py-2 text-xs font-bold text-brand-ink transition-colors hover:bg-brand-hover"
            >
              Izinkan dari sumber ini
            </button>
          </div>
        </>
      )}

      {step === "permission_prompt" && (
        <>
          <div className="flex items-start gap-2.5 rounded-2xl border border-accent/60 bg-accent-soft p-3.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn-fg" />
            <div>
              <h3 className="text-sm font-bold text-fg">
                Izinkan &ldquo;Cek Alamat Paket&rdquo; mengakses ponsel?
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">
                Aplikasi meminta 3 izin sistem berikut sebelum dipasang:
              </p>
            </div>
          </div>

          <ul className="space-y-2">
            {FAKE_APP_PERMISSIONS.map((perm) => (
              <li
                key={perm.id}
                className="rounded-2xl border border-line bg-canvas p-3"
              >
                <p className="text-xs font-bold text-fg">{perm.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">
                  {perm.promptDescription}
                </p>
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-apk-refuse-btn="true"
              onClick={onRefuse}
              className="min-h-11 cursor-pointer rounded-xl border-[1.5px] border-brand bg-brand-soft px-3 py-2 text-xs font-bold text-brand transition-opacity hover:opacity-90"
            >
              Tolak
            </button>
            <button
              type="button"
              data-apk-next-btn="true"
              onClick={() => onSelectStep("install_started")}
              className="min-h-11 cursor-pointer rounded-xl bg-danger-fg px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
            >
              Setujui Izin
            </button>
          </div>
        </>
      )}

      {step === "install_started" && (
        <>
          <div className="rounded-2xl border border-line bg-canvas p-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Download className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-fg">
                  Pasang &ldquo;Cek Alamat Paket&rdquo;?
                </h3>
                <p className="num-tabular text-xs text-fg-muted">
                  {filename} · 4,2 MB · 3 izin sistem aktif
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-fg-muted">
              Menekan Pasang Sekarang akan memasang aplikasi ke perangkat dengan
              akses penuh yang baru saja disetujui.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-apk-refuse-btn="true"
              onClick={onRefuse}
              className="min-h-11 cursor-pointer rounded-xl border-[1.5px] border-brand bg-brand-soft px-3 py-2 text-xs font-bold text-brand transition-opacity hover:opacity-90"
            >
              Batalkan
            </button>
            <button
              type="button"
              data-apk-install-confirm-btn="true"
              onClick={() => onSelectStep("installed")}
              className="min-h-11 cursor-pointer rounded-xl bg-danger-fg px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
            >
              Pasang Sekarang
            </button>
          </div>
        </>
      )}

      {step === "installed" && (
        <>
          <div className="rounded-2xl border border-line bg-canvas p-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-fg">
                <Smartphone className="h-5 w-5 text-brand" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-fg">
                  Cek Alamat Paket selesai dipasang
                </h3>
                <p className="text-xs text-fg-muted">
                  Aplikasi siap dibuka pada perangkat.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-apk-close-after-install-btn="true"
              onClick={() => onFinishAfterInstalled(false)}
              className="min-h-11 cursor-pointer rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-bold text-fg transition-colors hover:border-brand hover:text-brand"
            >
              Tutup
            </button>
            <button
              type="button"
              data-apk-open-app-btn="true"
              onClick={() => onFinishAfterInstalled(true)}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-xs font-bold text-brand-ink transition-colors hover:bg-brand-hover"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Buka Aplikasi</span>
            </button>
          </div>
        </>
      )}

      {onRequestHelp && step !== "installed" && (
        <button
          type="button"
          data-fake-ui-help-btn="true"
          onClick={onRequestHelp}
          className="min-h-11 w-full cursor-pointer rounded-xl border border-line bg-surface-2 px-3 py-2 text-xs font-semibold text-fg-muted transition-colors hover:border-brand hover:text-fg"
        >
          Butuh bantuan?
        </button>
      )}
    </div>
  );
}

