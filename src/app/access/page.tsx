import Image from "next/image";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mở HomeFlix",
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";

export default async function AccessPage({ searchParams }: { searchParams?: Promise<{ error?: string }> }) {
  const params = searchParams ? await searchParams : {};
  const error = params.error === "config"
    ? "Trang chưa được cấu hình passcode trên server."
    : params.error === "invalid"
      ? "Passcode không đúng. Vui lòng thử lại."
      : "Nhập passcode để tiếp tục vào HomeFlix.";
  const hasError = params.error === "config" || params.error === "invalid";

  return (
    <main className="hf-access-page">
      <section className="hf-access-card" aria-labelledby="access-title">
        <div className="hf-access-card__brand">
          <span className="hf-access-card__mark"><Image src="/homeflix-logo.png" alt="" width={42} height={42} priority /></span>
          <span>Home<span>Flix</span></span>
        </div>
        <p className="hf-access-card__eyebrow">Private preview</p>
        <h1 id="access-title">Mở không gian xem phim.</h1>
        <p className="hf-access-card__copy">HomeFlix đang được bảo vệ. Nhập passcode hợp lệ để tiếp tục.</p>
        <form className="hf-access-form" action="/api/access" method="post">
          <label htmlFor="homeflix-passcode">Passcode</label>
          <input id="homeflix-passcode" name="passcode" type="password" placeholder="Nhập passcode" autoComplete="current-password" autoFocus required />
          <button type="submit" className="hf-button hf-button--primary">Mở HomeFlix</button>
        </form>
        <p className={`hf-access-card__status ${hasError ? "hf-access-card__status--error" : ""}`} role={hasError ? "alert" : "status"}>{error}</p>
      </section>
    </main>
  );
}
