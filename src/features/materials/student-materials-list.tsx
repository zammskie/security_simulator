"use client";

import { useEffect, useMemo, useState } from "react";
import { EmptyState, SearchField } from "../../components/ui";
import { cn } from "../../lib/cn";
import { MATERIAL_CATEGORY_LABEL } from "../../lib/format";
import type { MaterialCategory, StudentMaterialState } from "../../types";
import {
  SCENARIO_MODE_STORAGE_KEY,
  type ScenarioListModeSelection,
  resolveLinkedScenarioPracticeLabel,
} from "../scenarios/scenario-card-view";
import {
  MaterialCatalogCard,
  resolveMaterialItemStatus,
} from "./material-catalog-card";
import { MATERIAL_TOPIC_THEMES } from "./material-topic-theme";
import { MaterialsHeroBanner } from "./materials-hero-banner";

type CategoryFilter = "ALL" | MaterialCategory;

const ALL_MATERIAL_CATEGORIES: MaterialCategory[] = [
  "DASAR_KEAMANAN_DIGITAL",
  "SOCIAL_ENGINEERING",
  "PHISHING_DAN_PENIPUAN_DIGITAL",
  "KEAMANAN_AKUN_DAN_OTP",
  "KEAMANAN_APLIKASI_DAN_PERANGKAT",
  "VERIFIKASI_INFORMASI_DIGITAL",
];

export function StudentMaterialsList({
  items,
  materialPointsTotal = 0,
  initialScenarioMode = null,
}: {
  items: StudentMaterialState[];
  materialPointsTotal?: number;
  initialScenarioMode?: ScenarioListModeSelection;
}) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("ALL");
  const [query, setQuery] = useState("");
  const [scenarioMode, setScenarioMode] =
    useState<ScenarioListModeSelection>(initialScenarioMode);

  useEffect(() => {
    if (initialScenarioMode !== null) return;
    const timer = setTimeout(() => {
      try {
        const stored = sessionStorage.getItem(SCENARIO_MODE_STORAGE_KEY);
        if (stored === "edu" || stored === "exam") {
          setScenarioMode(stored);
        }
      } catch {
        // Abaikan jika penyimpanan sesi dibatasi
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [initialScenarioMode]);

  const firstRecommendedId = useMemo(
    () =>
      items.find((item) => resolveMaterialItemStatus(item) === "belum")
        ?.material.id,
    [items],
  );

  const linkedPracticeLabel = resolveLinkedScenarioPracticeLabel(scenarioMode);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return items.filter(({ material }) => {
      if (categoryFilter !== "ALL" && material.category !== categoryFilter) {
        return false;
      }
      if (!normalized) return true;
      return (
        material.id.toLowerCase().includes(normalized) ||
        material.title.toLowerCase().includes(normalized) ||
        material.summary.toLowerCase().includes(normalized) ||
        MATERIAL_CATEGORY_LABEL[material.category]
          .toLowerCase()
          .includes(normalized) ||
        MATERIAL_TOPIC_THEMES[material.category].shortLabel
          .toLowerCase()
          .includes(normalized) ||
        material.learningObjectives.some((obj) =>
          obj.toLowerCase().includes(normalized),
        )
      );
    });
  }, [items, categoryFilter, query]);

  const filterChips: { value: CategoryFilter; label: string; count: number }[] = [
    { value: "ALL", label: "Semua", count: items.length },
    ...ALL_MATERIAL_CATEGORIES.map((cat) => ({
      value: cat,
      label: MATERIAL_TOPIC_THEMES[cat].shortLabel,
      count: items.filter((i) => i.material.category === cat).length,
    })),
  ];

  return (
    <div className="max-w-[1040px] space-y-5">
      {/* (b) Hero "Lanjutkan Belajar" + Cincin Progres + Tempat Lencana Poin Detektif */}
      <MaterialsHeroBanner
        items={items}
        materialPointsTotal={materialPointsTotal}
      />

      {/* Filter Topik (akan disempurnakan lebih lanjut pada langkah c setelah tinjauan a & b) */}
      <div className="space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-bold text-fg">Pilih topik materi</p>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Cari topik materi..."
            ariaLabel="Cari topik materi"
          />
        </div>

        <div
          role="group"
          aria-label="Filter kategori materi"
          data-materials-filter-row="true"
          className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {filterChips.map((chip) => {
            const active = chip.value === categoryFilter;
            return (
              <button
                key={chip.value}
                type="button"
                aria-pressed={active}
                onClick={() => setCategoryFilter(chip.value)}
                className={cn(
                  "inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold whitespace-nowrap",
                  active
                    ? "border-brand bg-brand text-brand-ink"
                    : "border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg",
                )}
              >
                <span>{chip.label}</span>
                <span
                  className={cn(
                    "num-tabular rounded-full px-1.5 py-0.5 text-[11px] leading-none font-bold",
                    active
                      ? "bg-white/20 text-white"
                      : "bg-surface-2 text-fg-subtle",
                  )}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* (a) Kartu Materi Baru (1 kolom gap 12px di HP, 2 kolom rata kiri di 1280px) */}
      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada materi yang cocok"
          description="Coba pilih topik lain atau hapus kata kunci pencarian."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 md:gap-4">
          {filtered.map((item) => (
            <MaterialCatalogCard
              key={item.material.id}
              item={item}
              isNextRecommended={item.material.id === firstRecommendedId}
              linkedPracticeLabel={linkedPracticeLabel}
            />
          ))}
        </div>
      )}
    </div>
  );
}
