import type { ReactNode } from "react";
import { cn } from "../../lib/cn";
import {
  ATTEMPT_STATUS_LABEL,
  CHANNEL_LABEL,
  DIFFICULTY_LABEL,
  MATERIAL_CATEGORY_LABEL,
  OUTCOME_LABEL,
  PROGRESS_STATUS_LABEL,
  PUBLISH_STATUS_LABEL,
  SCENARIO_DEV_STATUS_LABEL,
  THREAT_CATEGORY_LABEL,
} from "../../lib/format";
import type {
  AttemptStatus,
  Channel,
  Difficulty,
  MaterialCategory,
  Outcome,
  PublishStatus,
  ScenarioDevelopmentStatus,
  ScenarioProgressStatus,
  ThreatCategory,
} from "../../types";

export type BadgeTone = "neutral" | "signal" | "warn" | "danger" | "outline";

const TONE_CLASS: Record<BadgeTone, string> = {
  neutral: "border-transparent bg-surface-2 text-fg-muted",
  signal: "border-transparent bg-brand-soft text-brand",
  warn: "border-transparent bg-accent-soft text-warn-fg",
  danger: "border-transparent bg-danger-soft text-danger-fg",
  outline: "border-line bg-surface text-fg-muted",
};

export function Badge({
  children,
  tone = "neutral",
  mono = false,
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  /** Dipertahankan hanya untuk kompatibilitas API; label kecil tetap memakai Plus Jakarta Sans sesuai aturan anti-AI. */
  mono?: boolean;
  className?: string;
}) {
  return (
    <span
      data-numeric={mono ? "true" : undefined}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5",
        mono && "num-tabular",
        TONE_CLASS[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const OUTCOME_TONE: Record<Outcome, BadgeTone> = {
  aman: "signal",
  kompromi_parsial: "warn",
  berisiko: "warn",
  terkompromi: "danger",
};

const OUTCOME_DOT: Record<Outcome, string> = {
  aman: "bg-safe",
  kompromi_parsial: "bg-accent",
  berisiko: "bg-accent",
  terkompromi: "bg-danger-fg",
};

export function OutcomePill({ outcome }: { outcome: Outcome }) {
  return (
    <Badge
      tone={outcome === "aman" ? "neutral" : OUTCOME_TONE[outcome]}
      className={outcome === "aman" ? "bg-safe-soft text-safe" : undefined}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", OUTCOME_DOT[outcome])} />
      {OUTCOME_LABEL[outcome]}
    </Badge>
  );
}

export function ChannelBadge({ channel }: { channel: Channel }) {
  return <Badge tone="outline">{CHANNEL_LABEL[channel]}</Badge>;
}

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  const tone: BadgeTone =
    difficulty === "lanjut" ? "warn" : difficulty === "menengah" ? "signal" : "neutral";
  return <Badge tone={tone}>{DIFFICULTY_LABEL[difficulty]}</Badge>;
}

export function PublishBadge({ status }: { status: PublishStatus }) {
  return (
    <Badge tone={status === "published" ? "signal" : "outline"}>
      {PUBLISH_STATUS_LABEL[status]}
    </Badge>
  );
}

export function ScenarioDevStatusBadge({ status }: { status: ScenarioDevelopmentStatus }) {
  const tone: BadgeTone =
    status === "AVAILABLE" || status === "TESTED" || status === "IMPLEMENTED"
      ? "signal"
      : status === "BLUEPRINT_READY"
        ? "warn"
        : "outline";
  return <Badge tone={tone}>{SCENARIO_DEV_STATUS_LABEL[status]}</Badge>;
}

export function ThreatCategoryBadge({ category }: { category: ThreatCategory }) {
  return <Badge tone="neutral">{THREAT_CATEGORY_LABEL[category]}</Badge>;
}

export function MaterialCategoryBadge({ category }: { category: MaterialCategory }) {
  return <Badge tone="neutral">{MATERIAL_CATEGORY_LABEL[category]}</Badge>;
}

export function AttemptStatusPill({ status }: { status: AttemptStatus }) {
  const tone: BadgeTone =
    status === "selesai" ? "signal" : status === "berjalan" ? "warn" : "outline";
  return <Badge tone={tone}>{ATTEMPT_STATUS_LABEL[status]}</Badge>;
}

export function ScenarioStatusPill({ status }: { status: ScenarioProgressStatus }) {
  const tone: BadgeTone =
    status === "selesai" ? "signal" : status === "berjalan" ? "warn" : "outline";
  return <Badge tone={tone}>{PROGRESS_STATUS_LABEL[status]}</Badge>;
}
