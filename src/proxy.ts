import { NextResponse, type NextRequest } from "next/server";
import { PREVIEW_ROLE_COOKIE } from "./lib/config";

export function proxy(request: NextRequest) {
  const roleCookie = request.cookies.get(PREVIEW_ROLE_COOKIE)?.value;
  const debugFlagEnabled = process.env.SIMULATOR_DEBUG === "true";

  if (roleCookie !== "admin" || !debugFlagEnabled) {
    if (request.nextUrl.pathname.startsWith("/api/")) {
      return NextResponse.json(
        {
          ok: false,
          error:
            roleCookie !== "admin"
              ? "Akses ditolak (403): hanya Guru atau Admin yang dapat mengakses diagnostik."
              : "Diagnostik simulasi tidak diaktifkan di server (403).",
        },
        { status: 403 },
      );
    }

    const message =
      roleCookie !== "admin"
        ? "Halaman ini khusus Guru atau Admin. Akun siswa tidak diizinkan membuka data diagnostik simulasi."
        : "Halaman diagnostik simulasi sedang dinonaktifkan (SIMULATOR_DEBUG=false).";

    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>403 Akses Ditolak · Simulator Security</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #F5F7FB; color: #141B2D; display: flex; min-height: 100dvh; align-items: center; justify-content: center; padding: 24px; }
    .card { max-width: 460px; width: 100%; background: #FFFFFF; border: 1px solid #DCE2EF; border-radius: 24px; padding: 28px; box-shadow: 0 8px 24px rgba(20, 27, 45, 0.06); }
    .badge { display: inline-block; background: #FEE2E2; color: #B91C1C; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 999px; }
    h1 { margin: 12px 0 8px; font-size: 20px; }
    p { margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #4A5568; }
    a { display: inline-block; background: #2544FF; color: #FFFFFF; text-decoration: none; font-size: 14px; font-weight: 700; padding: 11px 18px; border-radius: 12px; }
  </style>
</head>
<body>
  <main class="card" data-debug-forbidden="403">
    <span class="badge">403 · Akses Ditolak</span>
    <h1>Akses Diagnostik Dibatasi</h1>
    <p>${message}</p>
    <a href="/student/dashboard">Kembali ke Beranda</a>
  </main>
</body>
</html>`;

    return new NextResponse(html, {
      status: 403,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/teacher/debug/:path*", "/api/teacher/debug/:path*"],
};
