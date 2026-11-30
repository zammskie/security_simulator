"use client";

import {
  BookOpen,
  Bug,
  CheckCircle2,
  ClipboardCheck,
  PauseCircle,
  RotateCcw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { SurfaceCard } from "../../../components/ui/card";
import type { SimMode } from "../../sim/score";
import { cn } from "../../../lib/cn";
import type { ScammerPersonaConfig } from "../engine/types";

export interface SimulatorCompanionPanelProps {
  mode: SimMode;
  persona: ScammerPersonaConfig;
  isSenderInspected: boolean;
  isFileInspected: boolean;
  isInactive: boolean;
  canShowDevDebug: boolean;
  debugMode: boolean;
  onChangeMode?: (next: SimMode) => void;
  onInspectSender: () => void;
  onRestart?: () => void;
  onFinishEarly: () => void;
  onPause?: () => void;
  onToggleDebug?: () => void;
  compact?: boolean;
}

export function SimulatorCompanionPanel({
  mode,
  persona,
  isSenderInspected,
  isFileInspected,
  isInactive,
  canShowDevDebug,
  debugMode,
  onInspectSender,
  onRestart,
  onFinishEarly,
  onPause,
  onToggleDebug,
  compact = false,
}: SimulatorCompanionPanelProps) {
  const shortName = persona.displayName.split("—")[0]?.trim() || persona.displayName;
  const isExam = mode === "exam";

  return (
    <div className={cn("flex flex-col gap-3.5", compact ? "p-3.5" : "")}>
      {/* Info Konteks Simulator (Bukan Tombol Pemilih Mode) */}
      <SurfaceCard className="space-y-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold",
              isExam
                ? "bg-accent-soft text-warn-fg"
                : "bg-brand-soft text-brand",
            )}
          >
            {isExam ? (
              <>
                <ClipboardCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Tugas dari Guru</span>
              </>
            ) : (
              <>
                <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Mode Edukasi</span>
              </>
            )}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-fg-muted">
          {isExam
            ? "Satu kali pengerjaan tanpa petunjuk. Hasil penilaian dicek oleh gurumu."
            : "Catatan pelatih dan indikator tampil selama ngobrol."}
        </p>
      </SurfaceCard>

      {/* Pemeriksaan Bukti Pengirim */}
      <SurfaceCard className="space-y-3 p-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent font-display text-sm font-bold text-accent-ink">
            {isExam ? "PK" : "KK"}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-fg">
              {isExam ? "Pengirim Pesan" : shortName}
            </p>
            <p className="num-tabular text-xs text-fg-muted">{persona.contactLabel}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onInspectSender}
          className={cn(
            "inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors",
            isSenderInspected
              ? "border-safe/40 bg-safe-soft text-safe"
              : "border-brand bg-brand-soft/60 text-brand hover:bg-brand-soft",
          )}
        >
          <Search className="h-4 w-4 shrink-0" />
          <span>
            {isSenderInspected
              ? isExam
                ? "Profil Pengirim Sudah Diperiksa"
                : "Profil Pengirim Sudah Diperiksa (+10)"
              : "Periksa Profil Pengirim"}
          </span>
        </button>

        {isSenderInspected && (
          <div className="rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-fg-muted">
            Nomor pribadi biasa (<span className="num-tabular">{persona.contactLabel}</span>),
            bukan akun bisnis resmi ekspedisi.
          </div>
        )}

        {isFileInspected && (
          <p className="text-xs font-semibold text-safe">
            {isExam
              ? "Properti berkas lampiran sudah diperiksa."
              : "Properti berkas lampiran sudah diperiksa (+10)."}
          </p>
        )}
      </SurfaceCard>

      {/* Kontrol Sesi (Pada Asesmen: hanya Akhiri Percakapan; tanpa Ulangi, Jeda, dan Debug) */}
      <SurfaceCard className="space-y-2 p-4">
        <p className="text-xs font-bold text-fg">Kontrol Sesi</p>
        <div className="grid gap-2">
          {!isInactive && (
            <button
              type="button"
              data-finish-conversation-btn="true"
              onClick={onFinishEarly}
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-semibold text-fg transition-colors hover:border-brand hover:text-brand"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Akhiri Percakapan</span>
            </button>
          )}

          {!isExam && (
            <div className="grid grid-cols-2 gap-2">
              {onRestart && (
                <button
                  type="button"
                  onClick={onRestart}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-semibold text-fg transition-colors hover:border-brand hover:text-brand"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  <span>Ulangi</span>
                </button>
              )}
              {!isInactive && onPause ? (
                <button
                  type="button"
                  onClick={onPause}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-semibold text-fg-muted transition-colors hover:border-line-strong hover:text-fg"
                >
                  <PauseCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>Jeda</span>
                </button>
              ) : (
                <span />
              )}
            </div>
          )}

          {!isExam && canShowDevDebug && onToggleDebug && (
            <button
              type="button"
              onClick={onToggleDebug}
              aria-pressed={debugMode}
              className={cn(
                "inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors",
                debugMode
                  ? "border-accent bg-accent-soft text-fg"
                  : "border-line bg-canvas text-fg-muted hover:text-fg",
              )}
            >
              <Bug className="h-3.5 w-3.5 shrink-0" />
              <span>{debugMode ? "Tutup Debug (Dev)" : "Debug (Dev)"}</span>
            </button>
          )}
        </div>
      </SurfaceCard>

      {/* Catatan Privasi Ringkas */}
      <div className="flex items-start gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-[11px] leading-relaxed text-fg-muted">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
        <p>
          Pesan dikirim ke AI & teks balasan dikirim ke penyedia layanan suara. Suara penipu
          dihasilkan komputer (bukan rekaman manusia). Jangan ketik data pribadi asli.
        </p>
      </div>
    </div>
  );
}
