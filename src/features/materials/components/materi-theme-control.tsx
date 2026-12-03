"use client";

import { useEffect } from "react";

const LEGACY_MATERI_THEME_KEY = "materi-theme";
const GLOBAL_APP_THEME_KEY = "sim-theme";

/**
 * Membersihkan kunci lama `materi-theme` jika pernah tersimpan di browser
 * dan memastikan atribut `data-theme` dokumen mengikuti tema global `sim-theme`.
 */
export function usePurgeLegacyMateriTheme(): void {
  useEffect(() => {
    try {
      if (localStorage.getItem(LEGACY_MATERI_THEME_KEY) !== null) {
        localStorage.removeItem(LEGACY_MATERI_THEME_KEY);
        const globalTheme = localStorage.getItem(GLOBAL_APP_THEME_KEY);
        if (globalTheme === "dark" || globalTheme === "light") {
          document.documentElement.dataset.theme = globalTheme;
        }
      }
    } catch {
      // Abaikan bila penyimpanan lokal dibatasi browser
    }
  }, []);
}
