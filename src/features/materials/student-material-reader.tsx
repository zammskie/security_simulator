"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getMaterialLessonFlow } from "../../data/materials/lessons-part-3";
import type { MaterialNewsItem } from "../../data/news/material-news";
import { cn } from "../../lib/cn";
import type { ComputedMaterialProgressSummary } from "../../lib/services/material-progress-store";
import type { Material, MaterialInteractiveDeck } from "../../types";
import { usePurgeLegacyMateriTheme } from "./components/materi-theme-control";
import { MaterialCardDeck } from "./material-card-deck";
import { MaterialLessonRunner } from "./material-lesson-runner";

export function StudentMaterialReader({
  material,
  deck,
  initialSummary,
  restartFromFirst = false,
  verifiedNewsOverride,
}: {
  material: Material;
  deck: MaterialInteractiveDeck;
  initialSummary: ComputedMaterialProgressSummary;
  restartFromFirst?: boolean;
  verifiedNewsOverride?: MaterialNewsItem | null;
}) {
  usePurgeLegacyMateriTheme();
  const isNewFlowMaterial = Boolean(getMaterialLessonFlow(material.id));

  return (
    <div
      data-materi-page="true"
      className={cn(
        "mx-auto space-y-4 pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-6",
        isNewFlowMaterial ? "max-w-[960px]" : "max-w-[680px]",
      )}
    >
      {/* Header editorial ringkas 1 baris navigasi + judul agar 1280x720 muat tanpa scroll */}
      <header className="space-y-1">
        <Link
          href="/student/materials"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-fg-muted transition-colors hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Materi</span>
        </Link>

        <h1 className="font-display text-xl leading-snug font-bold text-fg sm:text-2xl">
          {material.title}
        </h1>
      </header>

      {isNewFlowMaterial ? (
        <MaterialLessonRunner
          materialId={material.id}
          initialSummary={initialSummary}
          restartFromFirst={restartFromFirst}
          verifiedNewsOverride={verifiedNewsOverride}
        />
      ) : (
        <MaterialCardDeck
          materialId={material.id}
          category={material.category}
          deck={deck}
          initialSummary={initialSummary}
          restartFromFirst={restartFromFirst}
        />
      )}
    </div>
  );
}
