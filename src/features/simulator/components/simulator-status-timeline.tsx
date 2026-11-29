"use client";

import { Badge } from "../../../components/ui/badge";
import { SectionHeader } from "../../../components/ui/headers";
import { cn } from "../../../lib/cn";
import { ENDING_CLASSIFICATION_LABEL, formatTime } from "../../../lib/format";
import type { SimulatorSessionState } from "../contracts/engine-contracts";
import {
  NARRATIVE_STAGE_LABEL,
  NARRATIVE_STAGE_ORDER,
  RUNTIME_STATUS_LABEL,
} from "./simulator-stage-meta";

export function SimulatorStatusTimeline({
  session,
}: {
  session: SimulatorSessionState;
}) {
  const currentStageIndex = NARRATIVE_STAGE_ORDER.indexOf(session.currentStage);

  return (
    <aside className="space-y-5">
      {/* Status Percakapan & Indikator Tahap Naratif */}
      <div className="rounded-sm border border-ink-800 bg-ink-900 p-4">
        <SectionHeader
          code="STATUS PERCAKAPAN"
          title="Tahap Naratif Hybrid"
          subtitle="7 tahap terencana SC-01 pada Universal Simulator Engine."
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-b border-ink-800 pb-3 font-mono text-xs">
          <span className="text-paper-400">Status Sesi</span>
          <Badge
            tone={
              session.status === "COMPLETED"
                ? "signal"
                : session.status === "IN_PROGRESS"
                  ? "warn"
                  : "outline"
            }
            mono
          >
            {RUNTIME_STATUS_LABEL[session.status]}
          </Badge>
        </div>

        <ol className="mt-3 space-y-1.5 font-mono text-xs">
          {NARRATIVE_STAGE_ORDER.map((stage, idx) => {
            const isActive = stage === session.currentStage;
            const isPassed = idx < currentStageIndex;
            return (
              <li
                key={stage}
                className={cn(
                  "flex items-center justify-between rounded-xs border px-2.5 py-1.5",
                  isActive
                    ? "border-signal-500/50 bg-signal-950/60 text-signal-300"
                    : isPassed
                      ? "border-ink-800 bg-ink-950 text-paper-200"
                      : "border-ink-800/60 bg-ink-950/40 text-paper-400",
                )}
              >
                <span>{NARRATIVE_STAGE_LABEL[stage]}</span>
                {isActive && <span className="text-[10px] text-signal-400">AKTIF</span>}
              </li>
            );
          })}
        </ol>

        {/* Memori Konteks & Strategi Dialog (Khusus Mode Debug Pengembang) */}
        {session.contextMemory && (
          <div className="mt-4 space-y-1.5 border-t border-ink-800 pt-3 font-mono text-[11px]">
            <p className=" uppercase tracking-wider text-signal-300">
              Konteks & Strategi Dialog
            </p>
            <p className="text-paper-300">
              Jalur Perilaku:{" "}
              <span className="text-paper-100">{session.contextMemory.activePathway}</span>
            </p>
            <p className="text-paper-300">
              Topik Aktif:{" "}
              <span className="text-paper-100">{session.contextMemory.currentTopic}</span>
            </p>
            {session.lastDialoguePlan && (
              <p className="text-paper-300">
                Strategi:{" "}
                <span className="text-signal-300">{session.lastDialoguePlan.strategy}</span>
              </p>
            )}
            {session.lastTimingProfile && (
              <p className="text-paper-300">
                Jeda Ketik:{" "}
                <span className="text-paper-100">
                  {session.lastTimingProfile.primaryDelayMs} ms (
                  {session.lastTimingProfile.complexityLevel})
                </span>
              </p>
            )}
            {session.lastProviderMetadata && (
              <div className="mt-1 space-y-0.5 border-t border-ink-800/80 pt-1.5">
                <p className="text-paper-300">
                  Sumber Balasan:{" "}
                  <span
                    className={
                      session.lastProviderMetadata.isLiveAI
                        ? "text-signal-300"
                        : "text-warn-300"
                    }
                  >
                    {session.lastProviderMetadata.source}
                  </span>
                </p>
                {session.lastProviderMetadata.modelName && (
                  <p className="text-paper-300">
                    Model:{" "}
                    <span className="text-paper-100">
                      {session.lastProviderMetadata.modelName}
                    </span>
                  </p>
                )}
                {session.lastProviderMetadata.fallbackReason !== "NONE" && (
                  <p className="text-paper-400">
                    Alasan Fallback: {session.lastProviderMetadata.fallbackReason}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Pemisahan Klaim Chat vs Aksi Perangkat Simulasi */}
        {session.studentClaims.length > 0 && (
          <div className="mt-4 border-t border-ink-800 pt-3">
            <p className="font-mono text-[11px] uppercase tracking-wider text-warn-300">
              Klaim Siswa di Chat ({session.studentClaims.length})
            </p>
            <p className="mt-0.5 text-[11px] text-paper-300">
              Dicatat sebagai klaim percakapan (tidak otomatis memberikan izin perangkat).
            </p>
          </div>
        )}

        {/* Flag Skenario Aktif */}
        <div className="mt-4 border-t border-ink-800 pt-3">
          <p className="font-mono text-[11px] uppercase tracking-wider text-paper-400">
            Flag Skenario ({session.scenarioFlags.length})
          </p>
          {session.scenarioFlags.length === 0 ? (
            <p className="mt-1 font-mono text-xs text-paper-400">Belum ada flag aktif</p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-1">
              {session.scenarioFlags.map((flag) => (
                <span
                  key={flag}
                  className="rounded-xs border border-ink-700 bg-ink-950 px-1.5 py-0.5 font-mono text-[10px] text-paper-200"
                >
                  {flag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Ringkasan Resolusi apabila Selesai */}
        {session.endingStatus && (
          <div className="mt-4 rounded-sm border border-signal-600/40 bg-signal-950/40 p-3">
            <p className="font-mono text-[11px] uppercase tracking-wider text-signal-300">
              Status Resolusi Percakapan
            </p>
            <p className="mt-1 font-mono text-xs font-semibold text-paper-100">
              {ENDING_CLASSIFICATION_LABEL[session.endingStatus.classification]}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-paper-200">
              {session.endingStatus.summary}
            </p>
          </div>
        )}
      </div>

      {/* Linimasa Event Sesi (Event History) */}
      <div className="rounded-sm border border-ink-800 bg-ink-900 p-4">
        <SectionHeader
          code="EVENT LOG"
          title={`Riwayat Event Sesi (${session.eventHistory.length})`}
          subtitle="Log event immutable per giliran."
        />

        <ol
          aria-label="Linimasa event sesi"
          className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1 font-mono text-xs"
        >
          {[...session.eventHistory].reverse().map((ev) => (
            <li
              key={ev.id}
              className="rounded-xs border border-ink-800 bg-ink-950 p-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-[10px] text-paper-400">
                <span className="font-semibold text-signal-400">{ev.type}</span>
                <span>{formatTime(ev.timestamp)}</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-paper-200">{ev.label}</p>
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}
