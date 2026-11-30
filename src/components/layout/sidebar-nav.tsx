"use client";

import { type ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Clock,
  Home,
  MessageCircle,
  Users,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { NavIconKey, NavItem } from "./nav-items";

function NavIcon({ name, className }: { name: NavIconKey; className?: string }) {
  switch (name) {
    case "dashboard":
      return <Home className={className} />;
    case "materials":
      return <BookOpen className={className} />;
    case "scenarios":
      return <MessageCircle className={className} />;
    case "progress":
      return <Clock className={className} />;
    case "students":
      return <Users className={className} />;
  }
}

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/teacher") {
    return (
      pathname === "/teacher" ||
      (pathname.startsWith("/teacher/assessments/") &&
        pathname !== "/teacher/assessments/new")
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isFullscreenSimulatePath(pathname: string): boolean {
  return (
    pathname.endsWith("/simulate") ||
    /^\/teacher\/practice\/[^/]+$/i.test(pathname)
  );
}

/**
 * Mengunci pembungkus halaman simulasi ke tinggi aktual layar (`100dvh` + `visualViewport`
 * saat papan ketik HP terbuka) dengan `overflow-hidden` sehingga seluruh halaman tidak pernah
 * ikut menggulir sebagai satu halaman panjang.
 */
export function SimulateAwareShellFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isSimulate = isFullscreenSimulatePath(pathname);
  const [visualHeightPx, setVisualHeightPx] = useState<number | null>(null);

  useEffect(() => {
    if (!isSimulate || typeof window === "undefined") {
      return undefined;
    }
    const vv = window.visualViewport;
    if (!vv) return undefined;

    const syncViewport = () => {
      const nextH = Math.round(vv.height);
      if (nextH > 180) {
        setVisualHeightPx(nextH);
      }
    };

    syncViewport();
    vv.addEventListener("resize", syncViewport);
    vv.addEventListener("scroll", syncViewport);
    return () => {
      vv.removeEventListener("resize", syncViewport);
      vv.removeEventListener("scroll", syncViewport);
    };
  }, [isSimulate]);

  if (!isSimulate) {
    return (
      <div className="min-h-dvh bg-canvas text-fg">
        <div className="flex min-h-dvh">{children}</div>
      </div>
    );
  }

  return (
    <div
      data-simulate-viewport-locked="true"
      style={
        visualHeightPx
          ? { height: `${visualHeightPx}px`, maxHeight: `${visualHeightPx}px` }
          : undefined
      }
      className="h-dvh max-h-dvh overflow-hidden bg-canvas text-fg"
    >
      <div className="flex h-full min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

export function DesktopAndTabletNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Navigasi utama" className="space-y-1.5 px-3 py-4">
      {items.map((item) => {
        const active = isRouteActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            title={item.label}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
              active
                ? "bg-brand text-brand-ink"
                : "text-fg-muted hover:bg-surface-2 hover:text-fg",
            )}
          >
            <NavIcon
              name={item.icon}
              className={cn(
                "h-5 w-5 shrink-0",
                active
                  ? "text-brand-ink"
                  : "text-fg-subtle group-hover:text-fg",
              )}
            />
            <span className="hidden truncate lg:inline">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function MobileBottomNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  if (isFullscreenSimulatePath(pathname)) {
    return null;
  }

  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed right-0 bottom-0 left-0 z-30 grid grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom,0px)] md:hidden"
    >
      {items.map((item) => {
        const active = isRouteActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-[58px] flex-col items-center justify-center gap-1 py-1.5 text-xs font-semibold transition-colors",
              active ? "text-brand" : "text-fg-muted hover:text-fg",
            )}
          >
            <NavIcon
              name={item.icon}
              className={cn("h-5 w-5", active ? "text-brand" : "text-fg-subtle")}
            />
            <span>{item.shortLabel}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function SimulateAwareTopBar({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isSimulate = isFullscreenSimulatePath(pathname);
  return (
    <header
      className={cn(
        "h-15 shrink-0 items-center justify-between border-b border-line bg-surface px-4 sm:px-6",
        isSimulate ? "hidden md:flex" : "flex",
      )}
    >
      {children}
    </header>
  );
}

export function SimulateAwareMain({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isSimulate = isFullscreenSimulatePath(pathname);
  return (
    <main
      className={cn(
        "mx-auto w-full max-w-6xl flex-1",
        isSimulate
          ? "flex min-h-0 flex-col overflow-hidden px-0 py-0 md:px-5 md:py-3"
          : "px-4 pt-5 pb-24 sm:px-6 md:pt-7 md:pb-12",
      )}
    >
      {children}
    </main>
  );
}
