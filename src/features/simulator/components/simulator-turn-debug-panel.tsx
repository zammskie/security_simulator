"use client";

import { useState } from "react";
import { Bug, ChevronDown, ChevronUp } from "lucide-react";
import type { TurnDebugTrace } from "../contracts/ai-conversation-contracts";

export interface SimulatorTurnDebugPanelProps {
  turns: TurnDebugTrace[];
  isDevEnvironment?: boolean;
}

/**
 * Panel Debug Per Giliran Khusus Mode Pengembangan (SC-01).
 * Dilarang tampil pada mode produksi (`NODE_ENV === "production"`).
 */
export function SimulatorTurnDebugPanel({
  turns,
  isDevEnvironment = false,
}: SimulatorTurnDebugPanelProps) {
  const [expanded, setExpanded] = useState(true);

  if (!isDevEnvironment || process.env.NODE_ENV === "production") {
    return null;
  }

  return (
    <aside
      aria-label="Panel Debug Pengembangan Per Giliran SC-01"
      data-dev-debug-panel="sc01-turns"
      className="rounded-sm border border-warn-400/40 bg-ink-950 p-3.5 text-xs text-paper-200"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-800 pb-2.5">
        <div className="flex items-center gap-2">
          <Bug className="h-4 w-4 text-warn-300" />
          <span className="font-mono text-xs font-semibold text-warn-300">
            DEV DEBUG PANEL · SC-01 ({turns.length} giliran)
          </span>
          <span className="rounded-xs border border-ink-700 bg-ink-900 px-1.5 py-0.5 font-mono text-[10px] text-paper-400">
            development only
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex cursor-pointer items-center gap-1 rounded-xs border border-ink-700 bg-ink-900 px-2.5 py-1 font-mono text-[11px] text-paper-200 hover:border-warn-400/50 hover:text-warn-300"
        >
          {expanded ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Ciutkan Tabel</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Buka Tabel</span>
            </>
          )}
        </button>
      </div>

      {expanded && (
        <div className="mt-3">
          {turns.length === 0 ? (
            <p className="rounded-xs border border-ink-800 bg-ink-900/60 px-3 py-2.5 font-mono text-[11px] text-paper-400">
              Belum ada giliran percakapan. Kirim pesan untuk melihat sumber balasan, model, teks
              mentah AI, validator/filter, intent, transisi node, dan latensi per giliran.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left text-[11px]">
                <thead>
                  <tr className="border-b border-ink-800 bg-ink-900/80 font-mono text-[10px] uppercase tracking-wide text-paper-400">
                    <th className="px-2.5 py-2">#</th>
                    <th className="px-2.5 py-2">Sumber</th>
                    <th className="px-2.5 py-2">Model</th>
                    <th className="px-2.5 py-2">Intent</th>
                    <th className="px-2.5 py-2">call_action</th>
                    <th className="px-2.5 py-2">Node (Sebelum → Sesudah)</th>
                    <th className="px-2.5 py-2">Latensi</th>
                    <th className="px-2.5 py-2">Validator / Filter Pengubah</th>
                    <th className="px-2.5 py-2">Teks Mentah AI (Sebelum Diubah)</th>
                    <th className="px-2.5 py-2">Teks Akhir Ditampilkan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-800/80 align-top">
                  {turns.map((t) => (
                    <tr
                      key={`dbg-turn-${t.turnNumber}-${t.channel}`}
                      className="hover:bg-ink-900/50"
                    >
                      <td className="px-2.5 py-2 font-mono font-semibold text-paper-300">
                        #{t.turnNumber}
                        {t.channel === "voice_call" && (
                          <span className="ml-1 block text-[9px] text-signal-300">
                            [telepon]
                          </span>
                        )}
                      </td>
                      <td className="px-2.5 py-2 font-mono">
                        <span
                          className={
                            t.replySource === "ai"
                              ? "inline-block rounded-xs border border-signal-500/50 bg-signal-950/70 px-1.5 py-0.5 font-semibold text-signal-300"
                              : "inline-block rounded-xs border border-warn-400/50 bg-warn-950/70 px-1.5 py-0.5 font-semibold text-warn-300"
                          }
                        >
                          {t.replySource}
                        </span>
                        {t.replySource === "fallback" && t.fallbackReason !== "NONE" && (
                          <span className="mt-1 block text-[10px] text-paper-400">
                            ({t.fallbackReason})
                          </span>
                        )}
                      </td>
                      <td className="px-2.5 py-2 font-mono text-paper-200">
                        {t.modelName ?? "-"}
                      </td>
                      <td className="px-2.5 py-2 font-mono text-signal-300">
                        {t.classifiedIntent}
                      </td>
                      <td className="px-2.5 py-2 font-mono">
                        <span
                          className={
                            t.callAction === "START_CALL"
                              ? "inline-block rounded-xs border border-signal-400 bg-signal-950 px-1.5 py-0.5 font-semibold text-signal-200"
                              : t.callAction === "OFFER_CALL"
                                ? "inline-block rounded-xs border border-warn-400/60 bg-warn-950/70 px-1.5 py-0.5 font-semibold text-warn-200"
                                : "text-paper-400"
                          }
                        >
                          {t.callAction}
                        </span>
                        {t.retriedInvalidPayload && (
                          <span className="mt-1 block text-[10px] text-warn-300">
                            [retry JSON]
                          </span>
                        )}
                      </td>
                      <td className="px-2.5 py-2 font-mono text-paper-200">
                        <span className="text-paper-400">{t.nodeBefore}</span>
                        <span className="mx-1 text-warn-300">→</span>
                        <span className="font-semibold text-paper-100">{t.nodeAfter}</span>
                      </td>
                      <td className="px-2.5 py-2 font-mono whitespace-nowrap text-paper-200">
                        {t.latencyMs} ms
                      </td>
                      <td className="px-2.5 py-2 font-mono">
                        {t.wasTextModified ? (
                          <div className="space-y-1">
                            <span className="inline-block rounded-xs border border-warn-400/50 bg-warn-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-warn-200">
                              YA ({t.appliedModifiers.length})
                            </span>
                            <ul className="list-inside list-disc text-[10px] text-warn-300">
                              {t.appliedModifiers.map((mod) => (
                                <li key={mod}>{mod}</li>
                              ))}
                            </ul>
                          </div>
                        ) : (
                          <span className="text-paper-400">Tidak diubah</span>
                        )}
                      </td>
                      <td className="max-w-[260px] px-2.5 py-2 whitespace-pre-wrap text-paper-300">
                        {t.rawAiText ?? (
                          <span className="italic text-paper-400">
                            (tidak ada — murni fallback aturan)
                          </span>
                        )}
                      </td>
                      <td className="max-w-[260px] px-2.5 py-2 whitespace-pre-wrap text-paper-100">
                        {t.finalDisplayedText}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
