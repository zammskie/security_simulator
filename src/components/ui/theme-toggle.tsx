"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "../../lib/cn";

export function ThemeToggle({
  tone = "surface",
  compact = false,
  className,
}: {
  tone?: "surface" | "onBrand";
  compact?: boolean;
  className?: string;
}) {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const syncFromDom = () => {
      const current =
        document.documentElement.dataset.theme === "dark" ? "dark" : "light";
      setTheme(current);
    };
    const timer = setTimeout(syncFromDom, 0);
    return () => clearTimeout(timer);
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("sim-theme", next);
    } catch {
      // Abaikan jika penyimpanan lokal dibatasi
    }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Ganti ke tema terang" : "Ganti ke tema gelap"}
      title={theme === "dark" ? "Tema terang" : "Tema gelap"}
      className={cn(
        "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full px-3.5 text-xs font-semibold transition-colors",
        tone === "onBrand"
          ? "border border-white/25 bg-white/12 text-white hover:bg-white/20"
          : "border border-line bg-surface text-fg hover:border-brand hover:text-brand",
        compact && "w-10 px-0",
        className,
      )}
    >
      {theme === "dark" ? (
        <>
          <Sun className="h-4 w-4 shrink-0" />
          {!compact && <span>Terang</span>}
        </>
      ) : (
        <>
          <Moon className="h-4 w-4 shrink-0" />
          {!compact && <span>Gelap</span>}
        </>
      )}
    </button>
  );
}
