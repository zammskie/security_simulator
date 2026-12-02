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
  linkedPracticeLabel,
}: {
  item: StudentMaterialState;
  isNextRecommended: boolean;
  linkedPracticeLabel: string;
}) {
  const { material } = item;
  const progress = deriveMaterialStepProgress(item);
  const hasActiveScenario = material.relatedScenarioIds.includes("SC-01");
  const orderNumber = String(material.order).padStart(2, "0");

  let actionLabel = "Mulai";
  let actionHref = `/student/materials/${material.id}`;

  if (progress.status === "sedang") {
    actionLabel = "Lanjutkan";
  } else if (progress.status === "selesai") {
    actionLabel = "Baca ulang";
    actionHref = `/student/materials/${material.id}?ulang=1`;
  }

  return (
    <article
      data-material-card={material.id}
      data-material-status={progress.status}
      data-material-highlighted={isNextRecommended ? "true" : "false"}
      className={cn(
        "flex flex-col gap-3 py-5 transition-colors sm:flex-row sm:items-start sm:justify-between sm:gap-6",
        isNextRecommended &&
          "-mx-4 rounded-xl bg-surface px-4 sm:-mx-5 sm:px-5 border-l-2 border-l-brand",
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:gap-4">
        <span
          aria-hidden="true"
          className={cn(
            "num-tabular mt-0.5 shrink-0 font-display text-base font-bold",
            isNextRecommended ? "text-brand" : "text-fg-subtle",
          )}
        >
          {orderNumber}
        </span>

        <div className="min-w-0 flex-1 space-y-1.5">
          <h2 className="font-display text-lg leading-snug font-bold text-fg">
            <Link
              href={actionHref}
              className="hover:text-brand focus-visible:rounded-sm"
            >
              {material.title}
            </Link>
          </h2>

          <p className="max-w-[65ch] text-sm leading-relaxed text-fg-muted sm:text-[15px]">
            {material.summary}
          </p>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1 text-xs text-fg-muted sm:text-[13px]">
            <span className="num-tabular">{material.readingMinutes} menit</span>
            <span aria-hidden="true">·</span>
            <span
              className={cn(
                "num-tabular font-semibold",
                progress.status === "sedang" && "text-brand",
                progress.status === "selesai" && "text-safe",
                progress.status === "belum" && "text-fg-muted",
              )}
            >
              {progress.statusText}
            </span>
            {hasActiveScenario && (
              <>
                <span aria-hidden="true">·</span>
                <Link
                  href="/student/scenarios"
                  data-simulator-connector={material.id}
                  className="inline-flex min-h-11 items-center font-semibold text-fg hover:text-brand sm:min-h-0"
                >
                  Latihan: {linkedPracticeLabel}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="shrink-0 pl-8 sm:pl-0 sm:pt-0.5">
        {isNextRecommended ? (
          <ButtonLink
            href={actionHref}
            variant="primary"
            size="md"
            className="min-h-11 rounded-xl px-4 text-sm shadow-none"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </ButtonLink>
        ) : (
          <Link
            href={actionHref}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-brand transition-colors hover:bg-brand-soft/60"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </article>
  );
}
