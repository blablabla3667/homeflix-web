import { Suspense } from "react";
import type { Metadata } from "next";
import { ProfileDashboard } from "@/features/profile/profile-dashboard";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Hồ sơ của tôi" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="app-shell" aria-busy="true" />}>
      <div className="app-shell"><SiteHeader /><main className="hf-profile-page"><ProfileDashboard /></main></div>
    </Suspense>
  );
}
