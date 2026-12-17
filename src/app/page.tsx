import type { Metadata } from "next";
import { PortalHome } from "@/features/portal/portal-home";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Cổng xác thực TV",
};

export default function HomePage() {
  return <PortalHome supabaseReady={isSupabaseConfigured()} />;
}
