"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { MaterialNewsItem } from "../../data/news/material-news";
import type { ComputedMaterialProgressSummary } from "../../lib/services/material-progress-store";
import type { Material, MaterialInteractiveDeck } from "../../types";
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
  const isNewFlowMaterial = material.id.toLowerCase() === "mat-01";

  return (
    <div
      data-materi-page="true"
      className="mx-auto max-w-[680px] space-y-6 pb-8"
    >
      {/* Header editorial ringkas: tautan kembali + judul materi saja (tanpa 4 pil, tanpa sidebar) */}
      <header className="space-y-2">
        <Link
          href="/student/materials"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-fg-muted transition-colors hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Materi</span>
        </Link>

        <h1 className="type-materi-title text-fg">{material.title}</h1>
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
