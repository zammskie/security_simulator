import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Compass,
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
}

function describeStep(step: NextStep, nowIso: string): StepCopy {
  switch (step.kind) {
    case "teacher_task":
      return {
        eyebrow: "Tugas dari guru",
        title: step.title,
        meta: formatClosesLabel(step.closesAt, nowIso),
        Icon: ClipboardList,
      };
    case "resume_chat":
      return {
        eyebrow: "Lanjutkan percakapan",
        title: step.neutralName,
        meta:
          step.turnCount > 0
            ? `Kamu sudah membalas ${step.turnCount} kali. Lanjut dari giliran terakhirmu.`
            : "Percakapan sudah dibuka. Belum ada balasan darimu.",
        Icon: MessageCircle,
      };
    case "resume_material":
      return {
        eyebrow: step.started ? "Lanjutkan materi" : "Mulai materi",
        title: step.title,
        meta: step.sectionLabel,
        Icon: BookOpen,
      };
    case "try_simulation":
      return {
        eyebrow: "Coba simulasi berikutnya",
        title: step.neutralName,
        meta: "Balas dengan kalimatmu sendiri. Semua uang, nomor, dan tautan di sini fiktif.",
        Icon: MessageCircle,
      };
    case "all_done":
      return {
        eyebrow: "Semua beres",
        title: "Kamu sudah menyelesaikan semuanya",
        meta: step.summary,
        Icon: CheckCircle2,
      };
    case "start_here":
      return {
        eyebrow: "Mulai dari sini",
        title: "Dua langkah pertamamu",
        meta: `Baca satu materi pendek dulu, lalu coba simulasi "${step.simulationName}".`,
        Icon: Compass,
      };
  }
}

function primaryAction(step: NextStep): { href: string; label: string } {
  switch (step.kind) {
    case "teacher_task":
      return { href: step.href, label: step.inProgress ? "Lanjutkan" : "Kerjakan" };
    case "resume_chat":
      return { href: step.href, label: "Lanjutkan percakapan" };
    case "resume_material":
      return { href: step.href, label: step.started ? "Lanjutkan materi" : "Mulai baca" };
    case "try_simulation":
      return { href: step.href, label: "Mulai simulasi" };
    case "all_done":
      return { href: step.href, label: "Ulangi simulasi di Mode Edukasi" };
    case "start_here":
      return { href: step.materialHref, label: "Baca materi pendek" };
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
  const action = primaryAction(step);

  return (
    <SurfaceCard
      variant="navy"
      data-next-step={step.kind}
      className="space-y-4 p-5 sm:p-7"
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

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <ButtonLink
          href={action.href}
          variant="accent"
          size="lg"
          className="min-h-12 w-full justify-center rounded-xl sm:w-auto"
        >
          <span>{action.label}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </ButtonLink>
        {step.kind === "start_here" && (
          <a
            href={step.simulationHref}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/30 bg-[#18204A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#222D66] motion-reduce:transition-none sm:w-auto"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Mulai simulasi</span>
          </a>
        )}
      </div>
    </SurfaceCard>
  );
}
