import { NextResponse } from "next/server";
import { getExplicitTeacherApiUser } from "@/features/auth/session";
import {
  AssessmentHttpError,
  defaultAssessmentStore,
} from "@/lib/services/assessment-store";
import type { AssessmentSessionLabel, ScenarioId } from "@/types";

export async function GET() {
  const teacher = await getExplicitTeacherApiUser();
  try {
    const items = defaultAssessmentStore.listSessionsForTeacher(teacher);
    return NextResponse.json({ ok: true, items });
  } catch (err) {
    if (err instanceof AssessmentHttpError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Gagal memuat daftar sesi asesmen." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const teacher = await getExplicitTeacherApiUser();
  if (!teacher) {
    return NextResponse.json(
      { ok: false, error: "Akses ditolak: hanya guru yang dapat membuat sesi asesmen." },
      { status: 403 },
    );
  }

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

  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const scenarioId =
    typeof raw.scenarioId === "string" ? (raw.scenarioId as ScenarioId) : "SC-01";
  const className =
    typeof raw.className === "string" && raw.className.trim()
      ? raw.className.trim()
      : "X BC 1";
  const opensAt = typeof raw.opensAt === "string" ? raw.opensAt : "";
  const closesAt = typeof raw.closesAt === "string" ? raw.closesAt : "";
  const rawLabel = typeof raw.label === "string" ? raw.label.trim() : "";
  const label: AssessmentSessionLabel | null =
    rawLabel === "pretest" ||
    rawLabel === "posttest" ||
    rawLabel === "latihan nilai"
      ? rawLabel
      : null;

  if (!title) {
    return NextResponse.json(
      { ok: false, error: "Judul sesi asesmen wajib diisi." },
      { status: 400 },
    );
  }
  if (!opensAt || !closesAt || Number.isNaN(Date.parse(opensAt)) || Number.isNaN(Date.parse(closesAt))) {
    return NextResponse.json(
      { ok: false, error: "Waktu buka dan waktu tutup wajib valid." },
      { status: 400 },
    );
  }

  try {
    const session = defaultAssessmentStore.createSessionByTeacher(teacher, {
      title,
      scenarioId,
      className,
      opensAt: new Date(opensAt).toISOString(),
      closesAt: new Date(closesAt).toISOString(),
      label,
    });
    return NextResponse.json({ ok: true, session }, { status: 201 });
  } catch (err) {
    if (err instanceof AssessmentHttpError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Gagal membuka sesi asesmen." },
      { status: 500 },
    );
  }
}
