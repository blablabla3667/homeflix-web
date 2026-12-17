export const TV_AUTH_COOKIE_NAME = "sb-homeflix-tv-auth";
export const ADMIN_AUTH_COOKIE_NAME = "sb-homeflix-admin-auth";

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return url && anonKey ? { url, anonKey } : null;
}

export function isSupabaseConfigured() {
  return getSupabaseConfig() !== null;
}
