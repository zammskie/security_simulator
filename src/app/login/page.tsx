import type { Metadata } from "next";
import { RolePreviewView } from "@/features/auth/role-preview-view";
import { getActiveSessionUser } from "@/features/auth/session";
import { isRolePreviewEnabled } from "@/lib/config";
import { getServices } from "@/lib/services";

export const metadata: Metadata = {
  title: "Masuk",
};

export default async function LoginPage() {
  const { auth } = getServices();
  const [currentUser, previewStudents, classGroup] = await Promise.all([
    getActiveSessionUser(),
    auth.getPreviewStudents(),
    auth.getActiveClassGroup(),
  ]);

  return (
    <RolePreviewView
      enabled={isRolePreviewEnabled()}
      currentUser={currentUser}
      previewStudents={previewStudents}
      classGroup={classGroup}
    />
  );
}
