import { requireSupabaseUser } from "@/lib/supabase/server";

export default async function SettingsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requireSupabaseUser("/settings");
  return children;
}
