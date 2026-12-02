"use client";

import Link from "next/link";
import type { StudentMaterialState } from "../../types";
import {
  type ScenarioListModeSelection,
  resolveLinkedScenarioPracticeLabel,
} from "../scenarios/scenario-card-view";
import { MaterialCatalogCard } from "./material-catalog-card";
import { deriveMaterialStepProgress } from "./material-progress-format";
import { MaterialsHeroBanner } from "./materials-hero-banner";

export function StudentMaterialsList({
  items,
  materialPointsTotal = 0,
  initialScenarioMode = "edu",
}: {
  items: StudentMaterialState[];
  materialPointsTotal?: number;
  initialScenarioMode?: ScenarioListModeSelection;
}) {
  const linkedPracticeLabel = resolveLinkedScenarioPracticeLabel(initialScenarioMode);

  // Satu sorotan tunggal di daftar: materi yang sedang dilanjutkan.
  const activeMaterialId =
    items.find((item) => deriveMaterialStepProgress(item).status === "sedang")
      ?.material.id ?? null;

  return (
    <div
      data-materi-page="true"
      className="mx-auto max-w-[780px] space-y-8 pb-6"
    >
      {items.length === 0 ? (
        <section className="space-y-3 border-y border-line py-10">
          <h1 className="type-materi-title text-fg">Belum ada materi tersedia</h1>
          <p className="type-materi-prose text-fg-muted">
            Daftar bacaan keamanan digital belum dimuat atau belum diterbitkan.
            Kamu tetap bisa langsung berlatih menghadapi pesan asing di ruang simulasi.
          </p>
          <div className="pt-2">
            <Link
              href="/student/scenarios"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline"
            >
              Buka ruang Simulasi
            </Link>
          </div>
        </section>
      ) : (
        <>
          <MaterialsHeroBanner
            items={items}
            materialPointsTotal={materialPointsTotal}
          />

          <section aria-labelledby="materi-list-heading" className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2
                id="materi-list-heading"
                className="font-display text-base font-bold text-fg"
              >
                Daftar materi
              </h2>
              <span className="num-tabular text-xs text-fg-muted">
                {items.length} topik · dapat dibaca kapan saja
              </span>
            </div>

            <ol className="divide-y divide-line border-y border-line">
              {items.map((item) => (
                <li key={item.material.id}>
                  <MaterialCatalogCard
                    item={item}
                    isNextRecommended={item.material.id === activeMaterialId}
                    linkedPracticeLabel={linkedPracticeLabel}
                  />
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </div>
  );
}
