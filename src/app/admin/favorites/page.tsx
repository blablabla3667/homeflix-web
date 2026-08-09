import type { Metadata } from "next";
import { AdminDashboard } from "@/features/admin/admin-dashboard";

export const metadata: Metadata = { title: "Yêu thích" };

export default function AdminFavoritesPage() {
  return <AdminDashboard section="favorites" />;
}
