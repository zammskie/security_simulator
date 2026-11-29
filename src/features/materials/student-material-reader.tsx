"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  ChevronDown,
  Clock,
  Target,
} from "lucide-react";
import { SurfaceCard } from "../../components/ui";
import { cn } from "../../lib/cn";
import { formatDate } from "../../lib/format";
import type { ComputedMaterialProgressSummary } from "../../lib/services/material-progress-store";
import type { Material, MaterialInteractiveDeck } from "../../types";
import { MaterialCardDeck } from "./material-card-deck";
import {
  MaterialReadingStatusLabel,
  MaterialTopicPill,
} from "./material-topic-theme";

function ObjectivesCollapsibleCard({
  objectives,
  defaultOpen,
}: {
  objectives: string[];
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <SurfaceCard className="p-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 text-left"
      >
        <span className="inline-flex items-center gap-2 text-sm font-bold text-fg">
          <Target className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <span>Tujuan Belajar</span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-fg-muted transition-transform duration-200",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul className="mt-2.5 space-y-2 border-t border-line pt-3 text-xs leading-relaxed text-fg-muted sm:text-sm">
          {objectives.map((obj) => (
            <li key={obj} className="flex items-start gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
              <span>{obj}</span>
            </li>
          ))}
        </ul>
      )}
    </SurfaceCard>
  );
}

export function StudentMaterialReader({
  material,
  deck,
  initialSummary,
  restartFromFirst = false,
}: {
  material: Material;
  deck: MaterialInteractiveDeck;
  initialSummary: ComputedMaterialProgressSummary;
  restartFromFirst?: boolean;
}) {
  const [summary, setSummary] = useState(initialSummary);

  const statusLabel =
    summary.status === "selesai"
      ? summary.readAt
        ? `Selesai · ${formatDate(summary.readAt)}`
        : "Selesai"
      : summary.status === "sedang"
        ? `Bagian ${Math.min(summary.totalSectionCount, summary.completedSectionCount + 1)} dari ${summary.totalSectionCount}`
        : "Belum dimulai";

  return (
    <div className="max-w-[1040px] space-y-4">
      {/* Header Ringkas: Tombol Keluar + Judul + 1 Baris Meta (Tanpa Blok Tinggi Berulang) */}
      <header className="space-y-2 border-b border-line pb-3.5">
        <Link
          href="/student/materials"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl pr-3 text-xs font-semibold text-fg-muted transition-colors hover:text-brand sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Materi</span>
        </Link>

        <h1 className="font-display text-xl leading-snug font-bold text-fg sm:text-2xl">
          {material.title}
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <MaterialTopicPill category={material.category} />

          <span className="num-tabular inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-medium text-fg-muted">
            <Clock className="h-3.5 w-3.5 text-fg-subtle" aria-hidden="true" />
            <span>{material.readingMinutes} menit baca</span>
          </span>

          <MaterialReadingStatusLabel
            status={summary.status}
            progressLabel={statusLabel}
          />

          <span className="num-tabular inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-bold text-warn-fg">
            <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {summary.pointsEarned > 0
                ? `+${summary.pointsEarned} Poin Detektif`
                : "Hingga +50 Poin Detektif"}
            </span>
          </span>
        </div>
      </header>

      {/* Tata Letak Pembaca Kartu: Kartu Terpusat (maks 640px) + Panel Tujuan Belajar Bisa Dilipat */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="mx-auto w-full max-w-[640px] min-w-0">
          <MaterialCardDeck
            materialId={material.id}
            category={material.category}
            deck={deck}
            initialSummary={initialSummary}
            restartFromFirst={restartFromFirst}
            onSummaryChange={setSummary}
          />
        </div>

        {/* Di Laptop: tampil di kanan (terbuka default, bisa dilipat). Di HP: turun ke bawah (terlipat default). */}
        <aside className="min-w-0">
          <div className="hidden lg:block">
            <ObjectivesCollapsibleCard
              objectives={material.learningObjectives}
              defaultOpen={true}
            />
          </div>
          <div className="lg:hidden">
            <ObjectivesCollapsibleCard
              objectives={material.learningObjectives}
              defaultOpen={false}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
