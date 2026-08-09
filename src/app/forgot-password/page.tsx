import type { Metadata } from "next";
import { AuthForm } from "@/features/auth/auth-form";
import { AuthLayout } from "@/features/auth/auth-layout";

export const metadata: Metadata = { title: "Lấy lại mật khẩu" };

export default function ForgotPasswordPage() {
  return <AuthLayout><AuthForm mode="forgot" /></AuthLayout>;
}
