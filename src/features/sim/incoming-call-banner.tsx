"use client";

import { useEffect } from "react";
import { getCallAudioSingleton } from "./call-audio";
import { buildIncomingCallBannerView } from "./call-trigger";
import type { SimMode } from "./score";

export interface IncomingCallBannerProps {
  mode: SimMode;
  callerName?: string;
  isCallModalOpen?: boolean;
  onAnswerCall: () => void;
  onRejectCall: () => void;
}

export function IncomingCallBanner({
  mode,
  callerName = "Kurir Ekspedisi",
  isCallModalOpen = false,
  onAnswerCall,
  onRejectCall,
}: IncomingCallBannerProps) {
  const view = buildIncomingCallBannerView(mode, callerName);

  useEffect(() => {
    if (isCallModalOpen) return undefined;
    const player = getCallAudioSingleton();
    if (!player.isAnswered) {
      player.startRingtone();
    }
    return () => {
      if (!player.isAnswered) {
        player.stopRingtone();
      }
    };
  }, [isCallModalOpen]);

  return (
    <div
      role="region"
      aria-label="Pemberitahuan panggilan suara masuk"
      data-call-banner-mode={view.mode}
      className={
        view.mode === "exam"
          ? "flex flex-wrap items-center justify-between gap-2.5 border-b border-line bg-surface-2 px-4 py-3 text-xs text-fg"
          : "flex flex-wrap items-center justify-between gap-2.5 border-b border-accent/60 bg-accent-soft px-4 py-3 text-xs text-fg"
      }
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-bold text-fg">{view.headline}</p>
          {!isCallModalOpen && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand">
              <span className="h-2 w-2 animate-ping rounded-full bg-brand" />
              <span>Berdering...</span>
            </span>
          )}
        </div>
        <p className="leading-relaxed text-fg-muted">{view.description}</p>
        <p className="text-[11px] text-fg-subtle">
          Privasi: Teks balasan penipu dikirim ke penyedia layanan suara; suara penipu
          dihasilkan komputer (bukan rekaman manusia).
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onRejectCall}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-danger-fg/40 bg-danger-soft px-3.5 py-2 text-xs font-bold text-danger-fg transition-opacity hover:opacity-90"
        >
          Tolak
        </button>
        <button
          type="button"
          onClick={onAnswerCall}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-safe px-4 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
        >
          {isCallModalOpen ? "Telepon Aktif" : "Angkat"}
        </button>
      </div>
    </div>
  );
}
