import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

/**
 * Uses the same Edge Function guard as the admin data calls. This keeps
 * ADMIN_EMAILS, ADMIN_USER_IDS and app_metadata rules in one place.
 */
export async function hasAdminAccess() {
  const config = getSupabaseConfig();
  const client = await createSupabaseServerClient();
  if (!config || !client) return false;

  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData.user) return false;

  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (sessionError || !accessToken) return false;

  try {
    const response = await fetch(`${config.url.replace(/\/+$/, "")}/functions/v1/admin-users?page=1&per_page=1`, {
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  }
}
