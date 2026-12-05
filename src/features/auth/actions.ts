"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  isRolePreviewEnabled,
  PREVIEW_ROLE_COOKIE,
  PREVIEW_STUDENT_COOKIE,
} from "@/lib/config";
import type { Role } from "@/types";

export async function selectPreviewRoleAction(formData: FormData): Promise<void> {
  if (!isRolePreviewEnabled()) {
    redirect("/login");
  }
  const rawRole = formData.get("role");
  const role: Role = rawRole === "admin" ? "admin" : "student";
  const rawStudentId = formData.get("studentId");
  const studentId = typeof rawStudentId === "string" && rawStudentId ? rawStudentId : "s-01";

  const isProd = process.env.NODE_ENV === "production";
  const store = await cookies();
  store.set(PREVIEW_ROLE_COOKIE, role, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    maxAge: 60 * 60 * 12,
  });
  if (role === "student") {
    store.set(PREVIEW_STUDENT_COOKIE, studentId, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      maxAge: 60 * 60 * 12,
    });
    redirect("/student/dashboard");
  }
  redirect("/teacher");
}

export async function clearPreviewRoleAction(): Promise<void> {
  const store = await cookies();
  store.delete(PREVIEW_ROLE_COOKIE);
  store.delete(PREVIEW_STUDENT_COOKIE);
  redirect("/login");
}
