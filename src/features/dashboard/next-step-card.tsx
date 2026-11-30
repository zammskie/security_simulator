import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  MessageCircle,
  type LucideIcon,
} from "lucide-react";
import { ButtonLink, SurfaceCard } from "../../components/ui";
import { formatClosesLabel } from "./dashboard-format";
import type { NextStep } from "./build-dashboard-model";

interface StepCopy {
  eyebrow: string;
  title: string;
  meta: string;
  Icon: LucideIcon;
  ctaLabel: string;
}

function describeStep(step: NextStep, nowIso: string): StepCopy {
  switch (step.kind) {
    case "teacher_task":
      return {
        eyebrow: "Langkah berikutnya · Tugas dari guru",
        title: step.title,
        meta: formatClosesLabel(step.closesAt, nowIso),
        Icon: ClipboardList,
        ctaLabel: step.inProgress ? "Lanjutkan" : "Kerjakan",
      };
    case "resume_chat":
      return {
        eyebrow: "Langkah berikutnya · Lanjutkan percakapan",
        title: step.neutralName,
        meta:
          step.turnCount > 0
            ? `Giliran terakhir: giliran ke-${step.turnCount}. Lanjutkan percakapanmu.`
            : "Percakapan sudah dibuka pada giliran awal. Balas dengan kalimatmu sendiri.",
        Icon: MessageCircle,
        ctaLabel: "Lanjutkan percakapan",
      };
    case "resume_material":
      return {
        eyebrow: "Langkah berikutnya · Lanjutkan materi",
        title: step.title,
        meta: step.sectionLabel,
        Icon: BookOpen,
        ctaLabel: "Lanjutkan materi",
      };
    case "try_simulation":
      return {
        eyebrow: "Langkah berikutnya · Coba simulasi berikutnya",
        title: step.neutralName,
        meta: "Sebuah pesan masuk menunggu responsmu. Semua nomor, tautan, dan saldo bersifat fiktif.",
        Icon: MessageCircle,
        ctaLabel: "Mulai simulasi",
      };
    case "all_done":
      return {
        eyebrow: "Langkah berikutnya",
        title: "Kamu sudah menyelesaikan semuanya",
        meta: step.summary,
        Icon: CheckCircle2,
        ctaLabel: "Ulangi simulasi di Mode Edukasi",
      };
  }
}

export function NextStepCard({
  step,
  nowIso,
}: {
  step: NextStep;
  nowIso: string;
}) {
  const copy = describeStep(step, nowIso);

  return (
    <SurfaceCard
      variant="navy"
      data-next-step={step.kind}
      className="space-y-5 p-5 sm:p-7"
    >
      <div className="flex items-start gap-3.5">
        <span
          aria-hidden="true"
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F7C02B] text-[#141B2D]"
        >
          <copy.Icon className="h-6 w-6" />
        </span>
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-bold text-[#F7C02B]">{copy.eyebrow}</p>
          <h2 className="font-display text-xl leading-snug font-bold text-white sm:text-2xl">
            {copy.title}
          </h2>
          <p className="text-sm leading-relaxed text-[#CBD5F5]">{copy.meta}</p>
        </div>
      </div>

      <div>
        <ButtonLink
          href={step.href}
          variant="accent"
          size="lg"
          className="min-h-12 w-full justify-center rounded-xl motion-reduce:transition-none sm:w-auto"
        >
          <span>{copy.ctaLabel}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </ButtonLink>
      </div>
    </SurfaceCard>
  );
}
