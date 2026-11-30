import type { ReactNode } from "react";
import { AppShell } from "@/components/layout";
import { requireTeacherPageSession } from "@/features/auth/session";

export default async function TeacherLayout({
  children,
}: {
  children: ReactNode;
}) {
  const teacher = await requireTeacherPageSession();
  return <AppShell user={teacher}>{children}</AppShell>;
}
