import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Lightbulb,
  MessageCircle,
  ShieldAlert,
} from "lucide-react";
import {
  AttemptStatusPill,
  Badge,
  ButtonLink,
  Callout,
  ChannelBadge,
  DifficultyBadge,
  OutcomePill,
  PageHeader,
  SectionHeader,
  SurfaceCard,
  ThreatCategoryBadge,
} from "@/components/ui";
import { ENDING_CLASSIFICATION_LABEL, formatDateTime } from "@/lib/format";
import { isScenarioPlayable } from "@/features/simulator/scenarios/registry";
import type { AttemptView, ScenarioBriefing } from "@/types";

function getAvatarInitials(name: string): string {
  const clean = name.split("—")[0]?.trim() || name;
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "KK";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ""}${words[1]![0] ?? ""}`.toUpperCase();
}

export function StudentScenarioBriefing({
  briefing,
  attempts,
}: {
  briefing: ScenarioBriefing;
  attempts: AttemptView[];
}) {
  const isPlayable = isScenarioPlayable(briefing.id);
  const shortPersonaName =
    briefing.persona.displayName.split("—")[0]?.trim() || briefing.persona.displayName;
  const initials = getAvatarInitials(shortPersonaName);

  return (
    <div className="space-y-6">
      <PageHeader
        backHref="/student/scenarios"
        backLabel="Kembali ke Latihan Chat"
        title={briefing.title}
        description={briefing.teaser}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ThreatCategoryBadge category={briefing.category} />
            <ChannelBadge channel={briefing.channel} />
            <DifficultyBadge difficulty={briefing.difficulty} />
            <Badge tone="outline" mono>
              <Clock className="h-3.5 w-3.5" />
              Sekitar {briefing.estimatedMinutes} menit
            </Badge>
          </div>
        }
      />

      {/* Kartu Mulai Latihan */}
      {isPlayable ? (
        <SurfaceCard variant="navy" className="p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3.5">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F7C02B] font-display text-base font-bold text-[#141B2D]">
                {initials}
              </span>
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#F7C02B]">Siap dimainkan</p>
                <h2 className="type-h2 text-white">{shortPersonaName}</h2>
                <p className="max-w-xl text-sm leading-relaxed text-[#CBD5F5]">
                  Balas pesan dengan kalimatmu sendiri seperti chat biasa. Jangan pernah menulis
                  nomor HP, alamat rumah, atau OTP asli.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href={`/student/scenarios/${briefing.id}/simulate?mode=edu`}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#F7C02B] px-5 py-2.5 text-sm font-bold text-[#141B2D] transition-colors hover:bg-[#E5AD17]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Mulai Mode Edukasi</span>
              </Link>
              <Link
                href={`/student/scenarios/${briefing.id}/simulate?mode=exam`}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-white/15"
              >
                <span>Mode Asesmen</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </SurfaceCard>
      ) : (
        <Callout title="Kasus ini segera hadir" tone="warn">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>
              Kasus <strong>{briefing.title}</strong> sedang disiapkan. Sambil menunggu, kamu bisa
              langsung mencoba kasus <strong>Kurir Kilat Express</strong>.
            </p>
            <ButtonLink href="/student/scenarios/SC-01/simulate?mode=edu" size="sm">
              <span>Mainkan Kurir Kilat Express</span>
              <ArrowRight className="h-4 w-4" />
            </ButtonLink>
          </div>
        </Callout>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Kolom Utama */}
        <div className="min-w-0 space-y-5 lg:col-span-2">
          <SurfaceCard className="p-5 sm:p-6">
            <SectionHeader
              title="Situasi & Peranmu"
              subtitle="Gambaran singkat sebelum kamu membuka ruang chat."
            />

            <div className="mt-4 space-y-4 text-sm leading-relaxed text-fg-muted">
              <div>
                <p className="text-xs font-bold text-fg">Situasi Awal</p>
                <p className="mt-1">{briefing.briefing.situation}</p>
              </div>
              <div className="border-t border-line pt-3.5">
                <p className="text-xs font-bold text-fg">Peranmu</p>
                <p className="mt-1">{briefing.briefing.studentRole}</p>
              </div>
            </div>
          </SurfaceCard>

          <SurfaceCard className="p-5 sm:p-6">
            <SectionHeader
              title="Hal Penting Selama Latihan"
              subtitle="Semua berkas, nomor telepon, dan saldo di sini murni fiktif."
            />

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-accent/60 bg-accent-soft p-4">
                <p className="flex items-center gap-2 text-xs font-bold text-fg">
                  <AlertTriangle className="h-4 w-4 text-warn-fg" />
                  <span>Ingat Keamanan Data</span>
                </p>
                <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-fg-muted">
                  {briefing.briefing.importantWarnings.map((warning) => (
                    <li key={warning} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-warn-fg" />
                      <span>{warning}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl bg-surface-2 p-4">
                <p className="flex items-center gap-2 text-xs font-bold text-fg">
                  <MessageCircle className="h-4 w-4 text-brand" />
                  <span>Cara Bermain</span>
                </p>
                <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-fg-muted">
                  {briefing.briefing.simulationInstructions.map((instruction, index) => (
                    <li key={instruction} className="flex items-start gap-2">
                      <span className="num-tabular font-bold text-brand">
                        {index + 1}.
                      </span>
                      <span>{instruction}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {briefing.trackedPermissions && briefing.trackedPermissions.length > 0 && (
              <div className="mt-5 border-t border-line pt-4">
                <p className="flex items-center gap-2 text-xs font-bold text-fg">
                  <ShieldAlert className="h-4 w-4 text-danger-fg" />
                  <span>Izin HP Berbahaya yang Perlu Diwaspadai</span>
                </p>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                  {briefing.trackedPermissions.map((perm) => (
                    <div
                      key={perm.permission}
                      className="rounded-xl border border-line bg-canvas p-3"
                    >
                      <p className="text-xs font-bold text-fg">{perm.label}</p>
                      <p className="mt-1 text-xs leading-relaxed text-fg-muted">
                        {perm.riskDescription}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </SurfaceCard>

          {/* Riwayat Sesi Siswa pada Skenario Ini */}
          {attempts.length > 0 && (
            <SurfaceCard className="p-5 sm:p-6">
              <SectionHeader
                title="Riwayat Latihanmu di Kasus Ini"
                subtitle="Catatan pelatih terbuka untuk sesi yang sudah selesai."
              />

              <div className="mt-4 space-y-3.5">
                {attempts.map((attempt) => (
                  <div
                    key={attempt.id}
                    className="rounded-2xl border border-line bg-canvas p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <AttemptStatusPill status={attempt.status} />
                        {attempt.ending && <OutcomePill outcome={attempt.ending.outcome} />}
                        <span className="num-tabular text-xs text-fg-muted">
                          {formatDateTime(attempt.endedAt ?? attempt.startedAt)}
                        </span>
                      </div>
                      <span className="num-tabular text-xs font-medium text-fg-muted">
                        {attempt.messageCount} pesan · {attempt.evidenceInspected}/
                        {attempt.evidenceTotal} bukti dicek
                      </span>
                    </div>

                    {attempt.ending && (
                      <p className="mt-2 text-sm font-bold text-fg">
                        {attempt.ending.title}{" "}
                        <span className="text-xs font-normal text-fg-muted">
                          ({ENDING_CLASSIFICATION_LABEL[attempt.ending.classification]})
                        </span>
                      </p>
                    )}

                    {attempt.status === "selesai" && attempt.coachNote ? (
                      <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#F0CA5E] bg-[#FFF3C4] p-3 text-xs leading-relaxed text-[#2B1F04] dark:border-[#6E5314] dark:bg-[#32260A] dark:text-[#FDE68A]">
                        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
                        <p>
                          <strong className="font-bold">Catatan pelatih.</strong>{" "}
                          {attempt.coachNote}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-fg-muted">
                        Catatan pelatih baru terbuka setelah sesi selesai.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </SurfaceCard>
          )}
        </div>

        {/* Kolom Samping */}
        <aside className="min-w-0 space-y-5">
          <SurfaceCard className="p-5">
            <p className="text-xs font-bold text-fg">Kontak Pengirim</p>
            <div className="mt-3 flex items-start gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent font-display text-sm font-bold text-accent-ink">
                {initials}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-fg">{shortPersonaName}</p>
                <p className="num-tabular text-xs text-fg-muted">
                  {briefing.persona.contactLabel}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-fg-subtle">
                  Mengaku sebagai: {briefing.persona.claimedIdentity}
                </p>
              </div>
            </div>
          </SurfaceCard>

          <SurfaceCard className="p-5">
            <p className="text-xs font-bold text-fg">Yang Dilatih di Sini</p>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-fg-muted">
              {briefing.learningGoals.map((goal) => (
                <li key={goal} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                  <span>{goal}</span>
                </li>
              ))}
            </ul>
          </SurfaceCard>

          {briefing.relatedMaterials.length > 0 && (
            <SurfaceCard className="p-5">
              <p className="text-xs font-bold text-fg">Bacaan Pendukung</p>
              <div className="mt-3 space-y-2">
                {briefing.relatedMaterials.map((material) => (
                  <Link
                    key={material.id}
                    href={`/student/materials/${material.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-canvas p-3 text-xs font-semibold text-fg transition-colors hover:border-brand hover:text-brand"
                  >
                    <span className="min-w-0 truncate">{material.title}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-brand" />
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
