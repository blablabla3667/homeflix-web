import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SettingsPage as SettingsView } from "@/features/settings/settings-page";

export const metadata: Metadata = { title: "Cài đặt" };

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="app-shell" aria-busy="true" />}>
      <div className="app-shell"><SiteHeader /><SettingsView /></div>
    </Suspense>
  );
}
