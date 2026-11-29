"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Clock, FileText, Lock, MessageCircle } from "lucide-react";
import {
  Badge,
  ChannelBadge,
  DifficultyBadge,
} from "../../components/ui/badge";
import { ButtonLink } from "../../components/ui/button";
import { SurfaceCard } from "../../components/ui/card";
import {
  type FilterOption,
  SearchField,
  SegmentedFilter,
} from "../../components/ui/controls";
import { EmptyState } from "../../components/ui/feedback";
import { cn } from "../../lib/cn";
import type { ScenarioId, StudentScenarioState } from "../../types";
import {
  SCENARIO_MODE_STORAGE_KEY,
  ScenarioChatInboxList,
  type ScenarioListModeSelection,
  resolveScenarioCatalogCardView,
} from "./scenario-chat-inbox-list";

type AvailabilityFilter = "ALL" | "READY" | "UPCOMING";

export function StudentScenariosCatalog({
  items,
  initialSelectedMode = null,
}: {
  items: StudentScenarioState[];
  initialSelectedMode?: ScenarioListModeSelection;
}) {
  const [selectedMode, setSelectedMode] =
    useState<ScenarioListModeSelection>(initialSelectedMode);
  const [availability, setAvailability] = useState<AvailabilityFilter>("ALL");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<ScenarioId>(
    items[0]?.scenario.id ?? "SC-01",
  );

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return items.filter((entry) => {
      const { scenario } = entry;
      const isReady = scenario.developmentStatus !== "PLANNED";
      if (availability === "READY" && !isReady) return false;
      if (availability === "UPCOMING" && isReady) return false;
      if (!normalized) return true;
      const view = resolveScenarioCatalogCardView(entry, selectedMode);
      return (
        view.cardTitle.toLowerCase().includes(normalized) ||
        view.cardDescription.toLowerCase().includes(normalized) ||
        (view.cardSubtitle?.toLowerCase().includes(normalized) ?? false) ||
        (view.categoryLabel?.toLowerCase().includes(normalized) ?? false)
      );
    });
  }, [items, availability, query, selectedMode]);

  const readyCount = items.filter(
    (i) => i.scenario.developmentStatus !== "PLANNED",
  ).length;
  const upcomingCount = items.length - readyCount;

  const availabilityOptions: FilterOption<AvailabilityFilter>[] = [
    { value: "ALL", label: "Semua", count: items.length },
    { value: "READY", label: "Siap Latihan", count: readyCount },
    { value: "UPCOMING", label: "Segera Hadir", count: upcomingCount },
  ];

  const activeEntry =
    filtered.find((i) => i.scenario.id === selectedId) ??
    filtered[0] ??
    items[0];

  return (
    <div className="space-y-5">
      {/* Bar Kontrol: Pemilih Mode (belum terpilih di awal agar bebas bocoran) + Pencarian */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Pilih mode latihan"
          className="inline-flex w-full gap-1 rounded-2xl bg-surface-2 p-1 sm:w-80"
        >
          {(["edu", "exam"] as const).map((option) => {
            const active = selectedMode === option;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSelectedMode(option);
                  try {
                    sessionStorage.setItem(SCENARIO_MODE_STORAGE_KEY, option);
                  } catch {
                    // Abaikan jika penyimpanan sesi dibatasi
                  }
                }}
                className={cn(
                  "inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-xl px-4 py-1.5 text-sm font-semibold transition-colors",
                  active
                    ? "bg-surface text-fg shadow-xs"
                    : "text-fg-muted hover:text-fg",
                )}
              >
                {option === "edu" ? "Edukasi" : "Asesmen"}
              </button>
            );
          })}
        </div>

        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Cari pesan atau pengirim..."
          ariaLabel="Cari skenario latihan"
        />
      </div>

      <div className="overflow-x-auto pb-1">
        <SegmentedFilter
          ariaLabel="Filter ketersediaan latihan"
          value={availability}
          onChange={setAvailability}
          options={availabilityOptions}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Pesan latihan tidak ditemukan"
          description="Coba gunakan kata kunci lain atau tampilkan semua daftar pesan."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="min-w-0 lg:col-span-7">
            <ScenarioChatInboxList
              items={filtered}
              selectedMode={selectedMode}
              selectedId={activeEntry?.scenario.id}
              onSelectDesktopItem={setSelectedId}
            />
          </div>

          {activeEntry && (
            <aside className="hidden min-w-0 lg:sticky lg:top-6 lg:col-span-5 lg:block">
              {(() => {
                const cardView = resolveScenarioCatalogCardView(
                  activeEntry,
                  selectedMode,
                );
                const { scenario, attemptCount } = activeEntry;

                return (
                  <SurfaceCard className="space-y-5 p-6">
                    <div className="flex items-start gap-3.5">
                      {cardView.isPlayable ? (
                        <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-accent text-base font-extrabold text-accent-ink">
                          {cardView.initials}
                        </span>
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-2 text-fg-subtle">
                          <Lock className="h-5 w-5" />
                        </span>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-xl font-bold text-fg">
                            {cardView.cardTitle}
                          </h2>
                          {cardView.isPlayable && (
                            <Badge tone="signal">{cardView.levelBadgeLabel}</Badge>
                          )}
                        </div>
                        {cardView.cardSubtitle && (
                          <p className="mt-0.5 text-xs font-medium text-fg-muted">
                            {cardView.cardSubtitle}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Cuplikan Gelembung Pesan / Deskripsi Netral */}
                    <div className="chat-dot-wallpaper rounded-2xl p-4">
                      <div className="max-w-sm rounded-2xl rounded-tl-sm bg-bubble-in p-3.5 shadow-xs">
                        <p className="text-sm leading-relaxed text-fg">
                          {cardView.cardDescription}
                        </p>
                        <p className="num-tabular mt-1 text-right text-[11px] text-fg-subtle">
                          baru saja
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {cardView.categoryLabel && (
                        <Badge tone="signal">{cardView.categoryLabel}</Badge>
                      )}
                      <ChannelBadge channel={scenario.channel} />
                      {!cardView.isSpoilerHidden && (
                        <DifficultyBadge difficulty={scenario.difficulty} />
                      )}
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-fg-muted">
                        <Clock className="h-3.5 w-3.5" />
                        sekitar {scenario.estimatedMinutes} menit
                      </span>
                    </div>

                    {cardView.learningGoalText && (
                      <div className="rounded-xl bg-surface-2 p-3.5">
                        <p className="text-xs font-bold text-fg">
                          Yang dilatih di kasus ini
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-fg-muted">
                          {cardView.learningGoalText}
                        </p>
                      </div>
                    )}

                    <div className="space-y-2.5 border-t border-line pt-4">
                      {cardView.isPlayable ? (
                        <>
                          <ButtonLink
                            href={`/student/scenarios/${scenario.id}/simulate?mode=${cardView.resolvedSimMode}`}
                            variant="primary"
                            size="lg"
                            fullWidth
                          >
                            <MessageCircle className="h-4 w-4" />
                            <span>{cardView.primaryCtaLabel}</span>
                            <ArrowRight className="h-4 w-4" />
                          </ButtonLink>
                          {cardView.showBriefingDetailLink && (
                            <ButtonLink
                              href={`/student/scenarios/${scenario.id}`}
                              variant="secondary"
                              size="md"
                              fullWidth
                            >
                              <FileText className="h-4 w-4" />
                              <span>
                                Lihat Pengantar Kasus
                                {attemptCount > 0
                                  ? ` (${attemptCount}x dicoba)`
                                  : ""}
                              </span>
                            </ButtonLink>
                          )}
                        </>
                      ) : cardView.showBriefingDetailLink ? (
                        <ButtonLink
                          href={`/student/scenarios/${scenario.id}`}
                          variant="secondary"
                          size="md"
                          fullWidth
                        >
                          <FileText className="h-4 w-4" />
                          <span>Lihat Gambaran Kasus Terjadwal</span>
                        </ButtonLink>
                      ) : (
                        <p className="text-center text-xs font-medium text-fg-muted">
                          Kasus ini segera hadir.
                        </p>
                      )}
                    </div>
                  </SurfaceCard>
                );
              })()}
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
