import type { Metadata } from "next";
import { AdminDashboard } from "@/features/admin/admin-dashboard";

export const metadata: Metadata = { title: "Lịch sử xem" };

export default function AdminHistoryPage() {
  return <AdminDashboard section="history" />;
}
