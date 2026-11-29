import { NextResponse } from "next/server";
import { defaultClonedVoiceService } from "@/features/sim/voice-service";

/**
 * POST /api/simulation/voice
 * Menerima `{ text, sessionId }`, memanggil penyedia layanan suara server
 * (`VOICE_PROVIDER` = `"gemini"` | `"elevenlabs"` | `"none"` dengan `VOICE_API_KEY`,
 * `VOICE_MODEL`, `VOICE_NAME`, `VOICE_STYLE`), menerapkan cache `hash(teks + suara + gaya)`
 * serta batas 10 panggilan per sesi, dan mengembalikan audio siap putar (`audio/wav` / `audio/mpeg`).
 */
export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          ok: false,
          code: "INVALID_JSON",
          error: "Isi permintaan JSON tidak valid.",
        },
        { status: 400 },
      );
    }

    const outcome = await defaultClonedVoiceService.synthesize({ body });
    if (!outcome.ok) {
      return NextResponse.json(
        {
          ok: false,
          code: outcome.code,
          error: outcome.error,
        },
        { status: outcome.status },
      );
    }

    const bodyBuffer = outcome.audioBytes.buffer.slice(
      outcome.audioBytes.byteOffset,
      outcome.audioBytes.byteOffset + outcome.audioBytes.byteLength,
    ) as ArrayBuffer;

    return new Response(bodyBuffer, {
      status: 200,
      headers: {
        "Content-Type": outcome.contentType,
        "Cache-Control": "private, max-age=3600",
        "X-Voice-Cache": outcome.cacheHit ? "HIT" : "MISS",
        "X-Voice-Hash": outcome.hash,
        "X-Voice-Session-Count": String(outcome.sessionCallCount),
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        code: "VOICE_INTERNAL_ERROR",
        error: err instanceof Error ? err.message : "Internal error",
      },
      { status: 500 },
    );
  }
}
