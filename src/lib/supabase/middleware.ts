import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_AUTH_COOKIE_NAME, getSupabaseConfig, TV_AUTH_COOKIE_NAME } from "@/lib/supabase/config";

export async function updateScopedSupabaseSession(request: NextRequest, scope: "tv" | "admin") {
  const config = getSupabaseConfig();
  if (!config) return NextResponse.next({ request });

  const cookieName = scope === "admin" ? ADMIN_AUTH_COOKIE_NAME : TV_AUTH_COOKIE_NAME;
  let response = NextResponse.next({ request });
  const supabase = createServerClient(config.url, config.anonKey, {
    cookieOptions: { name: cookieName },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  await supabase.auth.getUser();
  return response;
}
