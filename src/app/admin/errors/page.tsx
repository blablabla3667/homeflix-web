import type { Metadata } from "next";
import { AdminDashboard } from "@/features/admin/admin-dashboard";

export const metadata: Metadata = { title: "Lỗi hệ thống" };

export default function AdminErrorsPage() {
  return <AdminDashboard section="errors" />;
}
