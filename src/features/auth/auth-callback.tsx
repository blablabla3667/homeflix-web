"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle, CircleNotch, LockKey, WarningCircle } from "@phosphor-icons/react";
import { getTvSupabaseBrowserClient } from "@/lib/supabase/browser";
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
      const client = getTvSupabaseBrowserClient();
      if (!client || !isSupabaseConfigured()) {
        if (active) {
          setStatus("error");
          setMessage("Supabase chưa được cấu hình cho web.");
        }
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const errorDescription = params.get("error_description");
      if (errorDescription) {
        if (active) {
          setStatus("error");
          setMessage(safeDecode(errorDescription));
        }
        return;
      }
      const code = params.get("code");
      if (code) {
        const { error } = await client.auth.exchangeCodeForSession(code);
        if (error) {
          if (active) {
            setStatus("error");
            setMessage(error.message);
          }
          return;
        }
      } else {
        const { data, error } = await client.auth.getSession();
        if (error || !data.session) {
          if (active) {
            setStatus("error");
            setMessage("Liên kết xác nhận đã hết hạn hoặc không còn hợp lệ.");
          }
          return;
        }
      }
      const isRecovery = params.get("type") === "recovery";
      if (isRecovery) {
        if (active) setStatus("reset");
        return;
      }
      window.location.assign("/");
    }
    void finishAuth();
    return () => {
      active = false;
    };
  }, []);

  async function updatePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8 || password !== confirmPassword) {
      setMessage(password.length < 8 ? "Mật khẩu cần ít nhất 8 ký tự." : "Mật khẩu xác nhận chưa khớp.");
      return;
    }
    const client = getTvSupabaseBrowserClient();
    if (!client) return;
    setSaving(true);
    setMessage("");
    const { error } = await client.auth.updateUser({ password });
    setSaving(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    window.location.assign("/tv/activate");
  }

  if (status === "loading") {
    return (
      <CallbackState
        title="Đang xác nhận tài khoản..."
        description="HomeFlix đang hoàn tất phiên Supabase của bạn."
        loading
      />
    );
  }
  if (status === "error") {
    return <CallbackState title="Không thể xác nhận." description={message} error />;
  }

  return (
    <section className="hf-auth-card">
      <div className="hf-auth-card__heading">
        <p className="hf-kicker">
          <span className="hf-kicker__dot" /> Đổi mật khẩu
        </p>
        <h2>Tạo mật khẩu mới.</h2>
        <p>Chọn mật khẩu mới cho tài khoản HomeFlix của bạn.</p>
      </div>
      {message ? (
        <div className="hf-alert hf-alert--error">
          <WarningCircle size={18} /> <span>{message}</span>
        </div>
      ) : null}
      <form className="hf-auth-form" onSubmit={updatePassword}>
        <label className="hf-field">
          <span>Mật khẩu mới</span>
          <div className="hf-input-box">
            <LockKey size={18} />
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              placeholder="Tối thiểu 8 ký tự"
              required
            />
          </div>
        </label>
        <label className="hf-field">
          <span>Xác nhận mật khẩu</span>
          <div className="hf-input-box">
            <LockKey size={18} />
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu"
              required
            />
          </div>
        </label>
        <button className="hf-button hf-button--primary hf-button--full" type="submit" disabled={saving}>
          {saving ? "Đang lưu..." : "Lưu mật khẩu"}
          <ArrowRight size={16} weight="bold" />
        </button>
      </form>
    </section>
  );
}

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

function CallbackState({
  title,
  description,
  error = false,
  loading = false,
}: {
  title: string;
  description: string;
  error?: boolean;
  loading?: boolean;
}) {
  return (
    <section className="hf-auth-card hf-callback-state">
      <div className={`hf-callback-state__icon ${error ? "hf-callback-state__icon--error" : ""}`}>
        {loading ? (
          <CircleNotch size={25} className="spin" />
        ) : error ? (
          <WarningCircle size={25} />
        ) : (
          <CheckCircle size={25} />
        )}
      </div>
      <p className="hf-kicker">
        <span className="hf-kicker__dot" /> {error ? "Auth callback" : "HomeFlix"}
      </p>
      <h2>{title}</h2>
      <p style={{ color: "var(--hf-color-text-secondary)", margin: 0, fontSize: 14 }}>{description}</p>
      {!loading ? (
        <Link href={error ? "/login" : "/"} className="hf-button hf-button--primary">
          {error ? "Quay lại đăng nhập" : "Về cổng chính"}
          <ArrowRight size={16} />
        </Link>
      ) : null}
    </section>
  );
}
