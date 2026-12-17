import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ADMIN_AUTH_COOKIE_NAME, getSupabaseConfig, TV_AUTH_COOKIE_NAME } from "@/lib/supabase/config";

export type AuthScope = "tv" | "admin";

let tvBrowserClient: SupabaseClient | null = null;
let adminBrowserClient: SupabaseClient | null = null;

/**
 * TV/User browser session uses its own cookie/storageKey so pairing a TV or
 * testing user auth never overwrites the isolated Admin session cookie.
 */
export function getTvSupabaseBrowserClient() {
  const config = getSupabaseConfig();
  if (!config) return null;
  if (!tvBrowserClient) {
    tvBrowserClient = createBrowserClient(config.url, config.anonKey, {
      cookieOptions: { name: TV_AUTH_COOKIE_NAME },
      isSingleton: false,
    });
  }
  return tvBrowserClient;
}

/**
 * Admin browser session uses a separate cookie/storageKey and disables URL
 * session detection so auth callbacks on user routes cannot hijack Admin.
 */
export function getAdminSupabaseBrowserClient() {
  const config = getSupabaseConfig();
  if (!config) return null;
  if (!adminBrowserClient) {
    adminBrowserClient = createBrowserClient(config.url, config.anonKey, {
      cookieOptions: { name: ADMIN_AUTH_COOKIE_NAME },
      isSingleton: false,
      auth: { detectSessionInUrl: false },
    });
  }
  return adminBrowserClient;
}

export function getScopedSupabaseBrowserClient(scope: AuthScope = "tv") {
  return scope === "admin" ? getAdminSupabaseBrowserClient() : getTvSupabaseBrowserClient();
}
