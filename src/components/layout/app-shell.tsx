import type { ReactNode } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { ThemeToggle } from "@/components/ui";
import { clearPreviewRoleAction } from "@/features/auth/actions";
import type { SessionUser } from "@/types";
import { getNavItemsForRole } from "./nav-items";
import {
  DesktopAndTabletNav,
  MobileBottomNav,
  SimulateAwareMain,
  SimulateAwareTopBar,
} from "./sidebar-nav";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SS";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export function BrandShieldBadge({ size = "md" }: { size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-8 w-8 rounded-lg" : "h-9 w-9 rounded-xl";
  const svgSize = size === "sm" ? "h-4 w-4" : "h-5 w-5";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center bg-accent text-accent-ink ${box}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={svgSize}
      >
        <path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" />
      </svg>
    </span>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: ReactNode;
}) {
  const navItems = getNavItemsForRole(user.role);
  const initials = getInitials(user.displayName);

  return (
    <div className="min-h-dvh bg-canvas text-fg">
      <div className="flex min-h-dvh">
        {/* Sidebar Website / Tablet (otomatis tersembunyi di HP) */}
        <aside className="hidden shrink-0 flex-col border-r border-line bg-surface md:flex md:w-20 lg:w-64">
          <div className="flex h-16 items-center gap-3 border-b border-line px-4">
            <BrandShieldBadge />
            <div className="hidden min-w-0 lg:block">
              <p className="truncate font-display text-base font-bold text-fg">
                Simulator Security
              </p>
              <p className="truncate text-xs text-fg-muted">
                SMK Negeri 1 Semarang
              </p>
            </div>
          </div>

          <div className="hidden border-b border-line px-4 py-3.5 lg:flex lg:items-center lg:gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-brand-ink">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-fg">
                {user.displayName}
              </p>
              <p className="truncate text-xs text-fg-muted">{user.subtitle}</p>
            </div>
          </div>

          <div className="flex-1">
            <DesktopAndTabletNav items={navItems} />
          </div>

          <div className="space-y-2 border-t border-line p-3">
            <div className="flex justify-center lg:justify-start">
              <ThemeToggle className="w-full justify-center lg:justify-start" />
            </div>
            <form action={clearPreviewRoleAction}>
              <button
                type="submit"
                title="Keluar atau ganti akun"
                className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-line bg-canvas px-3.5 py-2 text-xs font-semibold text-fg-muted transition-colors hover:border-brand hover:text-brand lg:justify-start"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span className="hidden truncate lg:inline">Keluar / Ganti Akun</span>
              </button>
            </form>
          </div>
        </aside>

        {/* Area konten utama */}
        <div className="flex min-w-0 flex-1 flex-col">
          <SimulateAwareTopBar>
            <div className="flex items-center gap-2.5">
              <div className="md:hidden">
                <BrandShieldBadge size="sm" />
              </div>
              <div>
                <p className="font-display text-sm font-bold text-fg md:hidden">
                  Simulator Security
                </p>
                <p className="hidden text-sm font-medium text-fg-muted md:block">
                  SMK Negeri 1 Semarang · {user.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="md:hidden">
                <ThemeToggle compact />
              </div>
              <Link
                href="/login"
                title="Profil & ganti akun"
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-fg transition-colors hover:border-brand hover:text-brand"
              >
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-brand-ink">
                  {initials}
                </span>
                <span className="hidden sm:inline">{user.shortName}</span>
              </Link>
            </div>
          </SimulateAwareTopBar>

          <SimulateAwareMain>{children}</SimulateAwareMain>
        </div>
      </div>

      <MobileBottomNav items={navItems} />
    </div>
  );
}
