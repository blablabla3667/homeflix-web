import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { ADMIN_AUTH_COOKIE_NAME, getSupabaseConfig, TV_AUTH_COOKIE_NAME } from "@/lib/supabase/config";

async function createScopedSupabaseServerClient(cookieName: string) {
  const config = getSupabaseConfig();
  if (!config) return null;

  const cookieStore = await cookies();
  return createServerClient(config.url, config.anonKey, {
    cookieOptions: { name: cookieName },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server components cannot always mutate cookies; proxy refreshes them.
        }
      },
    },
  });
}

export function createAdminSupabaseServerClient() {
  return createScopedSupabaseServerClient(ADMIN_AUTH_COOKIE_NAME);
}

export function createTvSupabaseServerClient() {
  return createScopedSupabaseServerClient(TV_AUTH_COOKIE_NAME);
}
