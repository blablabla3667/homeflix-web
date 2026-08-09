import { NextResponse, type NextRequest } from "next/server";
import { accessCookieName, isAccessGateConfigured, isValidAccessCookie } from "@/lib/access-gate";
import { updateSupabaseSession } from "@/lib/supabase/middleware";

const publicPaths = new Set([
  "/access",
  "/api/access",
  "/favicon.ico",
  "/homeflix-logo.png",
  "/manifest.webmanifest",
  "/sw.js",
  "/tv-auth",
  "/tv/login",
  "/tv/activate",
]);

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (pathname.startsWith("/_next/") || publicPaths.has(pathname)) {
    return NextResponse.next({ request });
  }

  // Local development stays usable until a developer explicitly adds the code.
  // Production fails closed, so a missing Netlify variable cannot expose the site.
  if (process.env.NODE_ENV !== "production" && !isAccessGateConfigured()) {
    return updateSupabaseSession(request);
  }

  const accessCookie = request.cookies.get(accessCookieName)?.value;
  if (!await isValidAccessCookie(accessCookie)) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  }

  return updateSupabaseSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
