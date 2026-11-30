import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getActiveSessionUser } from "@/features/auth/session";
import { defaultEduAttemptStore } from "@/lib/services/edu-attempt-store";

/**
 * Mencatat ringkasan simulasi Mode Edukasi milik siswa yang sedang masuk.
 * Hanya siswa; guru dan tamu ditolak. Tidak menyentuh asesmen maupun skor.
 */
export async function POST(request: Request) {
  const user = await getActiveSessionUser();
  if (!user || user.role !== "student") {
    return NextResponse.json(
      { ok: false, error: "Sesi siswa tidak ditemukan." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload JSON tidak valid." },
      { status: 400 },
    );
  }

  const record = defaultEduAttemptStore.upsertFromClient(user.id, body);
  if (!record) {
    return NextResponse.json(
      { ok: false, error: "Catatan simulasi tidak valid." },
      { status: 400 },
    );
  }

  revalidatePath("/student/dashboard");
  revalidatePath("/student/progress");
  return NextResponse.json({ ok: true, status: record.status });
}
