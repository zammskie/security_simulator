import {
  BookOpen,
  HelpCircle,
  Layers,
  Newspaper,
  RotateCcw,
  Search,
} from "lucide-react";
import type { FlattenedMaterialCardEntry } from "../../data/materials/cards";
import { cn } from "../../lib/cn";
import type { MaterialInteractiveCard } from "../../types";

export function getCardStepShortLabel(card: MaterialInteractiveCard): string {
  switch (card.tipe) {
    case "berita":
      return "Berita & Data";
    case "alur_visual":
      return "Alur Visual";
    case "bedah_pesan":
      return "Bedah Pesan";
    case "kuis":
      return "Kuis";
    case "balik":
      return "Inti Bacaan";
    case "daftar":
      return "Poin Kunci";
    case "teks":
      return card.label ?? "Bacaan";
  }
}

function StepTypeIcon({ tipe }: { tipe: MaterialInteractiveCard["tipe"] }) {
  const cls = "h-3 w-3 shrink-0";
  switch (tipe) {
    case "berita":
      return <Newspaper className={cls} aria-hidden="true" />;
    case "alur_visual":
      return <Layers className={cls} aria-hidden="true" />;
    case "bedah_pesan":
      return <Search className={cls} aria-hidden="true" />;
    case "kuis":
      return <HelpCircle className={cls} aria-hidden="true" />;
    case "balik":
      return <RotateCcw className={cls} aria-hidden="true" />;
    default:
      return <BookOpen className={cls} aria-hidden="true" />;
  }
}

export function MaterialCardStepStrip({
  entries,
  currentIndex,
  onSelectIndex,
}: {
  entries: FlattenedMaterialCardEntry[];
  currentIndex: number;
  onSelectIndex: (index: number) => void;
}) {
  return (
    <div
      data-material-step-strip="true"
      className="flex flex-wrap items-center gap-1.5"
    >
      {entries.map((item, idx) => {
        const isActive = idx === currentIndex;
        const isInteractive =
          item.card.tipe === "berita" ||
          item.card.tipe === "alur_visual" ||
          item.card.tipe === "bedah_pesan" ||
          item.card.tipe === "kuis" ||
          item.card.tipe === "balik";

        return (
          <button
            key={item.card.id}
            type="button"
            aria-current={isActive ? "step" : undefined}
            onClick={() => onSelectIndex(idx)}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
              isActive
                ? "border-brand bg-brand text-brand-ink"
                : isInteractive
                  ? "border-brand/35 bg-brand-soft/45 text-fg hover:border-brand"
                  : "border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg",
            )}
          >
            <StepTypeIcon tipe={item.card.tipe} />
            <span className="num-tabular">{idx + 1}.</span>
            <span>{getCardStepShortLabel(item.card)}</span>
          </button>
        );
      })}
    </div>
  );
}
