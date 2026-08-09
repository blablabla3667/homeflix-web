import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasAdminAccess } from "@/services/supabase/admin-access";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  if (!await hasAdminAccess()) notFound();
  return <div className="admin-app-shell">{children}</div>;
}
