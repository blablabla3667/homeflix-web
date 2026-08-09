import { AuthCallback } from "@/features/auth/auth-callback";
import { AuthLayout } from "@/features/auth/auth-layout";
import { Suspense } from "react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Xác nhận tài khoản" };

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<div className="app-shell" aria-busy="true" />}>
      <AuthLayout><AuthCallback /></AuthLayout>
    </Suspense>
  );
}
