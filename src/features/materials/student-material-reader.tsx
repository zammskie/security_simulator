import Link from "next/link";
import { ArrowRight, Clock, Lightbulb, ShieldCheck, Target } from "lucide-react";
import {
  Badge,
  ChannelBadge,
  MaterialCategoryBadge,
  PageHeader,
  ScenarioDevStatusBadge,
  SectionHeader,
  SurfaceCard,
} from "@/components/ui";
import type { Material, ScenarioSummary } from "@/types";
import { MarkCompletedButton } from "./mark-completed-button";

export function StudentMaterialReader({
  material,
  readAt,
  relatedScenarios,
}: {
  material: Material;
  readAt?: string;
  relatedScenarios: ScenarioSummary[];
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        backHref="/student/materials"
        backLabel="Kembali ke Materi"
        title={material.title}
        description={material.summary}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <MaterialCategoryBadge category={material.category} />
            <Badge tone="outline" mono>
              <Clock className="h-3.5 w-3.5" />
              {material.readingMinutes} menit baca
            </Badge>
            <MarkCompletedButton materialId={material.id} initialReadAt={readAt} />
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Isi Artikel */}
        <div className="min-w-0 space-y-5 lg:col-span-2">
          <SurfaceCard className="p-5 sm:p-6">
            <p className="text-xs font-bold text-brand">Pengantar</p>
            <p className="mt-2 text-[15px] leading-relaxed text-fg">
              {material.introduction}
            </p>
          </SurfaceCard>

          {material.sections.map((section, idx) => (
            <SurfaceCard key={section.heading} className="p-5 sm:p-6">
              <span className="num-tabular inline-flex rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand">
                Bagian {idx + 1}
              </span>
              <h2 className="type-h2 mt-2 text-fg">{section.heading}</h2>
              <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-fg-muted">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
              {section.points && section.points.length > 0 && (
                <ul className="mt-4 space-y-2 rounded-xl bg-surface-2 p-4 text-sm text-fg">
                  {section.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              )}
            </SurfaceCard>
          ))}

          {material.caseExamples.length > 0 && (
            <SurfaceCard className="p-5 sm:p-6">
              <SectionHeader
                title="Contoh Kejadian Sehari-hari"
                subtitle="Situasi yang sering dialami pelajar di ponsel."
              />

              <div className="mt-4 space-y-3.5">
                {material.caseExamples.map((example) => (
                  <div
                    key={example.title}
                    className="rounded-2xl border border-line bg-canvas p-4"
                  >
                    <h3 className="text-sm font-bold text-fg">{example.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
                      <strong className="text-fg">Situasi:</strong> {example.situation}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-brand">
                      <strong className="text-fg">Kenapa harus waspada:</strong>{" "}
                      {example.analysis}
                    </p>
                  </div>
                ))}
              </div>
            </SurfaceCard>
          )}

          <SurfaceCard className="p-5 sm:p-6">
            <SectionHeader
              title="Langkah Pencegahan Praktis"
              subtitle="Kebiasaan sederhana yang langsung melindungi akun dan HP kamu."
            />

            <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-fg">
              {material.preventionRecommendations.map((rec) => (
                <li
                  key={rec}
                  className="flex items-start gap-2.5 rounded-xl bg-surface-2 p-3.5"
                >
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-sm text-fg-muted">
                Sudah selesai membaca? Tandai selesai untuk menambah progres belajarmu.
              </p>
              <MarkCompletedButton materialId={material.id} initialReadAt={readAt} />
            </div>
          </SurfaceCard>
        </div>

        {/* Panel Samping */}
        <aside className="min-w-0 space-y-5">
          <SurfaceCard className="p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-fg">
              <Target className="h-4 w-4 text-brand" />
              <span>Tujuan Belajar</span>
            </p>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-fg-muted">
              {material.learningObjectives.map((obj) => (
                <li key={obj} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </SurfaceCard>

          <div className="rounded-2xl border border-[#F0CA5E] bg-[#FFF3C4] p-5 text-[#2B1F04] dark:border-[#6E5314] dark:bg-[#32260A] dark:text-[#FDE68A]">
            <p className="flex items-center gap-2 text-sm font-bold">
              <Lightbulb className="h-4 w-4 shrink-0" />
              <span>Inti yang Perlu Diingat</span>
            </p>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed">
              {material.keyTakeaways.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {relatedScenarios.length > 0 && (
            <SurfaceCard className="p-5">
              <SectionHeader
                title="Coba di Latihan Chat"
                subtitle="Uji pemahamanmu langsung di kasus terkait."
              />
              <div className="mt-3.5 space-y-2.5">
                {relatedScenarios.map((scenario) => (
                  <Link
                    key={scenario.id}
                    href={`/student/scenarios/${scenario.id}`}
                    className="block rounded-2xl border border-line bg-canvas p-3.5 transition-colors hover:border-brand"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-brand">
                        {scenario.code}
                      </span>
                      <ScenarioDevStatusBadge status={scenario.developmentStatus} />
                    </div>
                    <p className="mt-1 text-sm font-bold text-fg">
                      {scenario.title}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between">
                      <ChannelBadge channel={scenario.channel} />
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-brand">
                        <span>Buka</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </SurfaceCard>
          )}
        </aside>
      </div>
    </div>
  );
}
