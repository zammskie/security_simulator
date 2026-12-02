"use client";

import { Lightbulb } from "lucide-react";
import { cn } from "../../../lib/cn";
import { formatTime } from "../../../lib/format";
import type { StudentCoachNoteItem } from "../runtime/student-conversation-http";

function formatShortCoachTime(iso: string): string {
  return formatTime(iso).replace(/\s*WIB$/i, "").replace(":", ".");
}

export interface CoachNotesListProps {
  notes: readonly StudentCoachNoteItem[];
  seenNoteIds: ReadonlySet<string>;
  onMarkAllViewed?: () => void;
  hideHeader?: boolean;
  className?: string;
}

/**
 * Daftar Catatan Pelatih (terbaru di atas) untuk kartu Catatan Pelatih di panel kanan (laptop)
 * dan lembar bawah header chat (HP). Penanda "baru" hilang setelah dilihat siswa.
 */
export function CoachNotesList({
  notes,
  seenNoteIds,
  onMarkAllViewed,
  hideHeader = false,
  className,
}: CoachNotesListProps) {
  if (notes.length === 0) {
    return (
      <p
        data-coach-notes-empty="true"
        className="text-xs leading-relaxed text-fg-muted"
      >
        Belum ada catatan. Petunjuk taktik muncul setelah kamu membalas pesan.
      </p>
    );
  }

  const newestFirst = [...notes].reverse();
  const hasUnread = newestFirst.some((n) => !seenNoteIds.has(n.id));

  return (
    <div
      data-coach-notes-list="true"
      className={cn("space-y-2.5", className)}
      onClick={() => {
        if (hasUnread) {
          onMarkAllViewed?.();
        }
      }}
    >
      {!hideHeader && (
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-fg">
            <Lightbulb className="h-3.5 w-3.5 shrink-0 text-warn-fg" aria-hidden="true" />
            <span>Catatan pelatih ({notes.length})</span>
          </span>
          {hasUnread && onMarkAllViewed && (
            <button
              type="button"
              data-mark-coach-read-btn="true"
              onClick={(e) => {
                e.stopPropagation();
                onMarkAllViewed();
              }}
              className="cursor-pointer text-[11px] font-bold text-brand hover:underline"
            >
              Tandai dilihat
            </button>
          )}
        </div>
      )}

      <div className="space-y-2">
        {newestFirst.map((note) => {
          const isNew = !seenNoteIds.has(note.id);
          return (
            <div
              key={note.id}
              data-coach-note-item={note.id}
              data-coach-note-new={isNew ? "true" : "false"}
              className={cn(
                "rounded-xl border px-3 py-2.5 text-xs leading-relaxed transition-colors",
                isNew
                  ? "border-accent/55 bg-accent-soft text-fg"
                  : "border-line bg-canvas text-fg-muted",
              )}
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="num-tabular font-bold text-fg">
                    Giliran #{note.turnNumber}
                  </span>
                  {isNew && (
                    <span
                      data-coach-new-badge="true"
                      className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-ink"
                    >
                      baru
                    </span>
                  )}
                </div>
                <span className="num-tabular text-[11px] text-fg-subtle">
                  {formatShortCoachTime(note.timestamp)}
                </span>
              </div>
              <p className="text-fg">{note.text}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
