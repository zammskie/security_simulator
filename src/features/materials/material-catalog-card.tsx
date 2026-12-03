import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ButtonLink } from "../../components/ui";
import { cn } from "../../lib/cn";
import type { MaterialReadingStatus, StudentMaterialState } from "../../types";
import { deriveMaterialStepProgress } from "./material-progress-format";

export function resolveMaterialItemStatus(
  item: StudentMaterialState,
): MaterialReadingStatus {
  return deriveMaterialStepProgress(item).status;
}

export function MaterialCatalogCard({
  item,
  isNextRecommended,
}: {
  item: StudentMaterialState;
  isNextRecommended: boolean;
  linkedPracticeLabel?: string;
}) {
  const { material } = item;
  const progress = deriveMaterialStepProgress(item);
  const orderNumber = String(material.order).padStart(2, "0");
  const shortSummary = material.ringkasanDaftar || material.summary;

  let actionHref = `/student/materials/${material.id}`;
  if (progress.status === "selesai") {
    actionHref = `/student/materials/${material.id}?ulang=1`;
  }

  // Baris tersorot opsional (hanya dipakai jika tidak ada banner di atas)
  if (isNextRecommended) {
    return (
      <article
        data-material-card={material.id}
        data-material-status={progress.status}
        data-material-highlighted="true"
        className="flex flex-col gap-3 border-l-2 border-l-brand py-3.5 pl-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-baseline gap-2.5">
            <span
              aria-hidden="true"
              className="num-tabular shrink-0 font-display text-sm font-bold text-brand"
            >
              {orderNumber}
            </span>
            <h2 className="font-display text-[18px] leading-snug font-bold text-fg">
              <Link
                href={actionHref}
                className="hover:text-brand focus-visible:rounded-sm"
              >
                {material.title}
              </Link>
            </h2>
          </div>

          <p className="pl-7 text-[15px] leading-snug text-fg-muted">
            {shortSummary}
          </p>

          <p className="num-tabular pl-7 text-[13px] leading-snug text-fg-muted">
            <span>{material.readingMinutes} menit</span>
            <span aria-hidden="true"> · </span>
            <span className="font-semibold text-brand">
              {progress.statusText}
            </span>
          </p>
        </div>

        <ButtonLink
          href={actionHref}
          variant="primary"
          size="md"
          className="min-h-11 shrink-0 rounded-xl px-4 text-sm shadow-none"
        >
          <span>Lanjutkan</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </ButtonLink>
      </article>
    );
  }

  // Baris polos: seluruh baris berupa satu tautan penuh, tinggi <= 96px di 1280px
  return (
    <Link
      href={actionHref}
      data-material-card={material.id}
      data-material-status={progress.status}
      data-material-highlighted="false"
      className="group flex min-h-11 items-center justify-between gap-4 rounded-lg py-3.5 transition-colors hover:bg-surface-2/60 sm:px-2"
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-baseline gap-2.5">
          <span
            aria-hidden="true"
            className="num-tabular shrink-0 font-display text-sm font-bold text-fg-subtle"
          >
            {orderNumber}
          </span>
          <h2 className="font-display text-[18px] leading-snug font-bold text-fg transition-colors group-hover:text-brand">
            {material.title}
          </h2>
        </div>

        <p className="pl-7 text-[15px] leading-snug text-fg-muted">
          {shortSummary}
        </p>

        <p className="num-tabular pl-7 text-[13px] leading-snug text-fg-muted">
          <span>{material.readingMinutes} menit</span>
          <span aria-hidden="true"> · </span>
          <span
            className={cn(
              progress.status === "sedang"
                ? "font-semibold text-brand"
                : "text-fg-muted",
            )}
          >
            {progress.statusText}
          </span>
        </p>
      </div>

      <ArrowRight
        aria-hidden="true"
        className="h-4 w-4 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
      />
    </Link>
  );
}
