import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMaterialCardDeck } from "@/data/materials/cards";
import {
  getCompletedMaterialIdsFromCookie,
  requireRoleSession,
} from "@/features/auth/session";
import { StudentMaterialReader } from "@/features/materials";
import { getServices } from "@/lib/services";
import { defaultMaterialProgressStore } from "@/lib/services/material-progress-store";

export const metadata: Metadata = {
  title: "Baca Materi",
};

export default async function StudentMaterialDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ulang?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const user = await requireRoleSession("student");
  const extraMaterialIds = await getCompletedMaterialIdsFromCookie();
  const { materials } = getServices();

  const material = await materials.getBySlug(slug);
  if (!material) {
    notFound();
  }

  const deck = getMaterialCardDeck(material.id);
  if (!deck) {
    notFound();
  }

  defaultMaterialProgressStore.recordMaterialOpened(user.id, material.id);
  const initialSummary = defaultMaterialProgressStore.getMaterialSummary(
    user.id,
    material.id,
    extraMaterialIds,
  );

  return (
    <StudentMaterialReader
      material={material}
      deck={deck}
      initialSummary={initialSummary}
      restartFromFirst={query.ulang === "1"}
    />
  );
}
