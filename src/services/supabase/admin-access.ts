import { createAdminSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

export type AdminAccessStatus =
  | { status: "unauthenticated" }
  | { status: "forbidden"; email: string }
  | { status: "allowed"; email: string };

/**
 * Checks the isolated Admin Supabase session cookie (`sb-homeflix-admin-auth`)
 * against the admin-users Edge Function so ADMIN_EMAILS, ADMIN_USER_IDS and
 * app_metadata rules stay authoritative on the server.
 */
export async function getAdminAccessStatus(): Promise<AdminAccessStatus> {
  const config = getSupabaseConfig();
  const client = await createAdminSupabaseServerClient();
  if (!config || !client) return { status: "unauthenticated" };

  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData.user) return { status: "unauthenticated" };

  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (sessionError || !accessToken) return { status: "unauthenticated" };

  const email = userData.user.email ?? "";
  try {
    const response = await fetch(`${config.url.replace(/\/+$/, "")}/functions/v1/admin-users?page=1&per_page=1`, {
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });
    return response.ok ? { status: "allowed", email } : { status: "forbidden", email };
  } catch {
    return { status: "forbidden", email };
  }
}

export async function hasAdminAccess() {
  const result = await getAdminAccessStatus();
  return result.status === "allowed";
}
