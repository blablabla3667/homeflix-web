import { NextResponse, type NextRequest } from "next/server";
import { accessCookieName, isAccessGateConfigured, isValidAccessCookie } from "@/lib/access-gate";
import { updateScopedSupabaseSession } from "@/lib/supabase/middleware";

const staticPaths = new Set([
  "/access",
  "/api/access",
  "/favicon.ico",
  "/homeflix-logo.png",
  "/icon.svg",
  "/robots.txt",
  "/sitemap.xml",
]);

function isAdminPath(pathname: string) {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (pathname.startsWith("/_next/") || staticPaths.has(pathname)) {
    return NextResponse.next({ request });
  }

  if (isAdminPath(pathname)) {
    // Local development stays usable until HOMEFLIX_ACCESS_CODE is explicitly set.
    // Production always fails closed so missing env vars cannot expose /admin.
    if (isAccessGateConfigured() || process.env.NODE_ENV === "production") {
      const accessCookie = request.cookies.get(accessCookieName)?.value;
      if (!await isValidAccessCookie(accessCookie)) {
        return new NextResponse("Not Found", {
          status: 404,
          headers: { "Cache-Control": "no-store, max-age=0" },
        });
      }
    }

    return updateScopedSupabaseSession(request, "admin");
  }

  return updateScopedSupabaseSession(request, "tv");
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
