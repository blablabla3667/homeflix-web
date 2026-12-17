import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Key, LockKey, ShieldCheck } from "@phosphor-icons/react/dist/ssr";

export const metadata: Metadata = {
  title: "Mở khóa Admin",
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";

export default async function AccessPage({ searchParams }: { searchParams?: Promise<{ error?: string }> }) {
  const params = searchParams ? await searchParams : {};
  const error = params.error === "config"
    ? "Trang chưa được cấu hình HOMEFLIX_ACCESS_CODE trên server."
    : params.error === "invalid"
      ? "Access key không đúng. Vui lòng kiểm tra và thử lại."
      : "Nhập access key để mở khóa khu vực quản trị HomeFlix.";
  const hasError = params.error === "config" || params.error === "invalid";

  return (
    <main className="hf-access-page">
      <section className="hf-access-card" aria-labelledby="access-title">
        <div className="hf-access-card__top">
          <div className="hf-brand-lockup">
            <span className="hf-brand-lockup__mark">
              <Image src="/homeflix-logo.png" alt="" width={36} height={36} priority />
            </span>
            <span className="hf-brand-lockup__word">
              Home<span>Flix</span>
            </span>
          </div>
          <span className="hf-pill hf-pill--accent">
            <ShieldCheck size={14} weight="bold" />
            Access Gate
          </span>
        </div>

        <p className="hf-kicker">
          <span className="hf-kicker__dot" /> Lớp bảo vệ 1 / 2
        </p>
        <h1 id="access-title">Mở khóa Control Room.</h1>
        <p className="hf-access-card__copy">
          Xác thực access key trước khi vào phiên đăng nhập tài khoản quản trị.
        </p>

        <form className="hf-access-form" action="/api/access" method="post">
          <label htmlFor="homeflix-passcode">
            <span>Access Key</span>
            <div className="hf-input-box">
              <Key size={18} />
              <input
                id="homeflix-passcode"
                name="passcode"
                type="password"
                placeholder="Nhập access key"
                autoComplete="current-password"
                autoFocus
                required
              />
            </div>
          </label>
          <button type="submit" className="hf-button hf-button--primary hf-button--full">
            <LockKey size={17} weight="bold" />
            Xác nhận Access Key
          </button>
        </form>

        <p
          className={`hf-access-card__status ${hasError ? "hf-access-card__status--error" : ""}`}
          role={hasError ? "alert" : "status"}
        >
          {error}
        </p>

        <Link href="/" className="hf-inline-back">
          <ArrowLeft size={15} /> Quay về cổng TV Auth
        </Link>
      </section>
    </main>
  );
}
