"use client";

import Link from "next/link";
import { ChevronRight, Lock } from "lucide-react";
import { Badge, SurfaceCard } from "../../components/ui";
import { clearSavedEduSimulatorSessions } from "../simulator/components/active-session-storage";
import { cn } from "../../lib/cn";
import type { ScenarioId, StudentScenarioState } from "../../types";
import {
  SCENARIO_MODE_STORAGE_KEY,
  type ScenarioListModeSelection,
  resolveLinkedScenarioPracticeLabel,
  resolveScenarioCatalogCardView,
} from "./scenario-card-view";

export {
  SCENARIO_MODE_STORAGE_KEY,
  resolveLinkedScenarioPracticeLabel,
  resolveScenarioCatalogCardView,
  type ScenarioListModeSelection,
};

export function ScenarioChatInboxList({
  items,
  selectedMode = "edu",
  selectedId,
  onSelectDesktopItem,
}: {
  items: StudentScenarioState[];
  selectedMode?: ScenarioListModeSelection;
  selectedId?: ScenarioId;
  onSelectDesktopItem?: (id: ScenarioId) => void;
}) {
  return (
    <SurfaceCard
      variant="default"
      className="divide-y divide-line overflow-hidden p-0 sm:p-0"
    >
      {items.map((entry) => {
        const { scenario, attemptCount } = entry;
        const cardView = resolveScenarioCatalogCardView(entry, selectedMode);
        const isSelected = selectedId === scenario.id;
        const targetHref = cardView.isPlayable
          ? `/student/scenarios/${scenario.id}/simulate`
          : `/student/scenarios/${scenario.id}`;

        return (
          <div
            key={scenario.id}
            data-scenario-card={scenario.id}
            className={cn(
              "group relative flex min-w-0 items-center gap-3.5 px-4 py-3.5 transition-colors sm:px-5 sm:py-4",
              cardView.isPlayable
                ? "hover:bg-brand-soft/45"
                : "opacity-90 hover:bg-surface-2/60",
              isSelected && "lg:bg-brand-soft/60",
            )}
          >
            {cardView.isPlayable ? (
              <span
                aria-hidden="true"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-extrabold text-accent-ink"
              >
                {cardView.initials}
              </span>
            ) : (
              <span
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-2 text-fg-subtle"
              >
                <Lock className="h-4 w-4" />
              </span>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                {cardView.isPlayable || !cardView.isSpoilerHidden ? (
                  <Link
                    href={targetHref}
                    onClick={(e) => {
                      if (
                        onSelectDesktopItem &&
                        typeof window !== "undefined" &&
                        window.innerWidth >= 1024
                      ) {
                        e.preventDefault();
                        onSelectDesktopItem(scenario.id);
                        return;
                      }
                      if (cardView.isPlayable) {
                        clearSavedEduSimulatorSessions(scenario.id);
                      }
                    }}
                    className="truncate text-[15px] font-bold text-fg after:absolute after:inset-0 focus:outline-none"
                  >
                    {cardView.cardTitle}
                  </Link>
                ) : (
                  <span className="truncate text-[15px] font-bold text-fg-muted">
                    {cardView.cardTitle}
                  </span>
                )}

                {cardView.isPlayable && (
                  <Badge tone="signal">{cardView.levelBadgeLabel}</Badge>
                )}
              </div>

              {cardView.isPlayable ? (
                <>
                  <p className="mt-0.5 truncate text-[13.5px] text-fg-muted">
                    {cardView.cardDescription}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {cardView.categoryLabel && (
                      <Badge tone="signal">{cardView.categoryLabel}</Badge>
                    )}
                    <Badge tone="neutral">
                      sekitar {scenario.estimatedMinutes} menit
                    </Badge>
                    {attemptCount > 0 && (
                      <span className="num-tabular text-xs text-fg-subtle">
                        · {attemptCount}x dicoba
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <p className="mt-0.5 text-[13px] text-fg-muted">Segera hadir</p>
              )}
            </div>

            <ChevronRight
              aria-hidden="true"
              className={cn(
                "hidden h-5 w-5 shrink-0 text-fg-subtle transition-transform sm:block",
                cardView.isPlayable &&
                "group-hover:translate-x-0.5 group-hover:text-brand",
              )}
            />
          </div>
        );
      })}
    </SurfaceCard>
  );
}
