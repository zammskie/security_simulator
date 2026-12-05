"use client";

import { Maximize2, Mic, Phone, PhoneOff } from "lucide-react";
import type { LiveMiniCallSnapshot } from "../simulator/components/simulation-call-context";
import { formatCallDuration } from "./call-speech-recognition";

export interface MinimizedCallBarProps {
  variant: "mobile-bar" | "desktop-card";
  snapshot: LiveMiniCallSnapshot | null;
}

export function MinimizedCallBar({ variant, snapshot }: MinimizedCallBarProps) {
  if (!snapshot) return null;

  const captionLine = snapshot.isWaitingAudioStart
    ? "Menghubungkan suara..."
    : snapshot.syncedVisibleText.trim() || "Panggilan sedang berlangsung";

  const isMicDisabled =
    snapshot.isSubmittingReply || snapshot.isScammerResponding;

  const micStatusLine = snapshot.isListeningMic
    ? snapshot.liveMicTranscript.trim() || "Mendengarkan suaramu..."
    : snapshot.micErrorNote || "Jawab telepon dengan suara";

  if (variant === "mobile-bar") {
    return (
      <div
        role="region"
        aria-label="Panggilan telepon berlangsung"
        data-mini-call-bar="mobile"
        className="flex shrink-0 flex-col gap-1.5 border-b border-line bg-call-active-bg px-3 py-2 text-call-active-fg lg:hidden"
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            data-expand-call-btn="true"
            onClick={snapshot.onExpand}
            aria-label={`Kembali ke layar telepon penuh bersama ${snapshot.callerName}`}
            className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-xl px-1.5 text-left transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-call-active-fg/20">
              <Phone
                className="h-3.5 w-3.5 animate-pulse motion-reduce:animate-none"
                aria-hidden="true"
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-xs font-bold leading-tight">
                <span className="truncate">{snapshot.callerName}</span>
                <span className="num-tabular shrink-0 rounded-full bg-call-active-fg/15 px-1.5 py-0.5 text-[11px] font-semibold">
                  {formatCallDuration(snapshot.elapsedCallSeconds)}
                </span>
              </span>
              <span
                aria-live="polite"
                data-mini-call-caption="true"
                className="mt-0.5 block truncate text-[11px] opacity-90"
              >
                {captionLine}
              </span>
            </span>
            <Maximize2 className="h-4 w-4 shrink-0 opacity-85" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-mini-hangup-btn="true"
            onClick={snapshot.onHangup}
            aria-label="Akhiri panggilan"
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-danger-fg px-3 text-xs font-bold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-accent"
          >
            <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Akhiri</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl bg-call-bg/90 px-2.5 py-1 text-call-fg">
          <p
            aria-live="polite"
            className="min-w-0 flex-1 truncate text-xs text-call-muted"
            title={micStatusLine}
          >
            {micStatusLine}
          </p>
          <button
            type="button"
            data-mini-call-mic-btn="true"
            disabled={isMicDisabled}
            aria-pressed={snapshot.isListeningMic}
            onClick={snapshot.onToggleMicSpeak}
            aria-label="Tekan untuk Bicara (Mikrofon)"
            className={
              snapshot.isListeningMic
                ? "inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-3 text-xs font-bold text-accent-ink transition-opacity hover:opacity-95"
                : "inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-call-fg/20 bg-call-surface px-3 text-xs font-bold text-call-fg transition-colors hover:bg-call-surface-hover disabled:cursor-default disabled:opacity-50"
            }
          >
            <Mic
              className={
                snapshot.isListeningMic
                  ? "h-4 w-4 animate-pulse motion-reduce:animate-none"
                  : "h-4 w-4"
              }
              aria-hidden="true"
            />
            <span>{snapshot.isListeningMic ? "Kirim Suara" : "Bicara"}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Panggilan telepon berlangsung"
      data-mini-call-bar="desktop"
      className="mb-3 hidden flex-col gap-2.5 rounded-2xl border border-line bg-call-bg p-3 text-call-fg shadow-md lg:flex"
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          data-expand-call-btn="true"
          onClick={snapshot.onExpand}
          aria-label={`Kembali ke layar telepon penuh bersama ${snapshot.callerName}`}
          className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-xl px-1 text-left transition-colors hover:bg-call-surface focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-call-active-bg text-call-active-fg">
            <Phone
              className="h-4 w-4 animate-pulse motion-reduce:animate-none"
              aria-hidden="true"
            />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-sm font-bold leading-tight text-call-fg">
              {snapshot.callerName}
            </span>
            <span className="num-tabular block text-xs text-call-muted">
              Terhubung · {formatCallDuration(snapshot.elapsedCallSeconds)}
            </span>
          </span>
          <Maximize2 className="h-4 w-4 shrink-0 text-call-muted" aria-hidden="true" />
        </button>

        <button
          type="button"
          data-mini-hangup-btn="true"
          onClick={snapshot.onHangup}
          aria-label="Akhiri panggilan"
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-danger-fg px-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-accent"
        >
          <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Akhiri</span>
        </button>
      </div>

      <p
        aria-live="polite"
        data-mini-call-caption="true"
        className="truncate rounded-xl bg-call-surface px-2.5 py-2 text-xs leading-snug text-call-fg"
        title={captionLine}
      >
        {captionLine}
      </p>

      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          data-mini-call-mic-btn="true"
          disabled={isMicDisabled}
          aria-pressed={snapshot.isListeningMic}
          onClick={snapshot.onToggleMicSpeak}
          aria-label="Tekan untuk Bicara (Mikrofon)"
          className={
            snapshot.isListeningMic
              ? "inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-3 text-xs font-bold text-accent-ink transition-opacity hover:opacity-95"
              : "inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-call-fg/20 bg-call-surface px-3 text-xs font-bold text-call-fg transition-colors hover:bg-call-surface-hover disabled:cursor-default disabled:opacity-50"
          }
        >
          <Mic
            className={
              snapshot.isListeningMic
                ? "h-4 w-4 animate-pulse motion-reduce:animate-none"
                : "h-4 w-4"
            }
            aria-hidden="true"
          />
          <span>
            {snapshot.isListeningMic
              ? "Selesai & Kirim Suara"
              : "Tekan untuk Bicara"}
          </span>
        </button>
        <p
          aria-live="polite"
          className="truncate text-center text-[11px] text-call-muted"
          title={micStatusLine}
        >
          {micStatusLine}
        </p>
      </div>
    </div>
  );
}
