import type { Metadata } from "next";
import { AuthForm } from "@/features/auth/auth-form";
import { AuthLayout } from "@/features/auth/auth-layout";

export const metadata: Metadata = { title: "Đăng nhập" };

export default function LoginPage() {
  return <AuthLayout><AuthForm mode="login" /></AuthLayout>;
}
