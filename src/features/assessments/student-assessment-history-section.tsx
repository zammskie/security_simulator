import { CheckCircle2, Lightbulb, Lock, MessageSquareQuote } from "lucide-react";
import { Badge, SectionHeader, SurfaceCard } from "../../components/ui";
import { formatDateTime } from "../../lib/format";
import { formatFinalWalletSummaryLine } from "../simulator/scenarios/pre-chat-briefing";
import type {
  AssessmentSessionLabel,
  StudentAssessmentHistoryView,
} from "../../types";

const SESSION_LABEL_TEXT: Record<AssessmentSessionLabel, string> = {
  pretest: "Pretest",
  posttest: "Posttest",
  "latihan nilai": "Latihan nilai",
};

export function StudentAssessmentHistorySection({
  items,
}: {
  items: StudentAssessmentHistoryView[];
}) {
  if (items.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="student-assessment-history-heading"
      data-student-assessment-history="true"
      className="space-y-4"
    >
      <SectionHeader
        title="Asesmen dari Guru"
        subtitle="Status pengiriman sesi evaluasi kelas dan hasil penilaian dari gurumu."
      />

      <div className="space-y-3.5">
        {items.map((item) => {
          const res = item.resultsReleased ? item.releasedResult : null;

          return (
            <SurfaceCard
              key={item.attemptId}
              data-assessment-history-card={item.attemptId}
              data-results-released={res ? "true" : "false"}
              className="space-y-4 p-5 sm:p-6"
            >
              <div className="flex flex-col gap-2.5 border-b border-line pb-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  {item.sessionLabel && (
                    <Badge tone="warn">
                      {SESSION_LABEL_TEXT[item.sessionLabel]}
                    </Badge>
                  )}
                  <h3 className="text-base font-bold text-fg">
                    {item.sessionTitle}
                  </h3>
                  <span className="rounded-md border border-line bg-canvas px-2 py-0.5 text-xs font-medium text-fg-muted">
                    {item.neutralScenarioName}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!res ? (
                    <span
                      data-assessment-locked-badge="true"
                      className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-bold text-warn-fg"
                    >
                      <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Menunggu penilaian guru</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-safe-soft px-3 py-1 text-xs font-bold text-safe">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="num-tabular">
                        Skor {res.scoreTotal}/100
                      </span>
                    </span>
                  )}

                  <span className="num-tabular text-xs text-fg-muted">
                    {formatDateTime(item.endedAt ?? item.startedAt)}
                  </span>
                </div>
              </div>

              {!res ? (
                <div
                  data-assessment-locked-box="true"
                  className="flex items-start gap-2.5 rounded-xl border border-line bg-surface-2/75 p-4 text-xs leading-relaxed text-fg-muted sm:text-sm"
                >
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-warn-fg" aria-hidden="true" />
                  <p>
                    Jawabanmu sudah diterima. Skor, rincian penilaian, dan rangkuman
                    evaluasi dikunci sampai gurumu merilis hasil untuk sesi ini.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="num-tabular flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-semibold text-fg">
                    <span>Respons: {res.scoreResponse}/50</span>
                    <span>Forensik: {res.scoreForensic}/30</span>
                    <span>Efisiensi: {res.scoreEfficiency}/20</span>
                    {res.scorePenalty > 0 && (
                      <span className="text-danger-fg">
                        Penalti OOB: -{res.scorePenalty}
                      </span>
                    )}
                    <span className="text-fg-muted">
                      {formatFinalWalletSummaryLine(
                        res.initialWallet,
                        res.finalWallet,
                      )}
                    </span>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-2xl border border-[#F0CA5E] bg-[#FFF3C4] p-4 text-xs leading-relaxed text-[#2B1F04] dark:border-[#6E5314] dark:bg-[#32260A] dark:text-[#FDE68A]">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <p>
                      <strong className="font-bold">Rangkuman evaluasi.</strong>{" "}
                      {res.coachSummary}
                    </p>
                  </div>

                  {res.teacherNote && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-brand/25 bg-brand-soft/65 p-4 text-xs leading-relaxed text-fg">
                      <MessageSquareQuote
                        className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                        aria-hidden="true"
                      />
                      <p>
                        <strong className="font-bold text-brand">
                          Catatan dari gurumu:
                        </strong>{" "}
                        {res.teacherNote}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </SurfaceCard>
          );
        })}
      </div>
    </section>
  );
}
