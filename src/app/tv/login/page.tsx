import type { Metadata } from "next";
import { TvLoginPage } from "@/features/tv/tv-login-page";

export const metadata: Metadata = { title: "Đăng nhập trên TV" };

export default function TvLoginRoute() {
  return <TvLoginPage />;
}
