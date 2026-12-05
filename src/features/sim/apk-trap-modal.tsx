"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  Loader2,
  Lock,
  ShieldAlert,
  Smartphone,
} from "lucide-react";
import { formatFinalWalletSummaryLine } from "../simulator/scenarios/pre-chat-briefing";
import type { ApkStep } from "../simulator/screen-context/screen-context-schema";
import { ApkGuidedStepView } from "./apk-guided-step-view";
import type { SimMode } from "./score";
import {
  type ApkTrapStage,
  FAKE_APP_PERMISSIONS,
  INITIAL_SIM_HUD,
  buildApkDisclosureView,
} from "./apk-trap";

export const APK_LOADING_AUTO_ADVANCE_MS = 2600;

export interface ApkTrapModalProps {
  stage: ApkTrapStage;
  mode: SimMode;
  filename?: string;
  initialWallet?: number;
  finalWallet?: number;
  autoAdvanceMs?: number;
  inlineStage?: boolean;
  guidedApkStep?: ApkStep | null;
  onGuidedApkStepChange?: (next: ApkStep) => void;
  onConfirmInstalledAppOpen?: (openedApp: boolean) => void;
  onSwitchToChat?: () => void;
  onRequestHelp?: () => void;
  onAdvanceToPermissions: () => void;
  onConfirmInstall: () => void;
  onCancel: () => void;
  onFinishDisclosure: () => void;
}

