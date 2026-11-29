"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Clock } from "lucide-react";
import {
  Badge,
  ButtonLink,
  ProgressMeter,
  SurfaceCard,
} from "@/components/ui";
import {
  ScenarioChatInboxList,
  type ScenarioListModeSelection,
  resolveScenarioCatalogCardView,
} from "@/features/scenarios/scenario-chat-inbox-list";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime } from "@/lib/format";
import type { AssignmentView, StudentProgress } from "@/types";
import {
  DetectiveLevelBanner,
  deriveDetectiveRank,
} from "./detective-level-card";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SS";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export function StudentDashboardView({
  progress,
  assignments,
}: {
  progress: StudentProgress;
  assignments: AssignmentView[];
}) {
  const [selectedMode, setSelectedMode] =
    useState<ScenarioListModeSelection>(null);
  const resolvedMode = selectedMode === "exam" ? "exam" : "edu";
  const totalMaterials = progress.materials.length;
  const nextUnreadMaterial = progress.materials.find((m) => !m.readAt);
  const rank = deriveDetectiveRank(progress);
  const initials = getInitials(progress.student.fullName);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="type-h1 truncate text-fg">
            Halo, {progress.student.nickname}
          </h1>
          <p className="mt-0.5 text-sm font-medium text-fg-muted">
            Kelas X BC 1 · NIS {progress.student.nis}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <div
            aria-hidden="true"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-brand-ink md:hidden"
          >
            {initials}
          </div>
          <div className="hidden md:block">
            <ButtonLink
              href={`/student/scenarios/SC-01/simulate?mode=${resolvedMode}`}
              variant="primary"
              size="md"
            >
              <span>Mulai latihan</span>
              <ArrowRight className="h-4 w-4" />
            </ButtonLink>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12 lg:items-stretch">
        <div className="lg:col-span-7">
          <DetectiveLevelBanner progress={progress} />
        </div>

        <div className="hidden gap-3 sm:grid sm:grid-cols-3 lg:col-span-5">
          <SurfaceCard className="flex flex-col justify-between p-4">
            <p className="text-xs font-semibold text-fg-muted">Kasus Selesai</p>
            <p className="num-tabular mt-2 font-display text-2xl font-bold text-fg">
              {progress.completedScenarioCount}/{progress.blueprintReadyScenarioCount}
            </p>
            <p className="mt-1 text-[11px] text-fg-subtle">Latihan aktif</p>
          </SurfaceCard>

          <SurfaceCard className="flex flex-col justify-between p-4">
            <p className="text-xs font-semibold text-fg-muted">Bacaan</p>
            <p className="num-tabular mt-2 font-display text-2xl font-bold text-fg">
              {progress.materialsReadCount}/{totalMaterials}
            </p>
            <p className="mt-1 text-[11px] text-fg-subtle">Materi singkat</p>
          </SurfaceCard>

          <SurfaceCard className="flex flex-col justify-between p-4">
            <p className="text-xs font-semibold text-fg-muted">Bukti Dicek</p>
            <p className="num-tabular mt-2 font-display text-2xl font-bold text-fg">
              {rank.totalEvidenceFound}
            </p>
            <p className="mt-1 text-[11px] text-fg-subtle">Petunjuk chat</p>
          </SurfaceCard>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <section className="min-w-0 space-y-3.5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="type-h2 text-fg">Mau latihan apa?</h2>
            <Link
              href="/student/scenarios"
              className="text-xs font-semibold text-brand hover:underline"
            >
              Lihat semua daftar
            </Link>
          </div>

          <div
            role="group"
            aria-label="Pilih mode simulasi"
            className="flex w-full gap-1 rounded-2xl bg-surface-2 p-1"
          >
            {(["edu", "exam"] as const).map((option) => {
              const active = selectedMode === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedMode(option)}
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

          <ScenarioChatInboxList
            items={progress.scenarios.slice(0, 6)}
            selectedMode={selectedMode}
          />
        </section>

        <aside className="min-w-0 space-y-5 lg:col-span-5">
          {nextUnreadMaterial && selectedMode === "edu" && (
            <SurfaceCard className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <Badge tone="signal">Bekal sebelum latihan</Badge>
                <span className="num-tabular text-xs font-medium text-fg-muted">
                  {nextUnreadMaterial.material.readingMinutes} mnt baca
                </span>
              </div>
              <div>
                <h3 className="type-h3 text-fg">
                  {nextUnreadMaterial.material.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-fg-muted">
                  {nextUnreadMaterial.material.summary}
                </p>
              </div>
              <ButtonLink
                href={`/student/materials/${nextUnreadMaterial.material.id}`}
                variant="secondary"
                size="sm"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Baca materi singkat</span>
              </ButtonLink>
            </SurfaceCard>
          )}

          <SurfaceCard className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="type-h2 text-fg">Target Kelasmu</h3>
              <Link
                href="/student/materials"
                className="text-xs font-semibold text-brand hover:underline"
              >
                Semua materi
              </Link>
            </div>

            <ProgressMeter
              value={progress.materialsReadCount}
              max={totalMaterials}
              tone="accent"
              label="Materi keamanan selesai dibaca"
            />

            <div className="divide-y divide-line pt-1">
              {assignments.map((assignment) => (
                <div
                  key={assignment.id}
                  className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-0"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-sm font-semibold text-fg">
                      {selectedMode === "edu"
                        ? assignment.title
                        : "Latihan percakapan minggu ini"}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {assignment.done ? (
                        <Badge tone="signal">
                          <CheckCircle2 className="h-3 w-3" />
                          Selesai
                        </Badge>
                      ) : (
                        <Badge tone="warn">
                          <Clock className="h-3 w-3" />
                          Batas {formatDate(assignment.dueAt)}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <Link
                    href={assignment.targetHref}
                    className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-fg transition-colors hover:border-brand hover:text-brand"
                  >
                    {assignment.done ? "Tinjau" : "Buka"}
                  </Link>
                </div>
              ))}
            </div>
          </SurfaceCard>

          {progress.attempts.length > 0 && (
            <SurfaceCard className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="type-h2 text-fg">Riwayat Terakhir</h3>
                <Link
                  href="/student/progress"
                  className="text-xs font-semibold text-brand hover:underline"
                >
                  Lihat rapor
                </Link>
              </div>
              <div className="divide-y divide-line">
                {progress.attempts.slice(0, 2).map((attempt) => {
                  const matchingState = progress.scenarios.find(
                    (s) => s.scenario.id === attempt.scenario.id,
                  );
                  const displayTitle = matchingState
                    ? resolveScenarioCatalogCardView(matchingState, selectedMode)
                        .cardTitle
                    : attempt.scenario.title;
                  return (
                    <div
                      key={attempt.id}
                      className="space-y-1 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link
                          href="/student/progress"
                          className="text-sm font-bold text-fg hover:text-brand"
                        >
                          {displayTitle}
                        </Link>
                        <Badge tone="neutral">Selesai</Badge>
                      </div>
                      <p className="num-tabular text-xs text-fg-muted">
                        {formatDateTime(attempt.endedAt ?? attempt.startedAt)} ·{" "}
                        {attempt.evidenceInspected}/{attempt.evidenceTotal} bukti
                        dicek
                      </p>
                    </div>
                  );
                })}
              </div>
            </SurfaceCard>
          )}
        </aside>
      </div>
    </div>
  );
}
