import type { Metadata } from "next";
import { AdminDashboardView } from "@/features/students";
import { getServices } from "@/lib/services";

export const metadata: Metadata = {
  title: "Pantauan Kelas (Admin)",
};

export default async function AdminDashboardPage() {
  const { progress } = getServices();
  const overview = await progress.getClassOverview();
  return <AdminDashboardView overview={overview} />;
}
