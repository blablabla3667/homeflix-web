"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle, CircleNotch, Key, SignIn, Television, WarningCircle } from "@phosphor-icons/react";
import { usePathname, useSearchParams } from "next/navigation";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { clearTvActivationCode, finishTvSession, normalizeTvCode, pollTvSession, readTvActivationCode, saveTvActivationCode } from "@/services/tv/tv-auth-service";

type TvCodeStatus = "idle" | "checking" | "valid" | "invalid" | "expired" | "used" | "error";

export function TvActivatePage() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { user, loading: authLoading } = useAuthUser();
  const [code, setCode] = useState(() => normalizeTvCode(searchParams.get("code") || ""));
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [codeStatus, setCodeStatus] = useState<TvCodeStatus>("idle");

  useEffect(() => {
    const queryCode = normalizeTvCode(searchParams.get("code") || "");
    const nextCode = queryCode || readTvActivationCode();
    const timer = window.setTimeout(() => {
      setCode(nextCode);
      if (nextCode) saveTvActivationCode(nextCode);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [searchParams]);

  useEffect(() => {
    if (code) saveTvActivationCode(code);
  }, [code]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!user || code.length !== 6 || success) {
        setCodeStatus("idle");
        return;
      }
      setCodeStatus("checking");
      void pollTvSession(code).then((result) => {
        if (!active) return;
        const nextStatus: TvCodeStatus = result.status === "pending" ? "valid" : result.status === "authenticated" ? "used" : result.status;
        setCodeStatus(nextStatus);
        if (nextStatus === "valid") setError("");
      }).catch((reason: unknown) => {
        if (!active) return;
        setCodeStatus("error");
        setError(reason instanceof Error ? reason.message : "Không thể kiểm tra mã TV.");
      });
    }, 320);
    return () => { active = false; window.clearTimeout(timer); };
  }, [code, success, user]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || code.length !== 6) return;
    if (codeStatus === "invalid") { setError("Mã TV không đúng."); return; }
    if (codeStatus === "expired") { setError("Mã TV đã hết hạn."); return; }
    if (codeStatus === "used") { setError("Mã TV đã được sử dụng."); return; }
    setSubmitting(true);
    setError("");
    try {
      await finishTvSession(code);
      clearTvActivationCode();
      setSuccess(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Mã TV không hợp lệ hoặc đã hết hạn.");
    } finally {
      setSubmitting(false);
    }
  }

  const activationTarget = code ? `${pathname}?code=${encodeURIComponent(code)}` : pathname;
  const loginHref = `/login?next=${encodeURIComponent(activationTarget)}`;

  return <main className="hf-tv-auth-page hf-tv-auth-page--activate">
    <div className="hf-tv-auth-brand"><Link href="/" aria-label="HomeFlix trang chủ"><span className="hf-tv-auth-brand__mark"><Image src="/homeflix-logo.png" alt="" width={32} height={32} priority /></span><span className="hf-tv-auth-brand__word">Home<span>Flix</span></span></Link><small>TV ACTIVATION</small></div>
    <section className="hf-tv-auth-card">
      <div className={`hf-tv-auth-card__icon ${success ? "hf-tv-auth-card__icon--success" : ""}`}>{success ? <CheckCircle size={34} /> : <Key size={34} />}</div>
      <p className="hf-kicker"><span className="hf-kicker__dot" /> Kích hoạt thiết bị</p>
      <h1>{success ? "TV đã được xác nhận." : "Kết nối tài khoản với TV."}</h1>
      <p className="hf-tv-auth-card__intro">{success ? "Quay lại màn hình TV để tiếp tục xem bằng tài khoản HomeFlix của bạn." : "Đăng nhập trên điện thoại hoặc máy tính này, sau đó nhập mã đang hiển thị trên TV."}</p>
      {success ? <div className="hf-tv-auth-success"><CheckCircle size={21} /><span>Thiết bị đã được cấp phiên đăng nhập.</span></div> : authLoading ? <div className="hf-tv-auth-state"><Television size={28} className="animate-spin" /><span>Đang kiểm tra tài khoản...</span></div> : <form className="hf-tv-activate-form" onSubmit={submit}>{user ? <div className="hf-tv-auth-user"><span>{(user.displayName || user.email).slice(0, 1).toUpperCase()}</span><div><small>Đang đăng nhập với</small><strong>{user.email}</strong></div></div> : <div className="hf-tv-auth-login"><WarningCircle size={18} /><span>Bạn cần đăng nhập trước khi xác nhận.</span><Link href={loginHref}><SignIn size={15} /> Đăng nhập</Link></div>}<label><span>Mã từ TV</span><div><Key size={19} /><input value={code} onChange={(event) => { const nextCode = normalizeTvCode(event.target.value); setCode(nextCode); saveTvActivationCode(nextCode); setCodeStatus("idle"); setError(""); }} placeholder="ABC123" maxLength={6} autoComplete="one-time-code" disabled={!user} /></div></label>{codeStatus === "checking" ? <p className="hf-tv-auth-code-status hf-tv-auth-code-status--checking" role="status"><CircleNotch size={14} className="animate-spin" /> Đang kiểm tra mã...</p> : codeStatus === "valid" ? <p className="hf-tv-auth-code-status hf-tv-auth-code-status--valid" role="status"><CheckCircle size={14} /> Mã hợp lệ, có thể xác nhận.</p> : codeStatus === "invalid" ? <p className="hf-tv-auth-code-status hf-tv-auth-code-status--invalid" role="alert"><WarningCircle size={14} /> Mã TV không đúng.</p> : codeStatus === "expired" ? <p className="hf-tv-auth-code-status hf-tv-auth-code-status--expired" role="alert"><WarningCircle size={14} /> Mã TV đã hết hạn.</p> : codeStatus === "used" ? <p className="hf-tv-auth-code-status hf-tv-auth-code-status--expired" role="alert"><WarningCircle size={14} /> Mã TV đã được sử dụng.</p> : null}{error ? <p className="hf-tv-auth-inline-error" role="alert"><WarningCircle size={15} /> {error}</p> : null}<button type="submit" className="hf-button hf-button--primary" disabled={!user || code.length !== 6 || submitting || codeStatus === "checking" || codeStatus === "invalid" || codeStatus === "expired" || codeStatus === "used"}>{submitting ? "Đang xác nhận..." : "Xác nhận đăng nhập TV"}</button></form>}
    </section>
  </main>;
}
