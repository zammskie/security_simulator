"use client";

import { useEffect, useRef, useState } from "react";
import { Activity, Lock, Search, Shield, Wallet } from "lucide-react";
import type { ApkReportDecision } from "../../sim/apk-trap";
import type { SimMode } from "../../sim/score";
import { formatRupiahAmount } from "../scenarios/pre-chat-briefing";
import { cn } from "../../../lib/cn";

export function SimulatorHudBar({
  mode,
  hud,
  decisions,
  isEnded,
  highlightWallet = false,
}: {
  mode: SimMode;
  hud: { wallet: number; integ: number; panic?: number; pts?: number };
  decisions: ApkReportDecision[];
  isEnded: boolean;
  highlightWallet?: boolean;
  onChangeMode?: (nextMode: SimMode) => void;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [walletDropPulse, setWalletDropPulse] = useState(false);
  const [integDropPulse, setIntegDropPulse] = useState(false);
  const prevWalletRef = useRef(hud.wallet);
  const prevIntegRef = useRef(hud.integ);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];

    if (hud.wallet < prevWalletRef.current) {
      timers.push(setTimeout(() => setWalletDropPulse(true), 0));
      timers.push(setTimeout(() => setWalletDropPulse(false), 550));
    }
    if (hud.integ < prevIntegRef.current) {
      timers.push(setTimeout(() => setIntegDropPulse(true), 0));
      timers.push(setTimeout(() => setIntegDropPulse(false), 550));
    }

    prevWalletRef.current = hud.wallet;
    prevIntegRef.current = hud.integ;

    return () => {
      for (const t of timers) clearTimeout(t);
    };
  }, [hud.wallet, hud.integ]);

  // Mode Asesmen: tampilkan Saldo saja (sembunyikan Panik & Poin Detektif agar tidak membocorkan petunjuk)
  if (mode === "exam") {
    return (
      <div className="flex min-h-[50px] items-center justify-between gap-3 border-b border-line bg-surface px-3.5 py-2 sm:px-4">
        <div
          data-hud-wallet="true"
          data-wallet-highlighted={highlightWallet ? "true" : "false"}
          className={cn(
            "flex shrink-0 items-center gap-1.5 rounded-xl px-1.5 py-1 transition-colors duration-300",
            highlightWallet && "hud-wallet-highlight-once",
            walletDropPulse && "bg-danger-soft",
          )}
        >
          <Wallet className="h-4 w-4 shrink-0 text-brand" />
          <div>
            <strong
              className={cn(
                "num-tabular block text-[12px] font-bold leading-tight sm:text-[13px]",
                hud.wallet === 0 ? "text-danger-fg" : "text-fg",
              )}
            >
              {formatRupiahAmount(hud.wallet)}
            </strong>
            <span className="block text-[11px] leading-tight text-fg-muted">
              Saldo
            </span>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted">
          <Lock className="h-3.5 w-3.5 shrink-0 text-warn-fg" aria-hidden="true" />
          <span>
            {isEnded
              ? "Asesmen telah dikirim"
              : "Asesmen guru · Tanpa petunjuk selama sesi"}
          </span>
        </span>
      </div>
    );
  }

  const panicVal = hud.panic ?? 0;
  const ptsVal = hud.pts ?? 0;

  return (
    <div className="border-b border-line bg-surface">
      <button
        type="button"
        onClick={() => setDetailsOpen((prev) => !prev)}
        aria-expanded={detailsOpen}
        aria-label="Indikator HUD Simulasi"
        title="Ketuk untuk melihat arti indikator"
        className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-left transition-colors hover:bg-surface-2/50 sm:px-4"
      >
        <div
          data-hud-wallet="true"
          data-wallet-highlighted={highlightWallet ? "true" : "false"}
          className={cn(
            "flex shrink-0 items-center gap-1.5 rounded-xl px-1.5 py-1 transition-colors duration-300",
            highlightWallet && "hud-wallet-highlight-once",
            walletDropPulse && "bg-danger-soft",
          )}
        >
          <Wallet className="h-4 w-4 shrink-0 text-brand" />
          <div>
            <strong
              className={cn(
                "num-tabular block text-[12px] font-bold leading-tight transition-colors duration-300 sm:text-[13px]",
                hud.wallet === 0 ? "text-danger-fg" : "text-fg",
              )}
            >
              {formatRupiahAmount(hud.wallet)}
            </strong>
            <span className="block text-[11px] leading-tight text-fg-muted">
              Saldo
            </span>
          </div>
        </div>

        <div
          data-hud-integ="true"
          className={cn(
            "flex shrink-0 items-center gap-1.5 rounded-xl px-1.5 py-1 transition-colors duration-300",
            integDropPulse && "bg-danger-soft",
          )}
        >
          <Shield className="h-4 w-4 shrink-0 text-safe" />
          <div>
            <strong
              className={cn(
                "num-tabular block text-[12px] font-bold leading-tight transition-colors duration-300 sm:text-[13px]",
                hud.integ < 50 ? "text-danger-fg" : "text-fg",
              )}
            >
              {hud.integ}%
            </strong>
            <span className="block text-[11px] leading-tight text-fg-muted">
              Data
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 px-1 py-1">
          <Activity className="h-4 w-4 shrink-0 text-danger-fg" />
          <div>
            <strong
              className={cn(
                "num-tabular block text-[12px] font-bold leading-tight transition-colors duration-300 sm:text-[13px]",
                panicVal >= 30 ? "text-danger-fg" : "text-fg",
              )}
            >
              {panicVal}%
            </strong>
            <span className="block text-[11px] leading-tight text-fg-muted">
              Panik
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 px-1 py-1">
          <Search className="h-4 w-4 shrink-0 text-warn-fg" />
          <div>
            <strong className="num-tabular block text-[12px] font-bold leading-tight text-fg transition-colors duration-300 sm:text-[13px]">
              {ptsVal}
            </strong>
            <span className="block text-[11px] leading-tight text-fg-muted">
              Poin
            </span>
          </div>
        </div>
      </button>

      {detailsOpen && (
        <div className="space-y-2 border-t border-line bg-surface-2/60 px-4 py-3 text-xs text-fg-muted">
          <div className="grid gap-1.5 sm:grid-cols-2">
            <p>
              <strong className="text-fg">Saldo & Data:</strong> tabungan e-wallet dan
              kerahasiaan akunmu yang harus dijaga sampai percakapan selesai.
            </p>
            <p>
              <strong className="text-fg">Poin Detektif:</strong> bertambah saat kamu memeriksa
              profil pengirim atau memeriksa properti berkas sebelum membukanya.
            </p>
          </div>

          {decisions.length > 0 && (
            <div className="border-t border-line pt-2">
              <p className="font-semibold text-fg">
                Catatan Keputusan ({decisions.length})
              </p>
              <ul className="mt-1 space-y-0.5">
                {decisions.map((d) => (
                  <li key={d.id}>• {d.summary}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
