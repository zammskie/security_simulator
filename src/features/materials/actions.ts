"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { PREVIEW_MATERIALS_COOKIE } from "@/lib/config";

export async function markMaterialCompletedAction(materialId: string): Promise<void> {
  const normalized = materialId.trim();
  if (!normalized) return;

  const store = await cookies();
  const existing = (store.get(PREVIEW_MATERIALS_COOKIE)?.value ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  if (!existing.includes(normalized)) {
    existing.push(normalized);
  }

  store.set(PREVIEW_MATERIALS_COOKIE, existing.join(","), {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
  });

  revalidatePath("/student/materials");
  revalidatePath(`/student/materials/${normalized}`);
  revalidatePath("/student/dashboard");
  revalidatePath("/student/progress");
}
