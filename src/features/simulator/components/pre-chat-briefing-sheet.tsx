"use client";

import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useRef } from "react";
import Link from "next/link";
import { Shield, Smartphone, Wallet } from "lucide-react";
import type { PreChatBriefingIconKey } from "../engine/types";
import type { ResolvedPreChatBriefingView } from "../scenarios/pre-chat-briefing";
import { SimulationDataCard } from "./simulation-data-card";

function BriefingLineIcon({ icon }: { icon: PreChatBriefingIconKey }) {
  switch (icon) {
    case "wallet":
      return <Wallet className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />;
    case "shield":
      return <Shield className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />;
    case "phone":
      return <Smartphone className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />;
  }
}

export interface PreChatBriefingSheetProps {
  view: ResolvedPreChatBriefingView;
  backHref?: string;
  onStart: () => void;
  onBack?: () => void;
}

export function PreChatBriefingSheet({
  view,
  backHref = "/student/scenarios",
  onStart,
  onBack,
}: PreChatBriefingSheetProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const startButtonRef = useRef<HTMLButtonElement | null>(null);
  const backLinkRef = useRef<HTMLAnchorElement | null>(null);

  // Pindahkan fokus ke tombol utama "Mulai" saat kartu terbuka & aktifkan Escape global
  useEffect(() => {
    startButtonRef.current?.focus();
    const focusTimer = setTimeout(() => {
      startButtonRef.current?.focus();
    }, 30);

    function handleGlobalKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (onBack) {
          onBack();
        } else {
          backLinkRef.current?.click();
        }
      }
    }

    document.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [onBack]);

  function handleDialogKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;

    const focusable = [startButtonRef.current, backLinkRef.current].filter(
      (el): el is HTMLButtonElement | HTMLAnchorElement => Boolean(el),
    );
    if (focusable.length === 0) return;

    const first = focusable[0]!;
    const last = focusable[focusable.length - 1]!;
    const active = document.activeElement;

    if (event.shiftKey) {
      if (active === first || !dialogRef.current?.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !dialogRef.current?.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:p-4"
      onKeyDown={handleDialogKeyDown}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pre-chat-briefing-title"
        data-prechat-briefing="true"
        className="w-full max-h-[92dvh] overflow-y-auto rounded-t-[28px] border-t border-line bg-surface px-5 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] text-fg shadow-2xl sm:max-w-[480px] sm:rounded-[28px] sm:border sm:p-6"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-3.5 h-1.5 w-11 rounded-full bg-line-strong sm:hidden"
        />

        <h2
          id="pre-chat-briefing-title"
          className="font-display text-2xl font-bold text-fg"
        >
          {view.title}
        </h2>

        <ul className="mt-4 space-y-3.5">
          {view.items.map((item) => (
            <li key={item.icon} className="flex items-start gap-3.5">
              <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <BriefingLineIcon icon={item.icon} />
              </span>
              <p className="min-w-0 text-sm leading-relaxed text-fg">{item.text}</p>
            </li>
          ))}
        </ul>

        <div className="mt-5 rounded-2xl border border-line bg-surface-2 px-4 py-3">
          <p className="text-sm font-bold leading-snug text-fg">{view.goalText}</p>
        </div>

        {view.simulationCard && (
          <SimulationDataCard variant="briefing" config={view.simulationCard} />
        )}

        <p className="mt-3.5 text-xs leading-relaxed text-fg-muted">
          {view.modeFootnote}
        </p>

        <div className="mt-5 space-y-2">
          <button
            ref={startButtonRef}
            type="button"
            autoFocus
            data-briefing-start-btn="true"
            onClick={onStart}
            className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-2xl bg-brand px-5 py-3 text-base font-bold text-brand-ink transition-colors hover:bg-brand-hover"
          >
            {view.startButtonLabel}
          </button>

          <Link
            ref={backLinkRef}
            href={backHref}
            data-briefing-back-btn="true"
            onClick={(e) => {
              if (onBack) {
                e.preventDefault();
                onBack();
              }
            }}
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold text-fg-muted transition-colors hover:text-fg"
          >
            {view.backButtonLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
