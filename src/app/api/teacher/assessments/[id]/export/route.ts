import { NextResponse } from "next/server";
import { getExplicitTeacherApiUser } from "@/features/auth/session";
import {
  AssessmentHttpError,
  defaultAssessmentStore,
} from "@/lib/services/assessment-store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const teacher = await getExplicitTeacherApiUser();
  const { id } = await context.params;

  try {
    const { filename, csv } = defaultAssessmentStore.exportSessionCsvByTeacher(
      teacher,
      id,
    );
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof AssessmentHttpError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Gagal mengekspor CSV sesi asesmen." },
      { status: 500 },
    );
  }
}
