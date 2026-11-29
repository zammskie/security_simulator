import { ArrowRight, Award, CheckCircle2 } from "lucide-react";
import { ButtonLink, SurfaceCard } from "../../components/ui";
import type { StudentMaterialState } from "../../types";

function ProgressRing({
  completed,
  total,
}: {
  completed: number;
  total: number;
}) {
  const safeTotal = Math.max(1, total);
  const ratio = Math.max(0, Math.min(1, completed / safeTotal));
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);

  return (
    <div
      role="img"
      aria-label={`${completed} dari ${safeTotal} materi selesai`}
      className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center sm:h-12 sm:w-12"
    >
      <svg
        viewBox="0 0 44 44"
        className="h-11 w-11 -rotate-90 sm:h-12 sm:w-12"
        aria-hidden="true"
      >
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          stroke="#27326B"
          strokeWidth="4.2"
        />
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          stroke="#F7C02B"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span className="num-tabular text-[11px] font-bold text-white">
        {completed}/{safeTotal}
      </span>
    </div>
  );
}

export function MaterialsHeroBanner({
  items,
  materialPointsTotal = 0,
}: {
  items: StudentMaterialState[];
  materialPointsTotal?: number;
}) {
  const completedCount = items.filter(
    (i) => i.status === "selesai" || Boolean(i.readAt),
  ).length;
  const inProgressItem = items.find((i) => i.status === "sedang");
  const firstUnreadItem = items.find(
    (i) => i.status !== "selesai" && !i.readAt && i.status !== "sedang",
  );
  const allDone = items.length > 0 && completedCount >= items.length;

  let kicker = "Mulai belajar";
  let headline =
    firstUnreadItem?.material.title ??
    items[0]?.material.title ??
    "Materi Keamanan Digital";
  let subLabel = firstUnreadItem
    ? `Sekitar ${firstUnreadItem.material.readingMinutes} menit baca`
    : "Bacaan singkat sekitar 5 menit";
  let ctaLabel = "Mulai belajar";
  let ctaHref = firstUnreadItem
    ? `/student/materials/${firstUnreadItem.material.id}`
    : "/student/materials";
  let activeBarPct = Math.round(
    (completedCount / Math.max(1, items.length)) * 100,
  );

  if (inProgressItem) {
    const totalSec = Math.max(1, inProgressItem.totalSectionCount ?? 3);
    const doneSec = inProgressItem.completedSectionCount ?? 0;
    const currentSec = Math.min(totalSec, doneSec + 1);
    const totalCards = Math.max(1, inProgressItem.totalCardCount ?? 6);
    const lastIdx = inProgressItem.lastCardIndex ?? 0;
    const cardRatio = Math.round(((lastIdx + 1) / totalCards) * 100);
    const secRatio = Math.round((doneSec / totalSec) * 100);
    activeBarPct = Math.max(14, Math.min(95, Math.max(cardRatio, secRatio)));

    kicker = "Lanjutkan belajar";
    headline = inProgressItem.material.title;
    subLabel = `Bagian ${currentSec} dari ${totalSec}`;
    ctaLabel = "Lanjutkan";
    ctaHref = `/student/materials/${inProgressItem.material.id}`;
  } else if (allDone) {
    kicker = "Progres materi";
    headline = "Semua materi selesai";
    subLabel = "Seluruh 6 topik dasar keamanan digital sudah kamu tuntaskan.";
    ctaLabel = "Coba di Latihan Chat";
    ctaHref = "/student/scenarios";
    activeBarPct = 100;
  } else if (completedCount > 0 && firstUnreadItem) {
    kicker = "Materi berikutnya";
    headline = firstUnreadItem.material.title;
    subLabel = `Sekitar ${firstUnreadItem.material.readingMinutes} menit baca`;
    ctaLabel = "Mulai belajar";
    ctaHref = `/student/materials/${firstUnreadItem.material.id}`;
  }

  return (
    <SurfaceCard
      variant="navy"
      data-materials-hero="true"
      className="max-w-[1040px] p-3.5 sm:p-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        {/* Blok Utama Navigasi Materi */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#F7C02B]">
                {allDone && (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{kicker}</span>
              </p>
              <h1 className="mt-0.5 line-clamp-2 font-display text-base leading-snug font-bold text-white sm:text-xl">
                {headline}
              </h1>
              <p className="num-tabular mt-0.5 text-xs font-medium text-[#CBD5F5]">
                {subLabel}
              </p>
            </div>

            {/* Cincin progres ringkas di HP agar tinggi hero tetap <= 200px */}
            <div className="lg:hidden">
              <ProgressRing completed={completedCount} total={items.length} />
            </div>
          </div>

          {/* Satu-satunya animasi halaman: bar progres terisi saat dimuat (500ms, hormati prefers-reduced-motion) */}
          <div
            role="progressbar"
            aria-valuenow={activeBarPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progres bacaan materi"
            className="mt-2 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-[#243069]"
          >
            <div
              className="hero-progress-fill-500 h-full rounded-full bg-[#F7C02B]"
              style={{ width: `${activeBarPct}%` }}
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 sm:mt-3 sm:justify-start sm:gap-3">
            <ButtonLink
              href={ctaHref}
              variant="accent"
              size="md"
              className="min-h-11 shrink-0 rounded-xl px-3.5 text-xs shadow-none sm:px-5 sm:text-sm"
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </ButtonLink>

            {/* Ringkasan kecil & tempat lencana Poin Detektif di HP */}
            <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-[#CBD5F5] lg:hidden">
              <span className="num-tabular truncate font-medium">
                {completedCount}/{items.length} selesai
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#18204A] px-2 py-1 font-semibold text-[#FDE68A]">
                <Award
                  className="h-3.5 w-3.5 text-[#F7C02B]"
                  aria-hidden="true"
                />
                <span className="num-tabular">{materialPointsTotal} Poin</span>
              </span>
            </div>
          </div>
        </div>

        {/* Panel Samping Ringkasan Cincin Progres & Poin Detektif di Laptop */}
        <div className="hidden shrink-0 items-center gap-3.5 rounded-xl border border-[#27336E] bg-[#18204A] px-4 py-3 lg:flex">
          <ProgressRing completed={completedCount} total={items.length} />
          <div className="space-y-1">
            <p className="num-tabular text-xs font-bold text-white">
              {completedCount} dari {items.length} materi selesai
            </p>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FDE68A]">
              <Award
                className="h-3.5 w-3.5 text-[#F7C02B]"
                aria-hidden="true"
              />
              <span className="num-tabular">
                {materialPointsTotal} Poin Detektif dari materi
              </span>
            </p>
          </div>
        </div>
      </div>
    </SurfaceCard>
  );
}
