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
    const monitor = defaultAssessmentStore.getTeacherSessionMonitor(teacher, id);
    return NextResponse.json({ ok: true, monitor });
  } catch (err) {
    if (err instanceof AssessmentHttpError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Gagal memuat rincian sesi asesmen." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const teacher = await getExplicitTeacherApiUser();
  const { id } = await context.params;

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
  const action = typeof raw.action === "string" ? raw.action : "";

  try {
    if (action === "close_early") {
      defaultAssessmentStore.closeSessionEarlyByTeacher(teacher, id);
    } else if (action === "release_results") {
      defaultAssessmentStore.setResultsReleasedByTeacher(
        teacher,
        id,
        raw.released !== false,
      );
    } else if (action === "archive") {
      defaultAssessmentStore.deleteOrArchiveSessionByTeacher(
        teacher,
        id,
        "archive",
      );
    } else {
      return NextResponse.json(
        { ok: false, error: "Aksi pengelolaan sesi tidak dikenali." },
        { status: 400 },
      );
    }

    const monitor = defaultAssessmentStore.getTeacherSessionMonitor(teacher, id);
    return NextResponse.json({ ok: true, monitor });
  } catch (err) {
    if (err instanceof AssessmentHttpError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Gagal memperbarui sesi asesmen." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const teacher = await getExplicitTeacherApiUser();
  const { id } = await context.params;

  try {
    const out = defaultAssessmentStore.deleteOrArchiveSessionByTeacher(
      teacher,
      id,
      "delete",
    );
    return NextResponse.json({ ok: true, deleted: out.deleted });
  } catch (err) {
    if (err instanceof AssessmentHttpError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Gagal menghapus sesi asesmen." },
      { status: 500 },
    );
  }
}
