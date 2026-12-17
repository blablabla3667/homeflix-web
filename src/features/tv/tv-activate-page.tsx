"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle,
  CircleNotch,
  Key,
  SignOut,
  Television,
  WarningCircle,
} from "@phosphor-icons/react";
import { useSearchParams } from "next/navigation";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { TvAuthLoginForm } from "@/features/tv/tv-auth-login-form";
import {
  clearTvActivationCode,
  finishTvSession,
  normalizeTvCode,
  pollTvSession,
  readTvActivationCode,
  saveTvActivationCode,
  signOutTvUser,
} from "@/services/tv/tv-auth-service";

type TvCodeStatus = "idle" | "checking" | "valid" | "invalid" | "expired" | "used" | "error";

export function TvActivatePage() {
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuthUser("tv");
  const [code, setCode] = useState(() => normalizeTvCode(searchParams.get("code") || ""));
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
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
      void pollTvSession(code)
        .then((result) => {
          if (!active) return;
          const nextStatus: TvCodeStatus =
            result.status === "pending" ? "valid" : result.status === "authenticated" ? "used" : result.status;
          setCodeStatus(nextStatus);
          if (nextStatus === "valid") setError("");
        })
        .catch((reason: unknown) => {
          if (!active) return;
          setCodeStatus("error");
          setError(reason instanceof Error ? reason.message : "Không thể kiểm tra mã TV.");
        });
    }, 320);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [code, success, user]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || code.length !== 6) return;
    if (codeStatus === "invalid") {
      setError("Mã TV không đúng.");
      return;
    }
    if (codeStatus === "expired") {
      setError("Mã TV đã hết hạn.");
      return;
    }
    if (codeStatus === "used") {
      setError("Mã TV đã được sử dụng.");
      return;
    }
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

  async function handleSwitchAccount() {
    setSigningOut(true);
    setError("");
    try {
      await signOutTvUser();
    } finally {
      setSigningOut(false);
    }
  }

  function resetForAnotherTv() {
    clearTvActivationCode();
    setCode("");
    setCodeStatus("idle");
    setError("");
    setSuccess(false);
  }

  const stepOneClass = success || user ? "hf-tv-step hf-tv-step--done" : "hf-tv-step hf-tv-step--active";
  const stepTwoClass = success ? "hf-tv-step hf-tv-step--done" : user ? "hf-tv-step hf-tv-step--active" : "hf-tv-step";

  return (
    <main className="hf-tv-auth-page hf-tv-auth-page--activate" id="main-content">
      <div className="hf-tv-auth-brand">
        <Link href="/" className="hf-brand-lockup" aria-label="HomeFlix trang chủ">
          <span className="hf-brand-lockup__mark">
            <Image src="/homeflix-logo.png" alt="" width={36} height={36} priority />
          </span>
          <span className="hf-brand-lockup__word">
            Home<span>Flix</span>
          </span>
        </Link>
        <small>TV ACTIVATION</small>
      </div>

      <section className="hf-tv-auth-card">
        <div className="hf-tv-stepper" aria-label="Các bước ghép nối TV">
          <div className={stepOneClass}>
            <span className="hf-tv-step__num">{user || success ? <Check size={12} weight="bold" /> : "1"}</span>
            <span>Xác thực tài khoản</span>
          </div>
          <div className={stepTwoClass}>
            <span className="hf-tv-step__num">{success ? <Check size={12} weight="bold" /> : "2"}</span>
            <span>Xác nhận mã TV</span>
          </div>
        </div>

        <div className="hf-tv-auth-card__head">
          <p className="hf-kicker">
            <span className="hf-kicker__dot" /> {success ? "Hoàn tất liên kết" : "Kích hoạt thiết bị"}
          </p>
          <h1>{success ? "TV đã được xác nhận." : "Kết nối tài khoản với TV."}</h1>
          <p className="hf-tv-auth-card__intro">
            {success
              ? "Quay lại màn hình TV để tiếp tục sử dụng tài khoản HomeFlix của bạn."
              : "Đăng nhập tài khoản HomeFlix trên thiết bị này, sau đó nhập mã 6 ký tự đang hiển thị trên TV."}
          </p>
        </div>

        {success ? (
          <div className="hf-tv-activate-form">
            <div className="hf-tv-auth-success">
              <CheckCircle size={22} weight="fill" />
              <span>Thiết bị TV đã được cấp phiên đăng nhập thành công.</span>
            </div>
            <div className="hf-tv-pairing-actions">
              <button type="button" className="hf-button hf-button--primary" onClick={resetForAnotherTv}>
                <Television size={17} /> Kích hoạt TV khác
              </button>
              <Link href="/" className="hf-button hf-button--quiet">
                <ArrowLeft size={16} /> Về cổng chính
              </Link>
            </div>
          </div>
        ) : authLoading ? (
          <div className="hf-tv-auth-state hf-tv-auth-state--column">
            <CircleNotch size={28} className="spin" />
            <span>Đang kiểm tra phiên tài khoản...</span>
          </div>
        ) : user ? (
          <form className="hf-tv-activate-form" onSubmit={submit}>
            <div className="hf-tv-auth-user">
              <div className="hf-tv-auth-user__info">
                <span className="hf-tv-auth-user__avatar">
                  {(user.displayName || user.email).slice(0, 1).toUpperCase()}
                </span>
                <div className="hf-tv-auth-user__text">
                  <small>Đang đăng nhập với</small>
                  <strong>{user.email}</strong>
                </div>
              </div>
              <button
                type="button"
                className="hf-button hf-button--quiet admin-btn-sm"
                disabled={signingOut}
                onClick={() => void handleSwitchAccount()}
              >
                <SignOut size={14} /> {signingOut ? "Đang thoát..." : "Đổi tài khoản"}
              </button>
            </div>

            <label className="hf-field">
              <span>Mã hiển thị trên TV</span>
              <div className="hf-input-box">
                <Key size={19} />
                <input
                  className="hf-tv-code-input"
                  value={code}
                  onChange={(event) => {
                    const nextCode = normalizeTvCode(event.target.value);
                    setCode(nextCode);
                    saveTvActivationCode(nextCode);
                    setCodeStatus("idle");
                    setError("");
                  }}
                  placeholder="ABC123"
                  maxLength={6}
                  autoComplete="one-time-code"
                />
              </div>
            </label>

            {codeStatus === "checking" ? (
              <p className="hf-tv-auth-code-status hf-tv-auth-code-status--checking" role="status">
                <CircleNotch size={15} className="spin" /> Đang kiểm tra mã TV...
              </p>
            ) : codeStatus === "valid" ? (
              <p className="hf-tv-auth-code-status hf-tv-auth-code-status--valid" role="status">
                <CheckCircle size={15} weight="fill" /> Mã hợp lệ, sẵn sàng xác nhận.
              </p>
            ) : codeStatus === "invalid" ? (
              <p className="hf-tv-auth-code-status hf-tv-auth-code-status--invalid" role="alert">
                <WarningCircle size={15} weight="fill" /> Mã TV không đúng.
              </p>
            ) : codeStatus === "expired" ? (
              <p className="hf-tv-auth-code-status hf-tv-auth-code-status--expired" role="alert">
                <WarningCircle size={15} weight="fill" /> Mã TV đã hết hạn.
              </p>
            ) : codeStatus === "used" ? (
              <p className="hf-tv-auth-code-status hf-tv-auth-code-status--expired" role="alert">
                <WarningCircle size={15} weight="fill" /> Mã TV đã được sử dụng.
              </p>
            ) : null}

            {error ? (
              <p className="hf-tv-auth-inline-error" role="alert">
                <WarningCircle size={16} /> {error}
              </p>
            ) : null}

            <button
              type="submit"
              className="hf-button hf-button--primary hf-button--full"
              disabled={
                code.length !== 6 ||
                submitting ||
                codeStatus === "checking" ||
                codeStatus === "invalid" ||
                codeStatus === "expired" ||
                codeStatus === "used"
              }
            >
              {submitting ? "Đang xác nhận..." : "Xác nhận đăng nhập TV"}
            </button>
          </form>
        ) : (
          <TvAuthLoginForm code={code} />
        )}
      </section>

      <Link href="/" className="hf-inline-back">
        <ArrowLeft size={15} /> Về cổng HomeFlix
      </Link>
    </main>
  );
}
