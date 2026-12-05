import { NextResponse } from "next/server";
import { getActiveSessionUser } from "@/features/auth/session";
import { handleStudentConversationHttpPost } from "@/features/simulator/runtime/student-conversation-http";

export const maxDuration = 30;

export async function GET() {
  return NextResponse.json({
    ok: true,
    available: true,
  });
}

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
  const result = await handleStudentConversationHttpPost({ body, user });
  return NextResponse.json(result.body, { status: result.status });
}
