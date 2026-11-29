import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getActiveSessionUser } from "@/features/auth/session";
import { defaultMaterialProgressStore } from "@/lib/services/material-progress-store";

export async function POST(request: Request) {
  const user = await getActiveSessionUser();
  if (!user || user.role !== "student") {
    return NextResponse.json(
      { ok: false, error: "Sesi siswa tidak ditemukan." },
      { status: 401 },
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = (await request.json()) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { ok: false, error: "Format permintaan tidak valid." },
        { status: 400 },
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload JSON tidak valid." },
      { status: 400 },
    );
  }

  const action = typeof body.action === "string" ? body.action : "";
  const materialId = typeof body.materialId === "string" ? body.materialId.trim() : "";

  if (
    action === "reset_for_dev_preview" &&
    process.env.NODE_ENV === "development" &&
    materialId
  ) {
    defaultMaterialProgressStore.resetMaterialForDevPreview(user.id, materialId);
    revalidatePath("/student/materials");
    revalidatePath(`/student/materials/${materialId}`);
    revalidatePath("/student/dashboard");
    return NextResponse.json({ ok: true });
  }

  if (action === "checkpoint") {
    const summary = defaultMaterialProgressStore.saveCheckpointFromClient(
      user.id,
      body,
    );
    if (!summary) {
      return NextResponse.json(
        { ok: false, error: "Materi tidak ditemukan." },
        { status: 404 },
      );
    }
    revalidatePath("/student/materials");
    revalidatePath(`/student/materials/${summary.materialId}`);
    return NextResponse.json({
      ok: true,
      pointsJustAwarded: 0,
      summary,
      totalMaterialPoints: defaultMaterialProgressStore.getTotalMaterialPoints(
        user.id,
      ),
    });
  }

  if (action === "complete_section") {
    const result = defaultMaterialProgressStore.completeSectionFromClient(
      user.id,
      body,
    );
    if (!result) {
      return NextResponse.json(
        { ok: false, error: "Bagian materi tidak valid." },
        { status: 400 },
      );
    }
    revalidatePath("/student/materials");
    revalidatePath(`/student/materials/${result.summary.materialId}`);
    revalidatePath("/student/dashboard");
    revalidatePath("/student/progress");
    return NextResponse.json(result);
  }

  return NextResponse.json(
    { ok: false, error: "Aksi tidak dikenali." },
    { status: 400 },
  );
}
