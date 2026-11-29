import { NextResponse } from "next/server";
import { getServerAIConfigurationSummary } from "@/features/simulator/providers/ai-config";
import { handleServerConversationTurn } from "@/features/simulator/runtime/server-conversation-handler";

export async function GET() {
  return NextResponse.json({
    ok: true,
    aiStatus: getServerAIConfigurationSummary(),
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

  const result = await handleServerConversationTurn({ body });
  return NextResponse.json(result.body, { status: result.status });
}
