"use client";

import { useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { formatDate } from "@/lib/format";
import { markMaterialCompletedAction } from "./actions";

export function MarkCompletedButton({
  materialId,
  initialReadAt,
}: {
  materialId: string;
  initialReadAt?: string;
}) {
  const [completedAt, setCompletedAt] = useState<string | undefined>(initialReadAt);
  const [isPending, startTransition] = useTransition();

  function handleMarkCompleted() {
    if (completedAt) return;
    setCompletedAt(new Date().toISOString());
    startTransition(async () => {
      await markMaterialCompletedAction(materialId);
    });
  }

  if (completedAt) {
    return (
      <div className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-safe/35 bg-safe-soft px-4 py-2 text-xs font-bold text-safe">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>Selesai dibaca ({formatDate(completedAt)})</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleMarkCompleted}
      disabled={isPending}
      className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-brand px-4 py-2 text-xs font-bold text-brand-ink transition-colors hover:bg-brand-hover disabled:opacity-60"
    >
      <CheckCircle2 className="h-4 w-4 shrink-0" />
      <span>{isPending ? "Menyimpan..." : "Tandai Selesai Dibaca"}</span>
    </button>
  );
}
