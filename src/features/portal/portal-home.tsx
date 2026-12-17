"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Key, LockKey, QrCode, SignIn, Television, UserPlus } from "@phosphor-icons/react";
import { PortalHeader } from "@/components/portal-header";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { normalizeTvCode } from "@/services/tv/tv-auth-service";

export function PortalHome({ supabaseReady }: { supabaseReady: boolean }) {
  const router = useRouter();
  const { user } = useAuthUser("tv");
  const [code, setCode] = useState("");

  function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeTvCode(code);
    if (normalized.length === 6) {
      router.push(`/tv/activate?code=${encodeURIComponent(normalized)}`);
      return;
    }
    router.push("/tv/activate");
  }

  return (
    <div className="hf-portal-shell">
      <PortalHeader />
      <main className="hf-portal-main" id="main-content">
        <section className="hf-portal-hero">
          <p className="hf-kicker">
            <span className="hf-kicker__dot" /> HomeFlix Companion Web
          </p>
          <h1>Kết nối TV và quản lý tài khoản HomeFlix.</h1>
          <p>
            Nhập mã ghép nối 6 ký tự hiển thị trên TV, quét QR đăng nhập nhanh hoặc quản lý tài khoản dùng chung với ứng dụng TV & Mobile.
          </p>
        </section>

        <section className="hf-portal-grid" aria-label="Tác vụ chính">
          <article className="hf-portal-card hf-portal-card--featured">
            <div className="hf-portal-card__copy">
              <div className="hf-portal-card__head">
                <span className="hf-portal-card__icon">
                  <Television size={24} weight="duotone" />
                </span>
                <span className="hf-pill hf-pill--accent">TV Auth</span>
              </div>
              <h2>Kích hoạt thiết bị TV</h2>
              <p>
                Nhập trực tiếp mã 6 ký tự đang hiển thị trên TV hoặc mở màn hình QR để ghép nối nhanh tài khoản.
              </p>
            </div>

            <form className="hf-portal-quick-code" onSubmit={submitCode}>
              <div className="hf-input-box">
                <Key size={18} />
                <input
                  value={code}
                  onChange={(event) => setCode(normalizeTvCode(event.target.value))}
                  placeholder="ABC123"
                  maxLength={6}
                  aria-label="Mã kích hoạt TV 6 ký tự"
                  autoComplete="one-time-code"
                />
              </div>
              <button type="submit" className="hf-button hf-button--primary">
                {code.length === 6 ? "Tiếp tục với mã" : "Mở kích hoạt"}
                <ArrowRight size={16} weight="bold" />
              </button>
            </form>

            <div className="hf-portal-actions">
              <Link href="/tv/activate" className="hf-button hf-button--quiet">
                <Key size={16} /> Trang kích hoạt TV
              </Link>
              <Link href="/tv/login" className="hf-button hf-button--quiet">
                <QrCode size={16} /> Tạo QR ghép nối TV
              </Link>
            </div>
          </article>

          <article className="hf-portal-card">
            <div className="hf-portal-card__copy">
              <div className="hf-portal-card__head">
                <span className="hf-portal-card__icon">
                  <LockKey size={24} weight="duotone" />
                </span>
                <span className={`hf-pill ${user ? "hf-pill--success" : ""}`}>
                  {user ? "Đã đăng nhập" : "Tài khoản"}
                </span>
              </div>
              <h2>Tài khoản HomeFlix</h2>
              <p>
                {user
                  ? `Đang đăng nhập với ${user.email}. Bạn có thể xác nhận mã TV ngay mà không cần nhập lại mật khẩu.`
                  : "Đăng nhập, tạo tài khoản mới hoặc khôi phục mật khẩu trước khi liên kết với thiết bị TV."}
              </p>
            </div>

            <div className="hf-portal-links">
              <Link href="/login" className="hf-portal-link-row">
                <span><SignIn size={17} /> Đăng nhập tài khoản</span>
                <ArrowRight size={15} />
              </Link>
              <Link href="/register" className="hf-portal-link-row">
                <span><UserPlus size={17} /> Đăng ký tài khoản mới</span>
                <ArrowRight size={15} />
              </Link>
              <Link href="/forgot-password" className="hf-portal-link-row">
                <span><Key size={17} /> Quên mật khẩu</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </article>
        </section>

        <footer className="hf-portal-footer">
          <span>© {new Date().getFullYear()} HomeFlix · TV Auth & Management Portal</span>
          <span className={`hf-pill ${supabaseReady ? "hf-pill--success" : "hf-badge--warning"}`}>
            {supabaseReady ? "Supabase sẵn sàng" : "Chưa cấu hình Supabase"}
          </span>
        </footer>
      </main>
    </div>
  );
}

