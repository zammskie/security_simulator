import { NextResponse } from "next/server";
import { getActiveSessionUser } from "@/features/auth/session";
import {
  AssessmentHttpError,
  defaultAssessmentStore,
} from "@/lib/services/assessment-store";

export const maxDuration = 30;

export async function GET(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  const user = await getActiveSessionUser();
  const { attemptId } = await context.params;
  const url = new URL(request.url);
  const wantResult = url.searchParams.get("include") === "result";

  try {
    if (wantResult) {
      const result = defaultAssessmentStore.getStudentAttemptResultOrThrow(
        user,
        attemptId,
      );
      return NextResponse.json({ ok: true, result });
    }

    if (!user || user.role !== "student") {
      return NextResponse.json(
        { ok: false, error: "Akses percobaan asesmen ditolak." },
        { status: 403 },
      );
    }

    const history = defaultAssessmentStore.listStudentAssessmentHistory(user);
    const matched = history.find((item) => item.attemptId === attemptId);
    if (!matched) {
      return NextResponse.json(
        { ok: false, error: "Percobaan asesmen tidak ditemukan atau bukan milikmu." },
        { status: 403 },
      );
    }
    return NextResponse.json({ ok: true, item: matched });
  } catch (err) {
    if (err instanceof AssessmentHttpError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Gagal memuat data asesmen." },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  const user = await getActiveSessionUser();
  const { attemptId } = await context.params;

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

  try {
    const out = await defaultAssessmentStore.processStudentAssessmentAction(
      user,
      attemptId,
      payload,
    );
    return NextResponse.json({
      ok: true,
      autoClosed: out.autoClosed,
      runtimeView: out.runtimeView,
      lastCallAction: out.lastCallAction ?? "NONE",
      ...(out.callOpeningText ? { callOpeningText: out.callOpeningText } : {}),
    });
  } catch (err) {
    if (err instanceof AssessmentHttpError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Gagal memproses giliran asesmen." },
      { status: 500 },
    );
  }
}
