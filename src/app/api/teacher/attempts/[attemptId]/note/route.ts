import { NextResponse } from "next/server";
import { getExplicitTeacherApiUser } from "@/features/auth/session";
import {
  AssessmentHttpError,
  defaultAssessmentStore,
} from "@/lib/services/assessment-store";

export async function POST(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  const teacher = await getExplicitTeacherApiUser();
  const { attemptId } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Format JSON tidak valid." },
      { status: 400 },
    );
  }

  const raw =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};

  try {
    const evaluation = defaultAssessmentStore.saveTeacherAttemptNote(
      teacher,
      attemptId,
      raw.note,
    );
    return NextResponse.json({
      ok: true,
      teacherNote: evaluation.teacherNote,
      teacherNoteUpdatedAt: evaluation.teacherNoteUpdatedAt,
    });
  } catch (err) {
    if (err instanceof AssessmentHttpError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Gagal menyimpan catatan guru." },
      { status: 500 },
    );
  }
}
