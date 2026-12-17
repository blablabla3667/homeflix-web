"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  EnvelopeSimple,
  Eye,
  EyeSlash,
  LockKey,
  Television,
  WarningCircle,
} from "@phosphor-icons/react";
import { getTvSupabaseBrowserClient } from "@/lib/supabase/browser";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { saveTvActivationCode } from "@/services/tv/tv-auth-service";

export function TvAuthLoginForm({ code }: { code: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const client = getTvSupabaseBrowserClient();
    if (!client || !isSupabaseConfigured()) {
      setError("Supabase chưa được cấu hình cho web.");
      return;
    }
    if (password.length < 8) {
      setError("Mật khẩu cần ít nhất 8 ký tự.");
      return;
    }

    setSubmitting(true);
    try {
      const { error: signInError } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) throw signInError;
      if (code) saveTvActivationCode(code);
      window.location.reload();
    } catch (reason) {
      setError(mapTvLoginError(reason instanceof Error ? reason.message : "Đăng nhập thất bại."));
      setSubmitting(false);
    }
  }

  return (
    <div className="hf-tv-login-form">
      <div className="hf-tv-login-form__device">
        <span>
          <Television size={17} weight="duotone" />{" "}
          {code ? (
            <>
              Mã đang chờ: <b>{code}</b>
            </>
          ) : (
            "Mã TV sẽ được giữ lại sau khi đăng nhập"
          )}
        </span>
      </div>

      {error ? (
        <div className="hf-alert hf-alert--error" role="alert" aria-live="polite" style={{ marginBottom: 14 }}>
          <WarningCircle size={17} />
          <span>{error}</span>
        </div>
      ) : null}

      <form onSubmit={submit}>
        <label className="hf-field">
          <span>Email tài khoản HomeFlix</span>
          <div className="hf-input-box">
            <EnvelopeSimple size={18} />
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="ten@email.com"
              autoComplete="email"
              required
            />
          </div>
        </label>

        <label className="hf-field">
          <span>Mật khẩu</span>
          <div className="hf-input-box">
            <LockKey size={18} />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Tối thiểu 8 ký tự"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              onClick={() => setShowPassword((value) => !value)}
            >
              {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </label>

        <button
          type="submit"
          className="hf-button hf-button--primary hf-button--full"
          disabled={submitting || !isSupabaseConfigured()}
        >
          {submitting ? "Đang xác thực..." : "Tiếp tục liên kết TV"}
          <ArrowRight size={16} weight="bold" />
        </button>
      </form>

      <div className="hf-tv-login-form__links">
        <Link href="/forgot-password">Quên mật khẩu?</Link>
        <span>
          Chưa có tài khoản? <Link href="/register?next=/tv/activate">Đăng ký</Link>
        </span>
      </div>

      <p className="hf-tv-login-form__note">
        Phiên TV tách biệt với phiên Admin. Mã TV được lưu cục bộ trên trình duyệt trong lúc đăng nhập.
      </p>
    </div>
  );
}

function mapTvLoginError(message: string) {
  const value = message.toLowerCase();
  if (value.includes("invalid login") || value.includes("invalid credentials")) return "Email hoặc mật khẩu không đúng.";
  if (value.includes("email not confirmed")) return "Vui lòng xác nhận email trước khi liên kết TV.";
  if (value.includes("rate limit")) return "Quá nhiều lần thử. Hãy chờ một chút rồi thử lại.";
  return message || "Không thể đăng nhập. Hãy thử lại.";
}
