"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Clock } from "lucide-react";
import {
  Badge,
  ButtonLink,
  EmptyState,
  type FilterOption,
  MaterialCategoryBadge,
  SearchField,
  SegmentedFilter,
  SurfaceCard,
} from "@/components/ui";
import { formatDate, MATERIAL_CATEGORY_LABEL } from "@/lib/format";
import type { MaterialCategory, StudentMaterialState } from "@/types";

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
}: {
  items: StudentMaterialState[];
}) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("ALL");
  const [query, setQuery] = useState("");

  const readCount = items.filter((item) => Boolean(item.readAt)).length;
  const progressPct = Math.min(
    100,
    Math.round((readCount / Math.max(1, items.length)) * 100),
  );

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
        MATERIAL_CATEGORY_LABEL[material.category].toLowerCase().includes(normalized) ||
        material.learningObjectives.some((obj) => obj.toLowerCase().includes(normalized))
      );
    });
  }, [items, categoryFilter, query]);

  const categoryOptions: FilterOption<CategoryFilter>[] = [
    { value: "ALL", label: "Semua", count: items.length },
    ...ALL_MATERIAL_CATEGORIES.map((cat) => ({
      value: cat,
      label: MATERIAL_CATEGORY_LABEL[cat],
      count: items.filter((i) => i.material.category === cat).length,
    })),
  ];

  return (
    <div className="space-y-6">
      {/* Kartu Utama Materi */}
      <SurfaceCard variant="navy" className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span
              aria-hidden="true"
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F7C02B] text-[#141B2D]"
            >
              <BookOpen className="h-6 w-6" />
            </span>
            <div className="space-y-1">
              <h1 className="type-h1 text-white">Materi Anti-Penipuan</h1>
              <p className="max-w-xl text-sm leading-relaxed text-[#CBD5F5]">
                Bacaan singkat sekitar 5 menit supaya kamu makin peka mengenali jebakan APK,
                kode OTP, dan tekanan psikologis penipu.
              </p>
            </div>
          </div>

          <div className="w-full rounded-2xl bg-[#18204A] p-3.5 sm:w-64">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-[#CBD5F5]">Progres bacaan</span>
              <span className="num-tabular font-bold text-white">
                {readCount} dari {items.length} selesai
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#263166]">
              <div
                className="h-full rounded-full bg-[#F7C02B] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </SurfaceCard>

      {/* Filter Kategori & Pencarian */}
      <SurfaceCard className="space-y-3.5 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-bold text-fg">Pilih topik bacaan</p>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Cari topik, misalnya APK atau OTP..."
            ariaLabel="Cari materi"
          />
        </div>
        <SegmentedFilter
          options={categoryOptions}
          value={categoryFilter}
          onChange={setCategoryFilter}
          ariaLabel="Filter kategori materi"
        />
      </SurfaceCard>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada materi yang cocok"
          description="Coba pilih topik lain atau hapus kata kunci pencarian."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map(({ material, readAt }) => {
            const isRead = Boolean(readAt);
            return (
              <SurfaceCard
                key={material.id}
                className="flex flex-col justify-between p-5 transition-colors hover:border-line-strong"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <MaterialCategoryBadge category={material.category} />
                    {isRead ? (
                      <Badge className="bg-safe-soft text-safe">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Selesai ({formatDate(readAt!)})
                      </Badge>
                    ) : (
                      <Badge tone="outline">Belum dibaca</Badge>
                    )}
                  </div>

                  <h2 className="type-h2 mt-3 text-fg">
                    <Link
                      href={`/student/materials/${material.id}`}
                      className="transition-colors hover:text-brand"
                    >
                      {material.title}
                    </Link>
                  </h2>

                  <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
                    {material.summary}
                  </p>

                  <div className="mt-4 rounded-xl bg-surface-2 p-3.5">
                    <p className="text-xs font-bold text-fg">Yang bakal kamu pelajari</p>
                    <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-fg-muted">
                      {material.learningObjectives.map((objective) => (
                        <li key={objective} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                          <span>{objective}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                  <span className="num-tabular inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted">
                    <Clock className="h-3.5 w-3.5 text-fg-subtle" />
                    Sekitar {material.readingMinutes} menit
                  </span>

                  <ButtonLink
                    href={`/student/materials/${material.id}`}
                    variant={isRead ? "secondary" : "primary"}
                    size="sm"
                  >
                    <span>{isRead ? "Baca Lagi" : "Baca Materi"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </ButtonLink>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
