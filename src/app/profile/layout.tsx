import { requireSupabaseUser } from "@/lib/supabase/server";

export default async function ProfileLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requireSupabaseUser("/profile");
  return children;
}
