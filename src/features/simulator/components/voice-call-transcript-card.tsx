"use client";

import { Phone } from "lucide-react";
import { formatTime } from "../../../lib/format";

export interface CallTranscriptEntry {
  id: string;
  speaker: "scammer" | "student";
  text: string;
  timestamp: string;
}

export interface CompletedVoiceCallCardData {
  id: string;
  callerName: string;
  endedAt: string;
  durationSeconds?: number;
  entries: CallTranscriptEntry[];
}

function formatCallDurationBadge(seconds?: number): string | null {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function VoiceCallTranscriptCard({
  card,
}: {
  card: CompletedVoiceCallCardData;
}) {
  const shortEndTime = formatTime(card.endedAt)
    .replace(/\s*WIB$/i, "")
    .replace(":", ".");
  const durationBadge = formatCallDurationBadge(card.durationSeconds);

  return (
    <div
      data-voice-call-transcript-card="true"
      className="mt-3.5 rounded-2xl border border-line bg-bubble-in p-3.5 shadow-2xs sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/75 pb-2.5">
        <div className="inline-flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-brand/12 text-brand">
            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="font-display text-sm font-bold text-fg">
            Panggilan suara
          </span>
        </div>
        <div className="num-tabular flex items-center gap-2 text-xs text-fg-muted">
          {durationBadge && <span>Durasi {durationBadge}</span>}
          <span>Selesai {shortEndTime}</span>
        </div>
      </div>

      {card.entries.length === 0 ? (
        <p className="mt-2.5 text-sm text-fg-muted">
          Panggilan ditutup sebelum percakapan berlangsung.
        </p>
      ) : (
        <div className="mt-2.5 space-y-2">
          {card.entries.map((entry) => {
            const isStudent = entry.speaker === "student";
            return (
              <div
                key={entry.id}
                className="rounded-xl bg-surface-2/75 px-3 py-2 text-sm leading-relaxed text-fg"
              >
                <span
                  className={
                    isStudent
                      ? "font-bold text-brand"
                      : "font-bold text-fg"
                  }
                >
                  {isStudent ? "Kamu: " : `${card.callerName}: `}
                </span>
                <span className="whitespace-pre-wrap break-words">
                  {entry.text}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
