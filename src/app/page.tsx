import { redirect } from "next/navigation";
import { getActiveSessionUser } from "@/features/auth/session";

export default async function HomePage() {
  const user = await getActiveSessionUser();
  if (user?.role === "admin") {
    redirect("/admin/dashboard");
  }
  if (user?.role === "student") {
    redirect("/student/dashboard");
  }
  redirect("/login");
}
