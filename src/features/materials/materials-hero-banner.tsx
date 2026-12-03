import { ArrowRight } from "lucide-react";
import { ButtonLink } from "../../components/ui";
import type { StudentMaterialState } from "../../types";
import {
  deriveMaterialStepProgress,
  pickMostRecentlyOpenedActiveMaterial,
} from "./material-progress-format";

export function MaterialsHeroBanner({
  items,
}: {
  items: StudentMaterialState[];
  materialPointsTotal?: number;
}) {
  if (items.length === 0) return null;

  const progressEntries = items.map((item) => ({
    item,
    progress: deriveMaterialStepProgress(item),
  }));

  const completedCount = progressEntries.filter(
    (entry) => entry.progress.status === "selesai",
  ).length;
  const mostRecentActive = pickMostRecentlyOpenedActiveMaterial(items);
  const activeEntry = mostRecentActive
    ? {
        item: mostRecentActive,
        progress: deriveMaterialStepProgress(mostRecentActive),
      }
    : null;
  const nextUnreadEntry = progressEntries.find(
    (entry) => entry.progress.status === "belum",
  );
  const allDone = completedCount >= items.length;

  let kicker = "Mulai belajar";
  let headline = nextUnreadEntry?.item.material.title ?? items[0]!.material.title;
  let positionLine = nextUnreadEntry
    ? `${nextUnreadEntry.item.material.readingMinutes} menit baca · Belum mulai`
    : "Belum mulai";
  let progressPct = 0;
  let ctaLabel = "Mulai belajar";
  let ctaHref = nextUnreadEntry
    ? `/student/materials/${nextUnreadEntry.item.material.id}`
    : `/student/materials/${items[0]!.material.id}`;
  let targetMaterialId = nextUnreadEntry?.item.material.id ?? items[0]!.material.id;

  if (activeEntry) {
    kicker = "Lanjutkan belajar";
    headline = activeEntry.item.material.title;
    positionLine = `${activeEntry.progress.statusText} · ${activeEntry.item.material.readingMinutes} menit baca`;
    progressPct = activeEntry.progress.progressPct;
    ctaLabel = "Lanjutkan";
    ctaHref = `/student/materials/${activeEntry.item.material.id}`;
    targetMaterialId = activeEntry.item.material.id;
  } else if (allDone) {
    kicker = "Semua materi selesai";
    headline = "Enam topik dasar keamanan digital sudah tuntas";
    positionLine = `${completedCount} dari ${items.length} materi selesai`;
    progressPct = 100;
    ctaLabel = "Coba di Simulasi";
    ctaHref = "/student/scenarios";
    targetMaterialId = "all-done";
  } else if (completedCount > 0 && nextUnreadEntry) {
    kicker = "Materi berikutnya";
    headline = nextUnreadEntry.item.material.title;
    positionLine = `${completedCount} dari ${items.length} materi selesai · ${nextUnreadEntry.item.material.readingMinutes} menit baca`;
    progressPct = Math.round((completedCount / items.length) * 100);
    ctaLabel = "Mulai belajar";
    ctaHref = `/student/materials/${nextUnreadEntry.item.material.id}`;
    targetMaterialId = nextUnreadEntry.item.material.id;
  }

  return (
    <section
      data-materials-hero="true"
      data-hero-target-material={targetMaterialId}
      aria-label={kicker}
      className="rounded-2xl border border-line bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-xs font-semibold text-brand">{kicker}</p>
          <h1 className="type-materi-title text-fg">{headline}</h1>
          <p className="num-tabular text-sm text-fg-muted">{positionLine}</p>

          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progres bacaan materi"
            className="mt-2.5 h-1 w-full max-w-md overflow-hidden rounded-full bg-surface-2"
          >
            <div
              className="hero-progress-fill-500 h-full rounded-full bg-brand"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <ButtonLink
          href={ctaHref}
          variant="primary"
          size="md"
          className="min-h-11 shrink-0 rounded-xl px-5 shadow-none"
        >
          <span>{ctaLabel}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </ButtonLink>
      </div>
    </section>
  );
}
