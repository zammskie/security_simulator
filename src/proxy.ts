import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PREVIEW_ROLE_COOKIE } from "./lib/config";

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // Blokir manipulasi URL ?mode=asesmen / ?mode=exam tanpa sessionId yang sah dengan HTTP 403
  if (/^\/student\/scenarios\/[^/]+\/simulate\/?$/i.test(pathname)) {
    const rawMode = (searchParams.get("mode") ?? "").trim().toLowerCase();
    const sessionId = (searchParams.get("sessionId") ?? "").trim();
    if ((rawMode === "exam" || rawMode === "asesmen") && !sessionId) {
      return new NextResponse(
        "403 Akses Ditolak: Mode asesmen hanya dapat dibuka melalui sesi tugas aktif dari guru.",
        {
          status: 403,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        },
      );
    }
  }

  // Siswa yang mencoba membuka URL /teacher/* atau /admin/* diarahkan langsung ke beranda siswa
  if (
    pathname === "/teacher" ||
    pathname.startsWith("/teacher/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/")
  ) {
    const roleCookie = request.cookies.get(PREVIEW_ROLE_COOKIE)?.value;
    if (roleCookie !== "admin") {
      return NextResponse.redirect(new URL("/student/dashboard", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/student/scenarios/:slug/simulate",
    "/teacher/:path*",
    "/admin/:path*",
  ],
};
