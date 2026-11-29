import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  isRolePreviewEnabled,
  PREVIEW_MATERIALS_COOKIE,
  PREVIEW_ROLE_COOKIE,
  PREVIEW_STUDENT_COOKIE,
} from "@/lib/config";
import { getServices } from "@/lib/services";
import type { Role, SessionUser } from "@/types";

export async function getActiveSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const rawRole = store.get(PREVIEW_ROLE_COOKIE)?.value;
  const role: Role | undefined =
    rawRole === "student" || rawRole === "admin" ? rawRole : undefined;
  const studentId = store.get(PREVIEW_STUDENT_COOKIE)?.value;

  const { auth } = getServices();
  return auth.getSessionUser(role, studentId);
}

export async function getCompletedMaterialIdsFromCookie(): Promise<string[]> {
  const store = await cookies();
  const raw = store.get(PREVIEW_MATERIALS_COOKIE)?.value ?? "";
  if (!raw) return [];
  return raw
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

/**
 * Menyelesaikan sesi untuk layout `/student/*` atau `/admin/*`.
 * Jika cookie peran disetel ke peran yang berbeda, arahkan ke `/login`.
 * Dalam mode role preview pengembangan, kunjungan langsung tanpa cookie
 * menggunakan profil pratinjau default untuk peran tersebut.
 */
export async function requireRoleSession(expectedRole: Role): Promise<SessionUser> {
  const store = await cookies();
  const rawRole = store.get(PREVIEW_ROLE_COOKIE)?.value;
  const studentId = store.get(PREVIEW_STUDENT_COOKIE)?.value;

  if (rawRole && rawRole !== expectedRole) {
    redirect("/login");
  }

  if (!rawRole && !isRolePreviewEnabled()) {
    redirect("/login");
  }

  const { auth } = getServices();
  const user = await auth.getSessionUser(expectedRole, studentId);
  if (!user) {
    redirect("/login");
  }
  return user;
}
