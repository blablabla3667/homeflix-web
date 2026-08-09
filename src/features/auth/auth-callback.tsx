"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle, LockKey, WarningCircle } from "@phosphor-icons/react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export function AuthCallback() {
  const [status, setStatus] = useState<"loading" | "error" | "reset">("loading");
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function finishAuth() {
      const client = getSupabaseBrowserClient();
      if (!client || !isSupabaseConfigured()) {
        if (active) { setStatus("error"); setMessage("Supabase chưa được cấu hình cho web."); }
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const errorDescription = params.get("error_description");
      if (errorDescription) {
        if (active) { setStatus("error"); setMessage(safeDecode(errorDescription)); }
        return;
      }
      const code = params.get("code");
      if (code) {
        const { error } = await client.auth.exchangeCodeForSession(code);
        if (error) {
          if (active) { setStatus("error"); setMessage(error.message); }
          return;
        }
      } else {
        const { data, error } = await client.auth.getSession();
        if (error || !data.session) {
          if (active) { setStatus("error"); setMessage("Liên kết xác nhận đã hết hạn hoặc không còn hợp lệ."); }
          return;
        }
      }
      const isRecovery = params.get("type") === "recovery";
      if (isRecovery) {
        if (active) setStatus("reset");
        return;
      }
      window.location.assign("/profile");
    }
    void finishAuth();
    return () => { active = false; };
  }, []);

  async function updatePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8 || password !== confirmPassword) {
      setMessage(password.length < 8 ? "Mật khẩu cần ít nhất 8 ký tự." : "Mật khẩu xác nhận chưa khớp.");
      return;
    }
    const client = getSupabaseBrowserClient();
    if (!client) return;
    setSaving(true);
    setMessage("");
    const { error } = await client.auth.updateUser({ password });
    setSaving(false);
    if (error) { setMessage(error.message); return; }
    window.location.assign("/profile");
  }

  if (status === "loading") return <CallbackState title="Đang xác nhận tài khoản..." description="HomeFlix đang hoàn tất phiên Supabase của bạn." />;
  if (status === "error") return <CallbackState title="Không thể xác nhận." description={message} error />;
  return <section className="auth-card auth-card--compact"><div className="auth-card__heading"><p className="eyebrow">Đổi mật khẩu</p><h1>Tạo mật khẩu mới.</h1><p>Chọn mật khẩu mới cho tài khoản HomeFlix.</p></div>{message ? <div className="auth-notice auth-notice--warning"><WarningCircle size={18} /> <span>{message}</span></div> : null}<form className="auth-form" onSubmit={updatePassword}><label><span>Mật khẩu mới</span><div className="auth-input"><LockKey size={18} /><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" required /></div></label><label><span>Xác nhận mật khẩu</span><div className="auth-input"><LockKey size={18} /><input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" required /></div></label><button className="button button--primary auth-submit" type="submit" disabled={saving}>{saving ? "Đang lưu..." : "Lưu mật khẩu"}<ArrowRight size={16} weight="bold" /></button></form></section>;
}

function safeDecode(value: string) {
  try { return decodeURIComponent(value.replace(/\+/g, " ")); } catch { return value; }
}

function CallbackState({ title, description, error = false }: { title: string; description: string; error?: boolean }) {
  return <section className="auth-card auth-card--compact callback-state"><div className={error ? "callback-state__icon callback-state__icon--error" : "callback-state__icon"}>{error ? <WarningCircle size={25} /> : <CheckCircle size={25} />}</div><p className="eyebrow">{error ? "Auth callback" : "HomeFlix"}</p><h1>{title}</h1><p>{description}</p><Link href={error ? "/login" : "/profile"} className="button button--primary">{error ? "Quay lại đăng nhập" : "Mở hồ sơ"}<ArrowRight size={16} /></Link></section>;
}
