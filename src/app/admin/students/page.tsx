import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { AdminStudentsTable } from "@/features/students";
import { getServices } from "@/lib/services";

export const metadata: Metadata = {
  title: "Daftar Siswa (Admin)",
};

export default async function AdminStudentsPage() {
  const { progress, scenarios, materials } = getServices();
  const [students, publishedScenarios, publishedMaterials] = await Promise.all([
    progress.listStudentSummaries(),
    scenarios.listPublished(),
    materials.listPublished(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ROSTER KELAS · SMK NEGERI 1 SEMARANG"
        title="Daftar Siswa Kelas X BC 1"
        description="Pantau jejak penyelesaian tiap skenario (KS-01 s.d. KS-06), bacaan materi, serta identifikasi siswa yang memerlukan pendampingan."
      />
      <AdminStudentsTable
        students={students}
        publishedScenarioCount={publishedScenarios.length}
        publishedMaterialCount={publishedMaterials.length}
      />
    </div>
  );
}
