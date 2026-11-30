import { NextResponse } from "next/server";
import { getActiveSessionUser } from "@/features/auth/session";
import {
  AssessmentHttpError,
  defaultAssessmentStore,
} from "@/lib/services/assessment-store";

export async function GET() {
  const user = await getActiveSessionUser();
  if (!user || user.role !== "student") {
    return NextResponse.json(
      { ok: false, error: "Hanya siswa yang dapat melihat riwayat asesmen." },
      { status: 403 },
    );
  }

  const items = defaultAssessmentStore.listStudentAssessmentHistory(user);
  return NextResponse.json({ ok: true, items });
}

export async function POST(request: Request) {
  const user = await getActiveSessionUser();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Format permintaan JSON tidak valid." },
      { status: 400 },
    );
  }

  const payload =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};

  if (
    process.env.NODE_ENV !== "production" &&
    payload.action === "reset_dev_preview" &&
    user?.role === "student" &&
    typeof payload.sessionId === "string"
  ) {
    defaultAssessmentStore.resetDemoAttemptForDevPreview(
      user.id,
      payload.sessionId,
    );
    return NextResponse.json({ ok: true });
  }

  try {
    const runtimeView = defaultAssessmentStore.startStudentAssessmentAttempt(
      user,
      payload,
    );
    return NextResponse.json({ ok: true, runtimeView }, { status: 201 });
  } catch (err) {
    if (err instanceof AssessmentHttpError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Gagal memulai percobaan asesmen." },
      { status: 500 },
    );
  }
}
