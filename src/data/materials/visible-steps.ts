import {
  MATERIAL_NEWS_ITEMS,
  type MaterialNewsItem,
  getVerifiedNewsForMaterial,
} from "../news/material-news";
import type { MaterialInteractiveDeck } from "../../types";
import {
  type FlattenedMaterialCardEntry,
  flattenMaterialDeck,
  getMaterialCardDeck,
} from "./cards";
import { buildMaterialStepMetas } from "./mat01-lesson";
import { getMaterialLessonFlow } from "./lessons-part-3";

/**
 * Menyaring kartu dek sehingga kartu `berita` hanya muncul jika materi memiliki
 * item berita dengan `terverifikasi === true`.
 */
export function getVisibleDeckEntries(
  deck: MaterialInteractiveDeck,
  newsItems: readonly MaterialNewsItem[] = MATERIAL_NEWS_ITEMS,
): FlattenedMaterialCardEntry[] {
  const hasVerifiedNews = Boolean(getVerifiedNewsForMaterial(deck.id, newsItems));
  const raw = flattenMaterialDeck(deck);
  const filtered = hasVerifiedNews
    ? raw
    : raw.filter((entry) => entry.card.tipe !== "berita");

  const totalCards = filtered.length;
  return filtered.map((entry, idx) => {
    const nextEntry = filtered[idx + 1];
    const isLastCardInSection = !nextEntry || nextEntry.sectionId !== entry.sectionId;
    return {
      ...entry,
      cardIndex: idx,
      totalCards,
      isLastCardInSection,
      isLastCardInMaterial: idx === totalCards - 1,
    };
  });
}

/**
 * Satu-satunya sumber jumlah langkah terlihat untuk setiap materi.
 * Seluruh materi (mat-01 s.d. mat-06) memakai pola 6-7 layar baru
 * (6 tanpa berita terverifikasi, 7 dengan berita terverifikasi).
 */
export function getVisibleMaterialStepCount(
  materialId: string,
  newsItems: readonly MaterialNewsItem[] = MATERIAL_NEWS_ITEMS,
): number {
  const norm = materialId.trim().toLowerCase();
  const lessonFlow = getMaterialLessonFlow(norm);
  if (lessonFlow) {
    const hasVerifiedNews = Boolean(getVerifiedNewsForMaterial(norm, newsItems));
    return buildMaterialStepMetas(norm, hasVerifiedNews, lessonFlow).length;
  }
  const deck = getMaterialCardDeck(norm);
  if (!deck) return 1;
  return Math.max(1, getVisibleDeckEntries(deck, newsItems).length);
}

export function isValidVisibleStepId(
  materialId: string,
  stepId: string,
  newsItems: readonly MaterialNewsItem[] = MATERIAL_NEWS_ITEMS,
): boolean {
  if (!stepId) return false;
  const norm = materialId.trim().toLowerCase();
  const lessonFlow = getMaterialLessonFlow(norm);
  if (lessonFlow) {
    const metas = buildMaterialStepMetas(
      norm,
      Boolean(getVerifiedNewsForMaterial(norm, newsItems)),
      lessonFlow,
    );
    if (metas.some((m) => m.id === stepId)) return true;
  }
  const deck = getMaterialCardDeck(norm);
  if (!deck) return false;
  return flattenMaterialDeck(deck).some((entry) => entry.card.id === stepId);
}
