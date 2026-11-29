import type { ReactNode } from "react";
import { AppShell } from "@/components/layout";
import { requireRoleSession } from "@/features/auth/session";

export default async function StudentLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requireRoleSession("student");
  return <AppShell user={user}>{children}</AppShell>;
}
