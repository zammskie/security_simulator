import { NextResponse } from "next/server";
import { getActiveSessionUser } from "@/features/auth/session";
import { handleUnifiedScreenEventPost } from "@/features/simulator/runtime/unified-screen-event-http";

export const maxDuration = 30;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Isi permintaan JSON tidak valid." },
      { status: 400 },
    );
  }

  const user = await getActiveSessionUser();
  const result = await handleUnifiedScreenEventPost({ body, user });
  return NextResponse.json(result.body, { status: result.status });
}
