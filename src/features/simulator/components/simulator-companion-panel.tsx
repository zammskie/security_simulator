"use client";

import {
  Ban,
  CheckCircle2,
  ClipboardCheck,
  Flag,
  Lightbulb,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { SurfaceCard } from "../../../components/ui/card";
import { getScenarioBioLinkMeta } from "../../sim/scenario-meta";
import type { SimMode } from "../../sim/score";
import { cn } from "../../../lib/cn";
import type { ScenarioId, ScammerPersonaConfig } from "../engine/types";
import type { StudentCoachNoteItem } from "../runtime/student-conversation-http";
import { CoachNotesList } from "./coach-notes-list";

export interface SimulatorCompanionPanelProps {
  scenarioId?: ScenarioId;
  mode: SimMode;
  persona: ScammerPersonaConfig;
  isSenderInspected: boolean;
  isFileInspected: boolean;
  isLinkInspected?: boolean;
  isInactive: boolean;
  isPaused?: boolean;
  coachNotes?: readonly StudentCoachNoteItem[];
  seenCoachNoteIds?: ReadonlySet<string>;
  onMarkCoachNotesViewed?: () => void;
  onChangeMode?: (next: SimMode) => void;
  onInspectSender: () => void;
  onInspectLink?: () => void;
  onRestart?: () => void;
  onFinishEarly: () => void;
  onBlockContact?: () => void;
  onReportContact?: () => void;
  onPause?: () => void;
  compact?: boolean;
}

export function SimulatorCompanionPanel({
  scenarioId = "SC-01",
  mode,
  persona,
  isSenderInspected,
  isFileInspected,
  isLinkInspected = false,
  isInactive,
  isPaused = false,
  coachNotes = [],
  seenCoachNoteIds,
  onMarkCoachNotesViewed,
  onInspectSender,
  onInspectLink,
  onRestart,
  onFinishEarly,
  onBlockContact,
  onReportContact,
  onPause,
  compact = false,
}: SimulatorCompanionPanelProps) {
  const shortName =
    persona.displayName.split("—")[0]?.trim() || persona.displayName;
  const eduInitials =
    shortName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] ?? "")
      .join("")
      .toUpperCase() || "KK";
  const bioLinkMeta = getScenarioBioLinkMeta(scenarioId);
  const isExam = mode === "exam";
  const isEnded = isInactive && !isPaused;
  const resolvedSeenSet = seenCoachNoteIds ?? new Set<string>();
  const hasUnreadCoachNotes = coachNotes.some((n) => !resolvedSeenSet.has(n.id));

  return (
    <div className={cn("flex flex-col gap-3", compact ? "p-4" : "")}>
      {/* Kartu Atas Ringkas: Bar Status Tugas (Asesmen) atau Catatan Pelatih Terpadu (Edukasi Laptop) */}
      {isExam ? (
        <SurfaceCard
          className="flex items-center justify-between gap-2 px-3.5 py-2.5"
          data-companion-mode-card="exam"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-warn-fg">
            <ClipboardCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Tugas dari Guru</span>
          </span>
          <span className="text-[11px] text-fg-muted">1x · Tanpa petunjuk</span>
        </SurfaceCard>
      ) : !compact ? (
        <SurfaceCard
          className="space-y-2 p-3.5"
          data-companion-mode-card="edu"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-fg">
              <Lightbulb className="h-3.5 w-3.5 shrink-0 text-warn-fg" aria-hidden="true" />
              <span>
                Catatan Pelatih
                {coachNotes.length > 0 ? ` (${coachNotes.length})` : ""}
              </span>
            </span>
            {hasUnreadCoachNotes && onMarkCoachNotesViewed ? (
              <button
                type="button"
                data-mark-coach-read-btn="true"
                onClick={onMarkCoachNotesViewed}
                className="cursor-pointer text-[11px] font-bold text-brand hover:underline"
              >
                Tandai dilihat
              </button>
            ) : (
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-brand">
                Latihan
              </span>
            )}
          </div>

          <div
            className={cn(
              coachNotes.length > 0 &&
                "chat-scroll max-h-[250px] overflow-y-auto pr-0.5",
            )}
          >
            <CoachNotesList
              notes={coachNotes}
              seenNoteIds={resolvedSeenSet}
              onMarkAllViewed={onMarkCoachNotesViewed}
              hideHeader
            />
          </div>
        </SurfaceCard>
      ) : null}

      {/* Pemeriksaan Bukti Pengirim */}
      <SurfaceCard className="space-y-3 p-3.5">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent font-display text-sm font-bold text-accent-ink">
            {isExam ? "PK" : eduInitials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-fg">
              {isExam ? "Pengirim Pesan" : shortName}
            </p>
            <p className="num-tabular text-xs text-fg-muted">
              {persona.contactLabel}
            </p>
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
          <div className="space-y-2.5 rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-fg-muted">
            <p>
              Nomor pribadi biasa (
              <span className="num-tabular">{persona.contactLabel}</span>),{" "}
              {bioLinkMeta.senderRoleTail}
            </p>
            <div className="space-y-2 border-t border-line pt-2">
              <p className="font-mono text-[11px] text-fg">
                Tautan bio: {bioLinkMeta.bioDomain}
              </p>
              {onInspectLink && (
                <button
                  type="button"
                  data-inspect-bio-link-btn="true"
                  onClick={onInspectLink}
                  className={cn(
                    "inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors",
                    isLinkInspected
                      ? "border-safe/40 bg-safe-soft text-safe"
                      : "border-brand bg-brand-soft/60 text-brand hover:bg-brand-soft",
                  )}
                >
                  <Search className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {isLinkInspected
                      ? isExam
                        ? "Domain Tautan Sudah Diperiksa"
                        : "Domain Tautan Sudah Diperiksa (+10)"
                      : "Periksa Domain Tautan"}
                  </span>
                </button>
              )}
              {isLinkInspected && (
                <p className="text-xs leading-relaxed text-safe">
                  {bioLinkMeta.domainFinding}
                </p>
              )}
            </div>
          </div>
        )}

        {isFileInspected && (
          <p className="text-xs font-semibold text-safe">
            {isExam
              ? "Properti berkas lampiran sudah diperiksa."
              : "Properti berkas lampiran sudah diperiksa (+10)."}
          </p>
        )}

        {isLinkInspected && (
          <p className="text-xs font-semibold text-safe">
            {isExam
              ? "Domain tautan sudah diperiksa."
              : "Domain tautan sudah diperiksa (+10)."}
          </p>
        )}
      </SurfaceCard>

      {/* Kontrol Sesi: Blokir, Laporkan, & Akhiri Percakapan; Ulangi & Jeda hanya di Mode Edukasi */}
      <SurfaceCard className="space-y-2 p-3.5" data-session-controls="true">
        <p className="text-xs font-bold text-fg">Kontrol Sesi</p>
        <div className="grid gap-2">
          {(onBlockContact || onReportContact) && (
            <div className="grid grid-cols-2 gap-2">
              {onBlockContact && (
                <button
                  type="button"
                  data-block-contact-btn="true"
                  disabled={isEnded}
                  onClick={onBlockContact}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-danger-fg/40 bg-danger-soft/60 px-3 py-2 text-xs font-bold text-danger-fg transition-colors hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <Ban className="h-3.5 w-3.5 shrink-0" />
                  <span>Blokir</span>
                </button>
              )}
              {onReportContact && (
                <button
                  type="button"
                  data-report-contact-btn="true"
                  disabled={isEnded}
                  onClick={onReportContact}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-warn-fg/40 bg-warn-soft/60 px-3 py-2 text-xs font-bold text-warn-fg transition-colors hover:bg-warn-soft disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <Flag className="h-3.5 w-3.5 shrink-0" />
                  <span>Laporkan</span>
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            data-finish-conversation-btn="true"
            disabled={isEnded}
            onClick={onFinishEarly}
            className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-canvas px-3 py-2 text-xs font-semibold text-fg transition-colors hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-55"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Akhiri Percakapan</span>
          </button>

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
              {onPause && (
                <button
                  type="button"
                  data-pause-toggle-btn="true"
                  disabled={isEnded}
                  onClick={onPause}
                  className={cn(
                    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-55",
                    isPaused
                      ? "border-brand bg-brand font-bold text-white hover:opacity-95"
                      : "border-line bg-canvas font-semibold text-fg-muted hover:border-line-strong hover:text-fg",
                  )}
                >
                  {isPaused ? (
                    <>
                      <PlayCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>Lanjutkan</span>
                    </>
                  ) : (
                    <>
                      <PauseCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>Jeda</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </SurfaceCard>

      {/* Catatan Privasi Ringkas */}
      <div className="flex items-start gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-[11px] leading-relaxed text-fg-muted">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
        <p>
          Pesan dikirim ke AI & teks balasan dikirim ke penyedia layanan suara.
          Suara penipu dihasilkan komputer (bukan rekaman manusia). Jangan ketik
          data pribadi asli.
        </p>
      </div>
    </div>
  );
}
