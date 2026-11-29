import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { AdminMaterialsTable } from "@/features/materials";
import { getServices } from "@/lib/services";

export const metadata: Metadata = {
  title: "Kelola Materi (Admin)",
};

export default async function AdminMaterialsPage() {
  const { materials, scenarios } = getServices();
  const [allMaterials, allScenarios] = await Promise.all([
    materials.listAll(),
    scenarios.listAll(),
  ]);

  const scenarioCodeById: Record<string, string> = {};
  for (const s of allScenarios) {
    scenarioCodeById[s.id] = s.code;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="MANAJEMEN MODUL · INFORMATIKA X BC 1"
        title="Kelola Materi Keamanan Digital"
        description="Daftar seluruh modul bacaan (terbit maupun draf) beserta keterkaitannya dengan skenario simulasi."
      />
      <AdminMaterialsTable materials={allMaterials} scenarioCodeById={scenarioCodeById} />
    </div>
  );
}
