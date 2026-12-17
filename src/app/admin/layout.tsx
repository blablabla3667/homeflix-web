import type { Metadata } from "next";
import { AdminLoginView } from "@/features/admin/admin-login-view";
import { getAdminAccessStatus } from "@/services/supabase/admin-access";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const access = await getAdminAccessStatus();
  if (access.status === "unauthenticated") {
    return <AdminLoginView mode="login" />;
  }
  if (access.status === "forbidden") {
    return <AdminLoginView mode="forbidden" email={access.email} />;
  }
  return <div className="admin-app-shell">{children}</div>;
}
