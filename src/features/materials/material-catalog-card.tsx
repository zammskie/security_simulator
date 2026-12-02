import Link from "next/link";
import {
  ArrowRight,
  Clock,
  HelpCircle,
  Layers,
  MessageSquareText,
  Newspaper,
  Search,
} from "lucide-react";
import { ButtonLink } from "../../components/ui";
import { cn } from "../../lib/cn";
import { formatDate } from "../../lib/format";
import type {
  MaterialInteractiveCard,
  MaterialReadingStatus,
  StudentMaterialState,
} from "../../types";
import {
  MATERIAL_TOPIC_THEMES,
  MaterialReadingStatusLabel,
  MaterialTopicTile,
} from "./material-topic-theme";

const FEATURE_BADGE_MAP: Partial<
  Record<
    MaterialInteractiveCard["tipe"],
    { label: string; icon: "berita" | "alur" | "bedah" | "kuis" }
  >
> = {
  berita: { label: "Berita & Data Resmi", icon: "berita" },
  alur_visual: { label: "Ilustrasi Alur", icon: "alur" },
  bedah_pesan: { label: "Bedah Pesan", icon: "bedah" },
  kuis: { label: "Kuis Situasi", icon: "kuis" },
};

function FeatureBadgeIcon({
  icon,
}: {
  icon: "berita" | "alur" | "bedah" | "kuis";
}) {
  const cls = "h-3 w-3 shrink-0";
  if (icon === "berita") return <Newspaper className={cls} aria-hidden="true" />;
  if (icon === "alur") return <Layers className={cls} aria-hidden="true" />;
  if (icon === "bedah") return <Search className={cls} aria-hidden="true" />;
  return <HelpCircle className={cls} aria-hidden="true" />;
}

export function resolveMaterialItemStatus(
  item: StudentMaterialState,
): MaterialReadingStatus {
  if (item.status === "selesai" || Boolean(item.readAt)) return "selesai";
  if (item.status === "sedang") return "sedang";
  return "belum";
}

export function MaterialCatalogCard({
  item,
  isNextRecommended,
  linkedPracticeLabel,
}: {
  item: StudentMaterialState;
  isNextRecommended: boolean;
  linkedPracticeLabel: string;
}) {
  const { material, readAt } = item;
  const status = resolveMaterialItemStatus(item);
  const theme = MATERIAL_TOPIC_THEMES[material.category];
  const hasActiveScenario = material.relatedScenarioIds.includes("SC-01");

  const totalSections = Math.max(1, item.totalSectionCount ?? 3);
  const doneSections = item.completedSectionCount ?? 0;
  const activeSection = Math.min(totalSections, doneSections + 1);

  let statusText = "Belum dibaca";
  let actionLabel = "Mulai";
  let actionHref = `/student/materials/${material.id}`;
  let actionVariant: "primary" | "navy" | "secondary" = isNextRecommended
    ? "primary"
    : "navy";

  if (status === "sedang") {
    statusText = `Bagian ${activeSection} dari ${totalSections}`;
    actionLabel = "Lanjutkan";
    actionVariant = "primary";
  } else if (status === "selesai") {
    statusText = readAt ? `Selesai · ${formatDate(readAt)}` : "Selesai";
    actionLabel = "Baca ulang";
    actionHref = `/student/materials/${material.id}?ulang=1`;
    actionVariant = "secondary";
  }

  return (
    <article
      data-material-card={material.id}
      data-material-status={status}
      className={cn(
        "flex flex-col justify-between rounded-2xl p-4 sm:p-5",
        status === "sedang" && "border-2 border-brand bg-surface",
        status === "belum" &&
          isNextRecommended &&
          "border border-line-strong bg-surface",
        status === "belum" &&
          !isNextRecommended &&
          "border border-line bg-surface hover:border-line-strong",
        status === "selesai" &&
          "border border-line/85 bg-[#F8FAFE] text-fg dark:bg-[#10172B]",
      )}
    >
      <div>
        {/* Baris Atas: Tile Ikon Garis 48px + Label Berikutnya & Waktu Baca */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <MaterialTopicTile category={material.category} />
            <span className="text-xs font-semibold text-fg-muted">
              {theme.shortLabel}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {isNextRecommended && (
              <span className="rounded-md bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand">
                Berikutnya
              </span>
            )}
            <span className="num-tabular inline-flex items-center gap-1 rounded-md border border-line bg-canvas px-2 py-0.5 text-xs font-medium text-fg-muted">
              <Clock className="h-3 w-3 text-fg-subtle" aria-hidden="true" />
              <span>{material.readingMinutes} menit</span>
            </span>
          </div>
        </div>

        {/* Judul (maks 2 baris) & Deskripsi 1 Kalimat (maks 2 baris, min 14px di HP) */}
        <h2 className="type-h2 mt-3.5 line-clamp-2 text-fg">
          <Link
            href={actionHref}
            className="hover:text-brand focus-visible:rounded-sm"
          >
            {material.title}
          </Link>
        </h2>

        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-fg-muted">
          {material.summary}
        </p>

        {material.interactiveCardTypes &&
          material.interactiveCardTypes.length > 0 && (
            <div
              data-material-feature-badges={material.id}
              className="mt-3 flex flex-wrap items-center gap-1.5"
            >
              {material.interactiveCardTypes.map((cardType) => {
                const badge = FEATURE_BADGE_MAP[cardType];
                if (!badge) return null;
                return (
                  <span
                    key={cardType}
                    className="inline-flex items-center gap-1 rounded-md border border-line bg-canvas px-2 py-0.5 text-[11px] font-semibold text-fg-muted"
                  >
                    <FeatureBadgeIcon icon={badge.icon} />
                    <span>{badge.label}</span>
                  </span>
                );
              })}
            </div>
          )}
      </div>

      <div className="mt-4 space-y-2.5">
        {/* Status Berikon + Teks & Tombol Aksi */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line pt-3.5">
          <MaterialReadingStatusLabel
            status={status}
            progressLabel={statusText}
          />

          <ButtonLink
            href={actionHref}
            variant={actionVariant}
            size="md"
            className="min-h-11 rounded-xl px-4 text-xs sm:text-sm shadow-none"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </ButtonLink>
        </div>

        {/* Penghubung ke Simulator (Hanya bila skenario aktif, bebas bocoran di Mode Asesmen, tanpa kunci) */}
        {hasActiveScenario && (
          <Link
            href="/student/scenarios"
            data-simulator-connector={material.id}
            className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-line bg-canvas px-3 py-2 text-xs font-semibold text-fg hover:border-brand hover:text-brand"
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <MessageSquareText
                className="h-3.5 w-3.5 shrink-0 text-brand"
                aria-hidden="true"
              />
              <span className="truncate">
                <span className="font-normal text-fg-muted">Latihannya: </span>
                {linkedPracticeLabel}
              </span>
            </span>
            <ArrowRight
              className="h-3.5 w-3.5 shrink-0 text-fg-subtle"
              aria-hidden="true"
            />
          </Link>
        )}
      </div>
    </article>
  );
}
