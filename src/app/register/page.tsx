import type { Metadata } from "next";
import { AuthForm } from "@/features/auth/auth-form";
import { AuthLayout } from "@/features/auth/auth-layout";

export const metadata: Metadata = { title: "Tạo tài khoản" };

export default function RegisterPage() {
  return <AuthLayout><AuthForm mode="register" /></AuthLayout>;
}
