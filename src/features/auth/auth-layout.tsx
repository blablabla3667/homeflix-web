import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="hf-auth-shell"><Suspense fallback={<div className="hf-auth-header-placeholder" aria-busy="true" />}><SiteHeader /></Suspense><main className="hf-auth-page"><aside className="hf-auth-intro"><div className="hf-auth-intro__mark"><Image src="/homeflix-logo.png" alt="" width={48} height={48} priority /></div><Link href="/" className="hf-auth-brand">Home<span>Flix</span></Link><h1>Xem tiếp câu chuyện của bạn.</h1><p>Lịch sử xem và danh sách yêu thích được đồng bộ giữa web và app.</p><div className="hf-auth-intro__line" aria-hidden="true" /><span className="hf-auth-intro__note">Một tài khoản cho cả thư viện</span></aside><div className="hf-auth-form-shell">{children}</div></main></div>;
}
