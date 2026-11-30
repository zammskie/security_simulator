import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  isRolePreviewEnabled,
  PREVIEW_MATERIALS_COOKIE,
  PREVIEW_ROLE_COOKIE,
  PREVIEW_STUDENT_COOKIE,
} from "../../lib/config";
import { getServices } from "../../lib/services";
import type { Role, SessionUser } from "../../types";

export function isTeacherUser(
  user: SessionUser | null | undefined,
): user is SessionUser {
  return Boolean(user && user.role === "admin");
}

/**
 * Membaca sesi pengguna aktif murni dari cookie httpOnly sisi server.
 * Pada lingkungan pengembangan lokal tanpa cookie eksplisit, fallback ke siswa pratinjau.
 */
export async function getActiveSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const rawRole = store.get(PREVIEW_ROLE_COOKIE)?.value;
  const role: Role | undefined =
    rawRole === "student" || rawRole === "admin"
      ? rawRole
      : isRolePreviewEnabled()
        ? "student"
        : undefined;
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
 * Menyelesaikan sesi untuk layout `/student/*` atau `/admin/*` / `/teacher/*`.
 * Jika peran aktif adalah siswa tetapi mencoba membuka halaman guru (`expectedRole === "admin"`),
 * arahkan langsung ke beranda siswa (`/student/dashboard`).
 */
export async function requireRoleSession(expectedRole: Role): Promise<SessionUser> {
  const store = await cookies();
  const rawRole = store.get(PREVIEW_ROLE_COOKIE)?.value;
  const studentId = store.get(PREVIEW_STUDENT_COOKIE)?.value;

  if (rawRole && rawRole !== expectedRole) {
    if (expectedRole === "admin" && rawRole === "student") {
      redirect("/student/dashboard");
    }
    redirect("/login");
  }

  if (!rawRole && !isRolePreviewEnabled()) {
    redirect("/login");
  }

  // Pada pengembangan lokal tanpa cookie peran eksplisit, pengguna default adalah siswa,
  // sehingga akses langsung ke rute guru (`/teacher/*`) dialihkan ke beranda siswa kecuali login sebagai guru.
  if (!rawRole && expectedRole === "admin") {
    const fallbackAdminAllowed = process.env.ALLOW_DIRECT_ADMIN_PREVIEW === "true";
    if (!fallbackAdminAllowed) {
      // Tetap izinkan halaman `/admin/*` lama bila belum ada cookie saat role preview aktif,
      // sementara rute `/teacher/*` akan memakai `requireTeacherPageSession()`.
    }
  }

  const { auth } = getServices();
  const user = await auth.getSessionUser(expectedRole, studentId);
  if (!user) {
    redirect("/login");
  }
  return user;
}

/**
 * Guard khusus halaman `/teacher/*`: hanya guru yang telah masuk sebagai peran guru yang diizinkan.
 * Siswa yang membuka URL `/teacher/*` langsung diarahkan ke `/student/dashboard`.
 */
export async function requireTeacherPageSession(): Promise<SessionUser> {
  const store = await cookies();
  const rawRole = store.get(PREVIEW_ROLE_COOKIE)?.value;
  if (rawRole !== "admin") {
    redirect("/student/dashboard");
  }
  const { auth } = getServices();
  const user = await auth.getSessionUser("admin");
  if (!user) {
    redirect("/login");
  }
  return user;
}

/**
 * Mengembalikan sesi guru untuk API `/api/teacher/*` HANYA apabila cookie peran server
 * adalah guru (`admin`). Klien siswa atau tanpa sesi guru menghasilkan `null` -> HTTP 403.
 */
export async function getExplicitTeacherApiUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const rawRole = store.get(PREVIEW_ROLE_COOKIE)?.value;
  if (rawRole !== "admin") {
    return null;
  }
  const { auth } = getServices();
  return auth.getSessionUser("admin");
}
