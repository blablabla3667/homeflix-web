import type { User } from "@supabase/supabase-js";
import { getScopedSupabaseBrowserClient, type AuthScope } from "@/lib/supabase/browser";

export interface HomeFlixUser {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string;
  tier: string;
  createdAt: string;
  emailConfirmedAt: string | null;
}

export function mapSupabaseUser(user: User): HomeFlixUser {
  const metadata = user.user_metadata ?? {};
  return {
    id: user.id,
    email: user.email ?? "",
    displayName: typeof metadata.display_name === "string" && metadata.display_name.trim() ? metadata.display_name : "Người dùng",
    avatarUrl: typeof metadata.avatar_url === "string" ? metadata.avatar_url : "",
    tier: typeof metadata.tier === "string" && metadata.tier.trim() ? metadata.tier : "free",
    createdAt: user.created_at,
    emailConfirmedAt: user.email_confirmed_at ?? null,
  };
}

export async function getCurrentHomeFlixUser(scope: AuthScope = "tv") {
  const client = getScopedSupabaseBrowserClient(scope);
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user ? mapSupabaseUser(data.user) : null;
}
