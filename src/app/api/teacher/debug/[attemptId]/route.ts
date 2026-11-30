import { NextResponse } from "next/server";
import { getExplicitTeacherApiUser } from "@/features/auth/session";
import {
  SimulatorDebugHttpError,
  defaultSimulatorDebugStore,
} from "@/lib/services/simulator-debug-store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  const user = await getExplicitTeacherApiUser();
  const { attemptId } = await context.params;

  try {
    const record = defaultSimulatorDebugStore.getAttemptDebugForTeacherOrThrow(
      user,
      attemptId,
    );
    if (!record) {
      return NextResponse.json(
        { ok: false, error: "Data diagnostik percobaan belum ditemukan." },
        { status: 404 },
      );
    }
    return NextResponse.json({
      ok: true,
      debugRecord: {
        attemptId: record.attemptId,
        userId: record.userId,
        userDisplayName: record.userDisplayName,
        scenarioId: record.scenarioId,
        mode: record.mode,
        startedAt: record.startedAt,
        updatedAt: record.updatedAt,
        turns: record.turns,
      },
    });
  } catch (err) {
    if (err instanceof SimulatorDebugHttpError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Gagal memuat diagnostik percobaan." },
      { status: 500 },
    );
  }
}
