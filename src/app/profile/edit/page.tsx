import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { ProfileEditForm } from "@/features/profile/profile-edit-form";

export const metadata: Metadata = { title: "Chỉnh sửa hồ sơ" };

export default function ProfileEditPage() {
  return <Suspense fallback={<div className="app-shell" aria-busy="true" />}><div className="app-shell"><SiteHeader /><main className="hf-profile-page hf-profile-edit-page"><ProfileEditForm /></main></div></Suspense>;
}
