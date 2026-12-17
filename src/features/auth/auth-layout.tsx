import { Suspense } from "react";
import { PortalHeader } from "@/components/portal-header";

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="hf-auth-shell">
      <Suspense fallback={<div style={{ height: 70 }} aria-busy="true" />}>
        <PortalHeader />
      </Suspense>
      <main className="hf-auth-page" id="main-content">
        <aside className="hf-auth-intro">
          <p className="hf-kicker">
            <span className="hf-kicker__dot" /> HomeFlix Account
          </p>
          <h1>Một tài khoản cho thiết bị TV & Mobile.</h1>
          <p>
            Đăng nhập, tạo tài khoản mới hoặc khôi phục mật khẩu để sử dụng tính năng ghép nối QR và đồng bộ trên ứng dụng HomeFlix.
          </p>
        </aside>
        <div>{children}</div>
      </main>
    </div>
  );
}