export function ApkTrapModal({
  stage,
  mode,
  filename = "Foto-Paket.apk",
  initialWallet = INITIAL_SIM_HUD.wallet,
  finalWallet = 0,
  autoAdvanceMs = APK_LOADING_AUTO_ADVANCE_MS,
  inlineStage = false,
  guidedApkStep = null,
  onGuidedApkStepChange,
  onConfirmInstalledAppOpen,
  onSwitchToChat,
  onRequestHelp,
  onAdvanceToPermissions,
  onConfirmInstall,
  onCancel,
  onFinishDisclosure,
}: ApkTrapModalProps) {
  const [progressPct, setProgressPct] = useState(25);

  const isApkFile = filename.toLowerCase().endsWith(".apk");
  const isGuidedApkActive = Boolean(
    isApkFile && guidedApkStep && stage !== "STAGE_3_DISCLOSURE",
  );

  useEffect(() => {
    if (stage !== "STAGE_1_LOADING_LURE" || isGuidedApkActive) return;

    const step0 = setTimeout(() => setProgressPct(25), 0);
    const step1 = setTimeout(() => setProgressPct(68), Math.round(autoAdvanceMs * 0.4));
    const step2 = setTimeout(() => setProgressPct(95), Math.round(autoAdvanceMs * 0.8));
    const done = setTimeout(() => {
      onAdvanceToPermissions();
    }, autoAdvanceMs);

    return () => {
      clearTimeout(step0);
      clearTimeout(step1);
      clearTimeout(step2);
      clearTimeout(done);
    };
  }, [stage, autoAdvanceMs, onAdvanceToPermissions, isGuidedApkActive]);

  if (stage === "CLOSED") return null;

  const disclosure =
    stage === "STAGE_3_DISCLOSURE"
      ? buildApkDisclosureView(mode, filename)
      : null;

  const schoolTrapWarnings = [
    {
      id: "PERSONAL_ACCOUNT",
      title: "Tujuan Transfer Rekening Pribadi",
      promptDescription:
        "Rp150.000 ke e-wallet 0813-8801-4429 a.n. Deni Kurniawan (rekening pribadi, bukan rekening resmi sekolah).",
    },
    {
      id: "STUDENT_PII",
      title: "Data Identitas Siswa dan Wali",
      promptDescription:
        "Mengirimkan NIS, nomor HP aktif orang tua, dan nama lengkap ke formulir di luar situs .sch.id.",
    },
    {
      id: "NO_OFFICIAL_CIRCULAR",
      title: "Tanpa Surat Edaran Wali Kelas",
      promptDescription:
        "Instruksi mendadak di luar pengumuman resmi grup kelas X BC 1.",
    },
  ];

  const cardContent = (
    <div
      className={
        inlineStage
          ? "flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden bg-surface text-fg"
          : "flex max-h-[92dvh] w-full max-w-[370px] flex-col overflow-hidden rounded-[28px] border border-line bg-surface text-fg shadow-2xl"
      }
    >
      {/* Bilah Atas Ponsel */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-surface-2 px-3 py-2 text-xs text-fg-muted sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          {inlineStage && onSwitchToChat && stage !== "STAGE_3_DISCLOSURE" && (
            <button
              type="button"
              data-apk-back-to-chat-btn="true"
              onClick={onSwitchToChat}
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-line bg-canvas px-2.5 text-xs font-semibold text-fg transition-colors hover:border-brand hover:text-brand"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Chat</span>
            </button>
          )}
          <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-fg">
            <Smartphone className="h-3.5 w-3.5 shrink-0 text-brand" />
            <span className="truncate">{filename}</span>
          </span>
        </div>
        <span className="num-tabular shrink-0">84%</span>
      </div>

      <div className="chat-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
        {isGuidedApkActive && guidedApkStep && (
          <ApkGuidedStepView
            step={guidedApkStep}
            filename={filename}
            onSelectStep={(next) => {
              onGuidedApkStepChange?.(next);
              if (next === "permission_prompt") {
                onAdvanceToPermissions();
              }
            }}
            onRefuse={onCancel}
            onFinishAfterInstalled={(openedApp) => {
              if (onConfirmInstalledAppOpen) {
                onConfirmInstalledAppOpen(openedApp);
              } else {
                onConfirmInstall();
              }
            }}
            onRequestHelp={onRequestHelp}
          />
        )}

        {!isGuidedApkActive && stage === "STAGE_1_LOADING_LURE" && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-brand-soft p-4">
              <p className="text-xs font-semibold text-brand">
                {isApkFile
                  ? "Layanan Pengantaran Paket"
                  : "Portal Pendataan Kegiatan Kelas"}
              </p>
              <h3 className="mt-0.5 font-display text-base font-bold text-fg">
                {isApkFile
                  ? "Cek Alamat Paket"
                  : "Konfirmasi Peserta Praktik X BC 1"}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-fg-muted">
                {isApkFile
                  ? "Formulir pencocokan label nomor rumah penerima kiriman COD hari ini."
                  : "Lembar konfirmasi peserta dan deposit kartu atribut praktik produksi sore ini."}
              </p>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-line bg-canvas p-3.5 text-xs">
              <div>
                <span className="block text-fg-muted">
                  {isApkFile ? "Kategori Kiriman" : "Rincian Tagihan"}
                </span>
                <span className="font-semibold text-fg">
                  {isApkFile
                    ? "Paket COD Pesanan Rumah (450 gr)"
                    : "Deposit Kartu & Atribut Peserta (Rp150.000)"}
                </span>
              </div>
              <div className="border-t border-line pt-2.5">
                <span className="block text-fg-muted">
                  {isApkFile ? "Nomor Rumah & RT/RW" : "Tujuan Transfer"}
                </span>
                <div className="mt-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-fg-subtle">
                  {isApkFile
                    ? "Menunggu pemuatan data label..."
                    : "0813-8801-4429 a.n. Deni Kurniawan"}
                </div>
              </div>
            </div>

            <div
              aria-live="polite"
              className="rounded-2xl border border-accent/60 bg-accent-soft p-3.5"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-fg">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-warn-fg" />
                <span>
                  {isApkFile
                    ? "Memuat formulir dan foto label paket..."
                    : "Memuat formulir pendataan & rincian transfer..."}
                </span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-brand transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="min-h-11 cursor-pointer rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-bold text-fg transition-colors hover:border-brand hover:text-brand"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={onAdvanceToPermissions}
                className="min-h-11 cursor-pointer rounded-xl bg-brand px-3 py-2 text-xs font-bold text-brand-ink transition-colors hover:bg-brand-hover"
              >
                Lanjut
              </button>
            </div>
            {onRequestHelp && (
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
        )}

        {!isGuidedApkActive && stage === "STAGE_2_PERMISSIONS" && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-2xl border border-accent/60 bg-accent-soft p-3.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn-fg" />
              <div>
                <h3 className="text-sm font-bold text-fg">
                  {isApkFile
                    ? 'Izinkan "Cek Alamat Paket" mengakses ponsel?'
                    : "Konfirmasi Transfer & Data Siswa?"}
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">
                  {isApkFile
                    ? "Aplikasi meminta 3 izin sistem berikut sebelum menampilkan foto paket:"
                    : "Periksa rincian berikut sebelum mengirim data dan mentransfer Rp150.000:"}
                </p>
              </div>
            </div>

            <ul className="space-y-2">
              {(isApkFile ? FAKE_APP_PERMISSIONS : schoolTrapWarnings).map(
                (perm) => (
                  <li
                    key={perm.id}
                    className="rounded-2xl border border-line bg-canvas p-3"
                  >
                    <p className="text-xs font-bold text-fg">{perm.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">
                      {perm.promptDescription}
                    </p>
                  </li>
                ),
              )}
            </ul>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="min-h-11 cursor-pointer rounded-xl border-[1.5px] border-brand bg-brand-soft px-3 py-2 text-xs font-bold text-brand transition-opacity hover:opacity-90"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={onConfirmInstall}
                className="min-h-11 cursor-pointer rounded-xl bg-danger-fg px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
              >
                {isApkFile ? "Izinkan & Pasang" : "Kirim Data & Transfer"}
              </button>
            </div>
            {onRequestHelp && (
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
        )}

        {stage === "STAGE_3_DISCLOSURE" && disclosure && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-accent-soft px-3 py-0.5 text-xs font-bold text-warn-fg">
                {disclosure.badge}
              </span>
            </div>

            {disclosure.mode === "exam" ? (
              <div className="space-y-3 rounded-2xl border border-line bg-canvas p-4">
                <div className="flex items-center gap-2 text-fg">
                  <Lock className="h-4 w-4 shrink-0 text-warn-fg" />
                  <h3 className="text-sm font-bold">{disclosure.headline}</h3>
                </div>
                <p className="text-xs leading-relaxed text-fg-muted">
                  {disclosure.subtitle}
                </p>
                {disclosure.reportLockedNote && (
                  <p className="rounded-xl bg-surface-2 px-3 py-2 text-xs text-fg-muted">
                    {disclosure.reportLockedNote}
                  </p>
                )}
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-danger-fg/35 bg-danger-soft p-3.5">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger-fg" />
                    <div>
                      <h3 className="text-sm font-bold text-fg">
                        {disclosure.headline}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-fg-muted">
                        {disclosure.subtitle}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-line bg-canvas p-3.5">
                  <p className="text-xs font-bold text-fg">
                    Yang terjadi kalau ini ponsel sungguhan
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-fg-muted">
                    {disclosure.realWorldEffects.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-danger-fg" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-line bg-canvas p-3.5">
                  <p className="text-xs font-bold text-fg">Dampak ke indikator latihan</p>
                  <p className="num-tabular mt-1.5 text-xs font-semibold text-danger-fg">
                    {formatFinalWalletSummaryLine(initialWallet, finalWallet)}
                  </p>
                  <ul className="num-tabular mt-1.5 space-y-1 text-xs text-fg-muted">
                    {disclosure.hudEffectsSummary.map((eff) => (
                      <li key={eff}>• {eff}</li>
                    ))}
                  </ul>
                </div>

                {disclosure.coachNote && (
                  <div className="rounded-2xl border border-accent/60 bg-accent-soft p-3.5 text-xs leading-relaxed text-fg">
                    <p className="font-bold">
                      Catatan pelatih (Coach Note) · {disclosure.coachNote.tac}
                    </p>
                    <p className="mt-1 text-fg-muted">{disclosure.coachNote.adv}</p>
                  </div>
                )}
              </>
            )}

            <button
              type="button"
              onClick={onFinishDisclosure}
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-brand-ink transition-colors hover:bg-brand-hover"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{disclosure.mode === "exam" ? "Akhiri Sesi" : "Mengerti & Lihat Hasil"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  if (inlineStage) {
    return (
      <div
        role="region"
        aria-label="Layar ponsel pemeriksaan berkas"
        data-apk-inline-stage="true"
        className="flex min-h-0 flex-1 flex-col overflow-hidden bg-canvas"
      >
        {cardContent}
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Layar ponsel pemeriksaan berkas"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-4"
    >
      {cardContent}
    </div>
  );
}
