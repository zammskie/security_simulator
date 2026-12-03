"use client";

import Link from "next/link";
import type { StudentMaterialState } from "../../types";
import type { ScenarioListModeSelection } from "../scenarios/scenario-card-view";
import { usePurgeLegacyMateriTheme } from "./components/materi-theme-control";
import { MaterialCatalogCard } from "./material-catalog-card";
import { MaterialsHeroBanner } from "./materials-hero-banner";

export function StudentMaterialsList({
  items,
  materialPointsTotal = 0,
}: {
  items: StudentMaterialState[];
  materialPointsTotal?: number;
  initialScenarioMode?: ScenarioListModeSelection;
}) {
  usePurgeLegacyMateriTheme();

  return (
    <div
      data-materi-page="true"
      className="mx-auto max-w-[780px] space-y-6 pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-6"
    >
      {items.length === 0 ? (
        <section className="space-y-3 border-y border-line py-10">
          <h1 className="type-materi-title text-fg">
            Belum ada materi tersedia
          </h1>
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
          {/* Banner Lanjutkan belajar menjadi satu-satunya sorotan di halaman */}
          <MaterialsHeroBanner
            items={items}
            materialPointsTotal={materialPointsTotal}
          />

          <section aria-labelledby="materi-list-heading" className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <h2
                id="materi-list-heading"
                className="font-display text-base font-bold text-fg"
              >
                Daftar materi
              </h2>
              <span className="num-tabular text-xs text-fg-muted">
                {items.length} topik
              </span>
            </div>

            {/* Seluruh baris polos karena banner atas sudah menyorot materi terakhir dibuka */}
            <ol className="divide-y divide-line border-y border-line">
              {items.map((item) => (
                <li key={item.material.id}>
                  <MaterialCatalogCard
                    item={item}
                    isNextRecommended={false}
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
