"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  EnvelopeSimple,
  Eye,
  EyeSlash,
  LockKey,
  ShieldCheck,
  SignOut,
  WarningCircle,
} from "@phosphor-icons/react";
import { getAdminSupabaseBrowserClient } from "@/lib/supabase/browser";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export function AdminLoginView({ mode, email = "" }: { mode: "login" | "forbidden"; email?: string }) {
  const [inputEmail, setInputEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const client = getAdminSupabaseBrowserClient();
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
      const { error: signInError } = await client.auth.signInWithPassword({
        email: inputEmail.trim(),
        password,
      });
      if (signInError) throw signInError;
      window.location.reload();
    } catch (reason) {
      setError(mapAdminAuthError(reason instanceof Error ? reason.message : "Đăng nhập Admin thất bại."));
      setSubmitting(false);
    }
  }

  async function signOutAdmin() {
    setSubmitting(true);
    await getAdminSupabaseBrowserClient()?.auth.signOut();
    window.location.reload();
  }

  return (
    <div className="admin-app-shell">
      <main className="admin-login-shell" id="main-content">
        <section className="admin-login-card" aria-labelledby="admin-login-title">
          <div className="admin-login-card__head">
            <span className="admin-login-icon">
              <ShieldCheck size={24} weight="duotone" />
            </span>
            <span className="hf-pill hf-pill--accent">Isolated Admin Session</span>
          </div>

          <p className="hf-kicker">
            <span className="hf-kicker__dot" /> HomeFlix Control Room
          </p>

          {mode === "forbidden" ? (
            <>
              <h1 id="admin-login-title">Không có quyền quản trị.</h1>
              <p>
                Tài khoản <strong>{email || "hiện tại"}</strong> chưa được cấp quyền admin trong Supabase (`ADMIN_EMAILS`, `ADMIN_USER_IDS` hoặc `app_metadata.role = admin`).
              </p>
              <button
                type="button"
                className="hf-button hf-button--primary hf-button--full"
                disabled={submitting}
                onClick={() => void signOutAdmin()}
              >
                <SignOut size={17} /> {submitting ? "Đang đăng xuất..." : "Đăng xuất phiên Admin & thử tài khoản khác"}
              </button>
            </>
          ) : (
            <>
              <h1 id="admin-login-title">Đăng nhập Quản trị viên.</h1>
              <p>
                Phiên đăng nhập này dùng cookie tách biệt hoàn toàn với tài khoản TV Auth.
              </p>

              {!isSupabaseConfigured() ? (
                <div className="hf-alert hf-alert--error">
                  <WarningCircle size={17} />
                  <span>Supabase chưa được cấu hình cho web.</span>
                </div>
              ) : null}

              {error ? (
                <div className="hf-alert hf-alert--error" role="alert" aria-live="polite">
                  <WarningCircle size={17} />
                  <span>{error}</span>
                </div>
              ) : null}

              <form className="admin-login-form" onSubmit={submit}>
                <label className="hf-field">
                  <span>Email Admin</span>
                  <div className="hf-input-box">
                    <EnvelopeSimple size={18} />
                    <input
                      type="email"
                      value={inputEmail}
                      onChange={(event) => setInputEmail(event.target.value)}
                      placeholder="admin@email.com"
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
                  {submitting ? "Đang xác thực..." : "Mở Control Room"}
                  <ArrowRight size={16} weight="bold" />
                </button>
              </form>
            </>
          )}

          <Link href="/" className="hf-inline-back">
            <ArrowLeft size={15} /> Về cổng HomeFlix
          </Link>
        </section>
      </main>
    </div>
  );
}

function mapAdminAuthError(message: string) {
  const value = message.toLowerCase();
  if (value.includes("invalid login") || value.includes("invalid credentials")) return "Email hoặc mật khẩu Admin không đúng.";
  if (value.includes("email not confirmed")) return "Tài khoản chưa xác nhận email.";
  if (value.includes("rate limit")) return "Quá nhiều lần thử. Hãy chờ một lát rồi thử lại.";
  return message || "Không thể đăng nhập Admin.";
}

