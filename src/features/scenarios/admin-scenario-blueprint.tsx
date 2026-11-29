import {
  Badge,
  ChannelBadge,
  DifficultyBadge,
  OutcomeBar,
  OutcomePill,
  PageHeader,
  PublishBadge,
  SectionHeader,
} from "@/components/ui";
import { EVIDENCE_KIND_LABEL } from "@/lib/format";
import type { Scenario, ScenarioClassStat } from "@/types";

export function AdminScenarioBlueprint({
  scenario,
  stat,
  studentCount,
}: {
  scenario: Scenario;
  stat?: ScenarioClassStat;
  studentCount: number;
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        backHref="/admin/scenarios"
        backLabel="Cetak Biru Skenario"
        eyebrow={`CETAK BIRU ${scenario.code} · ${scenario.technique}`}
        title={scenario.title}
        description={scenario.teaser}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <PublishBadge status={scenario.status} />
            <ChannelBadge channel={scenario.channel} />
            <DifficultyBadge difficulty={scenario.difficulty} />
          </div>
        }
      />

      {/* Ringkasan Persona & Statistik Kelas */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-sm border border-ink-800 bg-ink-900 p-4">
          <p className="font-mono text-xs uppercase tracking-wider text-paper-400">
            Persona Penipu & Briefing Siswa
          </p>
          <dl className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-paper-400">Nama Tampilan</dt>
              <dd className="font-medium text-paper-100">{scenario.persona.displayName}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-paper-400">Kontak / Handle</dt>
              <dd className="font-mono text-paper-200">{scenario.persona.contactLabel}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-paper-400">Klaim Identitas</dt>
              <dd className="text-paper-200">{scenario.persona.claimedIdentity}</dd>
            </div>
          </dl>
          <p className="mt-3 border-t border-ink-800 pt-3 text-xs leading-relaxed text-paper-300">
            {scenario.briefing.situation}
          </p>
        </div>

        <div className="rounded-sm border border-ink-800 bg-ink-900 p-4">
          <p className="font-mono text-xs uppercase tracking-wider text-paper-400">
            Distribusi Hasil Kelas X BC 1
          </p>
          {stat ? (
            <div className="mt-3 space-y-3">
              <div className="flex items-baseline justify-between font-mono text-xs">
                <span className="text-paper-300">
                  Selesai: {stat.completedStudents} dari {studentCount} siswa
                </span>
                <span className="text-paper-400">
                  Sedang berjalan: {stat.inProgressStudents}
                </span>
              </div>
              <OutcomeBar counts={stat.outcomes} total={stat.completedStudents} />
            </div>
          ) : (
            <p className="mt-3 text-xs text-paper-300">
              Skenario masih berstatus draf dan belum memiliki sesi kelas.
            </p>
          )}
        </div>
      </div>

      {/* Tahap Percakapan (Stages) */}
      <section className="rounded-sm border border-ink-800 bg-ink-900 p-5">
        <SectionHeader
          code="01 · STAGES"
          title="Tahapan Percakapan & Taktik Tekanan"
          subtitle="Digunakan oleh ConversationEngine untuk mengarahkan balasan penipu."
        />

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {scenario.stages.map((stage) => (
            <div
              key={stage.id}
              className="rounded-sm border border-ink-800 bg-ink-950 p-4"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-signal-400">
                  TAHAP 0{stage.order}
                </span>
                <span className="font-mono text-[11px] text-paper-400">{stage.id}</span>
              </div>
              <h3 className="mt-1 text-sm font-semibold text-paper-100">{stage.title}</h3>
              <dl className="mt-2.5 space-y-1.5 text-xs">
                <div>
                  <dt className="font-mono text-[10px] uppercase text-paper-400">
                    Tujuan Penipu
                  </dt>
                  <dd className="text-paper-200">{stage.scammerGoal}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase text-paper-400">
                    Taktik Tekanan
                  </dt>
                  <dd className="text-paper-300">{stage.pressureTactic}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </section>

      {/* Evidence Inspector Items */}
      <section className="rounded-sm border border-ink-800 bg-ink-900 p-5">
        <SectionHeader
          code="02 · EVIDENCE INSPECTOR"
          title="Bukti yang Dapat Diklik Siswa"
          subtitle="Temuan di bawah ini disembunyikan dari briefing dan baru terungkap saat siswa mengeklik bukti."
        />

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {scenario.evidence.map((item) => (
            <div
              key={item.id}
              className="rounded-sm border border-ink-800 bg-ink-950 p-4"
            >
              <Badge tone="outline" mono>
                {EVIDENCE_KIND_LABEL[item.kind]}
              </Badge>
              <p className="mt-2 font-mono text-xs font-semibold text-paper-100">
                {item.label}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-paper-300">{item.finding}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Adaptive Endings & Coach Notes */}
      <section className="rounded-sm border border-ink-800 bg-ink-900 p-5">
        <SectionHeader
          code="03 · ADAPTIVE ENDINGS & COACH NOTE"
          title="Cabang Ending & Evaluasi Pasca-Simulasi"
          subtitle="Coach Note hanya muncul setelah sesi siswa berstatus selesai."
        />

        <div className="mt-4 space-y-3">
          {scenario.endings.map((ending) => (
            <div
              key={ending.id}
              className="rounded-sm border border-ink-800 bg-ink-950 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <OutcomePill outcome={ending.outcome} />
                  <h3 className="text-sm font-semibold text-paper-100">{ending.title}</h3>
                </div>
                <span className="font-mono text-xs text-paper-400">{ending.id}</span>
              </div>

              <p className="mt-2 text-xs text-paper-300">
                <span className="font-mono text-paper-400">Pemicu:</span> {ending.trigger}
              </p>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {ending.keyEvents.map((ev) => (
                  <span
                    key={`${ending.id}-${ev.type}-${ev.label}`}
                    className="rounded-xs border border-ink-700 bg-ink-900 px-2 py-0.5 font-mono text-[11px] text-paper-200"
                  >
                    {ev.type}: {ev.label}
                  </span>
                ))}
              </div>

              <div className="mt-3 border-t border-ink-800 pt-2.5">
                <p className="font-mono text-[11px] uppercase tracking-wider text-signal-300">
                  Coach Note
                </p>
                <p className="mt-1 text-xs leading-relaxed text-paper-200">
                  {ending.coachNote}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
