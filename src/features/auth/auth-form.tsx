"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle, EnvelopeSimple, Eye, EyeSlash, LockKey, UserCircle, WarningCircle } from "@phosphor-icons/react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { readTvActivationCode } from "@/services/tv/tv-auth-service";

type AuthMode = "login" | "register" | "forgot";

export function AuthForm({ mode }: { mode: AuthMode }) {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const isRegister = mode === "register";
  const isForgot = mode === "forgot";

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (new URLSearchParams(window.location.search).get("reason") === "auth-required") setMessage({ type: "error", text: "Phiên đăng nhập đã hết hạn hoặc cần đăng nhập để mở trang này." });
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    const client = getSupabaseBrowserClient();
    if (!client) {
      setMessage({ type: "error", text: "Supabase chưa được cấu hình cho web." });
      return;
    }

    if (isRegister && displayName.trim().length < 2) {
      setMessage({ type: "error", text: "Tên hiển thị cần ít nhất 2 ký tự." });
      return;
    }
    if (!isForgot && password.length < 8) {
      setMessage({ type: "error", text: "Mật khẩu cần ít nhất 8 ký tự." });
      return;
    }

    setLoading(true);
    try {
      if (isForgot) {
        const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/auth/callback?type=recovery` });
        if (error) throw error;
        setMessage({ type: "success", text: "Đã gửi email đặt lại mật khẩu. Hãy kiểm tra hộp thư." });
        return;
      }

      if (isRegister) {
        const { data, error } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback`, data: { display_name: displayName.trim(), tier: "free" } },
        });
        if (error) throw error;
        if (data.session) {
          window.location.assign("/profile");
        } else {
          setMessage({ type: "success", text: "Đăng ký thành công. Hãy kiểm tra email để xác nhận tài khoản." });
        }
        return;
      }

      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      const next = getSafeNext();
      window.location.assign(next);
    } catch (error) {
      setMessage({ type: "error", text: mapAuthError(error instanceof Error ? error.message : "Đăng nhập thất bại.") });
    } finally {
      setLoading(false);
    }
  }

  return <section className="hf-auth-card">
    <div className="auth-card__heading"><p className="eyebrow">{isForgot ? "Khôi phục" : "Tài khoản"}</p><h1>{isForgot ? "Lấy lại quyền truy cập." : isRegister ? "Tạo tài khoản HomeFlix." : "Đăng nhập để giữ mạch xem."}</h1><p>{isForgot ? "Nhập email đã đăng ký, chúng tôi sẽ gửi link đặt lại mật khẩu." : isRegister ? "Lịch sử xem và yêu thích sẽ đồng bộ cùng app." : "Dùng đúng tài khoản đang có trên app HomeFlix."}</p></div>
    {!isSupabaseConfigured() ? <div className="auth-notice auth-notice--warning"><WarningCircle size={18} /> Thiếu biến môi trường Supabase cho web.</div> : null}
    {message ? <div role="status" aria-live="polite" className={message.type === "error" ? "auth-notice auth-notice--warning" : "auth-notice auth-notice--success"}>{message.type === "error" ? <WarningCircle size={18} /> : <CheckCircle size={18} />}<span>{message.text}</span></div> : null}
    <form className="auth-form" onSubmit={submit}>
      {isRegister ? <label><span>Tên hiển thị</span><div className="auth-input"><UserCircle size={18} /><input value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Nguyễn Văn A" autoComplete="name" required /></div></label> : null}
      <label><span>Email</span><div className="auth-input"><EnvelopeSimple size={18} /><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="ten@email.com" autoComplete="email" required /></div></label>
      {!isForgot ? <label><span>Mật khẩu</span><div className="auth-input"><LockKey size={18} /><input type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Tối thiểu 8 ký tự" autoComplete={isRegister ? "new-password" : "current-password"} required /><button type="button" aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}</button></div></label> : null}
      <button className="hf-button hf-button--primary auth-submit" disabled={loading || !isSupabaseConfigured()} type="submit">{loading ? "Đang xử lý..." : isForgot ? "Gửi email đặt lại" : isRegister ? "Tạo tài khoản" : "Đăng nhập"}<ArrowRight size={16} weight="bold" /></button>
    </form>
    <div className="auth-card__footer">{isForgot ? <Link href="/login">Quay lại đăng nhập</Link> : isRegister ? <span>Đã có tài khoản? <Link href="/login">Đăng nhập</Link></span> : <><Link href="/forgot-password">Quên mật khẩu?</Link><span>Chưa có tài khoản? <Link href="/register">Đăng ký</Link></span></>}</div>
  </section>;
}

function getSafeNext() {
  const value = new URLSearchParams(window.location.search).get("next");
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/profile";
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin) return "/profile";
    if ((url.pathname === "/tv/activate" || url.pathname === "/tv-auth") && !url.searchParams.get("code")) {
      const activationCode = readTvActivationCode();
      if (activationCode) url.searchParams.set("code", activationCode);
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/profile";
  }
}

function mapAuthError(message: string) {
  const value = message.toLowerCase();
  if (value.includes("invalid login") || value.includes("invalid credentials")) return "Email hoặc mật khẩu không đúng.";
  if (value.includes("email not confirmed")) return "Vui lòng xác nhận email trước khi đăng nhập.";
  if (value.includes("already registered") || value.includes("already exists")) return "Email này đã được đăng ký.";
  if (value.includes("weak password")) return "Mật khẩu quá yếu.";
  if (value.includes("rate limit")) return "Quá nhiều yêu cầu. Hãy thử lại sau.";
  return message || "Đã có lỗi xảy ra. Vui lòng thử lại.";
}
