"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowClockwise, CheckCircle, Copy, DeviceMobile, QrCode, Television, WarningCircle } from "@phosphor-icons/react";
import { applyTvSession, createTvSession, pollTvSession, type TvSession } from "@/services/tv/tv-auth-service";

export function TvLoginPage() {
  const [session, setSession] = useState<TvSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<"waiting" | "success" | "expired" | "invalid">("waiting");
  const [copied, setCopied] = useState(false);
  const pollTimer = useRef<number | null>(null);
  const pollInFlight = useRef(false);
  const schedulePollRef = useRef<(current: TvSession, delay: number) => void>(() => undefined);

  const clearPoll = useCallback(() => {
    if (pollTimer.current !== null) window.clearTimeout(pollTimer.current);
    pollTimer.current = null;
  }, []);

  const schedulePoll = useCallback((current: TvSession, delay: number) => {
    clearPoll();
    pollTimer.current = window.setTimeout(async () => {
      if (pollInFlight.current) return schedulePollRef.current(current, delay);
      if (Date.now() >= current.expiresAt) {
        setStatus("expired");
        return;
      }
      pollInFlight.current = true;
      try {
        const result = await pollTvSession(current.code);
        if (result.status === "authenticated") {
          await applyTvSession(result);
          clearPoll();
          setStatus("success");
          return;
        }
        if (result.status === "expired") {
          setStatus("expired");
          return;
        }
        if (result.status === "invalid") {
          clearPoll();
          setStatus("invalid");
          setError("Mã TV không còn tồn tại. Hãy tạo mã mới.");
          return;
        }
        schedulePollRef.current(current, Math.min(Math.round(delay * 1.35), 10000));
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Không thể kiểm tra phiên TV.");
        schedulePollRef.current(current, Math.min(Math.round(delay * 1.5), 12000));
      } finally {
        pollInFlight.current = false;
      }
    }, delay);
  }, [clearPoll]);

  useEffect(() => { schedulePollRef.current = schedulePoll; }, [schedulePoll]);

  const startSession = useCallback(async () => {
    clearPoll();
    setLoading(true);
    setError("");
    setStatus("waiting");
    try {
      const next = await createTvSession();
      setSession(next);
      setLoading(false);
      schedulePollRef.current(next, 3000);
    } catch (reason) {
      setLoading(false);
      setError(reason instanceof Error ? reason.message : "Không thể tạo phiên TV.");
    }
  }, [clearPoll]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void startSession(); }, 0);
    return () => { window.clearTimeout(timer); clearPoll(); };
  }, [clearPoll, startSession]);

  async function copyCode() {
    if (!session) return;
    try { await navigator.clipboard.writeText(session.code); setCopied(true); window.setTimeout(() => setCopied(false), 1500); } catch { /* Clipboard can be blocked on non-secure origins. */ }
  }

  const qrUrl = session ? `https://quickchart.io/qr?size=220&text=${encodeURIComponent(session.webUrl)}` : "";

  return <main className="hf-tv-auth-page">
    <div className="hf-tv-auth-brand"><Link href="/" aria-label="HomeFlix trang chủ"><span className="hf-tv-auth-brand__mark"><Image src="/homeflix-logo.png" alt="" width={32} height={32} priority /></span><span className="hf-tv-auth-brand__word">Home<span>Flix</span></span></Link><small>TV SIGN IN</small></div>
    <section className="hf-tv-auth-card">
      <div className={`hf-tv-auth-card__icon ${status === "success" ? "hf-tv-auth-card__icon--success" : ""}`}>{status === "success" ? <CheckCircle size={34} /> : <Television size={34} />}</div>
      <p className="hf-kicker"><span className="hf-kicker__dot" /> {status === "success" ? "Đã kết nối" : "Đăng nhập nhanh"}</p>
      <h1>{status === "success" ? "TV đã sẵn sàng." : "Đăng nhập HomeFlix trên TV."}</h1>
      <p className="hf-tv-auth-card__intro">{status === "success" ? "Bạn có thể đóng trang này. TV sẽ tự chuyển sang tài khoản của bạn." : "Quét QR bằng điện thoại hoặc mở link kích hoạt rồi nhập mã hiển thị bên dưới."}</p>
      {loading ? <div className="hf-tv-auth-state"><QrCode size={30} className="animate-spin" /><span>Đang tạo mã kết nối an toàn...</span></div> : status === "success" ? <div className="hf-tv-auth-success"><CheckCircle size={21} /><span>Phiên đăng nhập đã được gửi tới TV.</span></div> : error && !session ? <div className="hf-tv-auth-state hf-tv-auth-state--error"><WarningCircle size={26} /><strong>{error}</strong><button type="button" className="hf-button hf-button--quiet" onClick={() => void startSession()}><ArrowClockwise size={16} /> Thử lại</button></div> : status === "invalid" ? <div className="hf-tv-auth-state hf-tv-auth-state--error"><WarningCircle size={26} /><strong>{error || "Mã TV không còn tồn tại."}</strong><button type="button" className="hf-button hf-button--primary" onClick={() => void startSession()}><ArrowClockwise size={16} /> Lấy mã mới</button></div> : status === "expired" ? <div className="hf-tv-auth-state hf-tv-auth-state--error"><WarningCircle size={26} /><strong>Mã đã hết hạn.</strong><span>Tạo mã mới để tiếp tục.</span><button type="button" className="hf-button hf-button--primary" onClick={() => void startSession()}><ArrowClockwise size={16} /> Lấy mã mới</button></div> : session ? <><div className="hf-tv-auth-qr" style={{ backgroundImage: `url("${qrUrl}")` }} role="img" aria-label="Mã QR đăng nhập TV"><span>QR</span></div><div className="hf-tv-auth-code"><span>Mã kích hoạt</span><strong>{session.code}</strong><button type="button" aria-label="Sao chép mã" onClick={() => void copyCode()}>{copied ? <CheckCircle size={18} /> : <Copy size={18} />}</button></div><div className="hf-tv-auth-hint"><DeviceMobile size={17} /> Đang chờ xác nhận từ điện thoại · mã có hiệu lực 5 phút</div>{error ? <p className="hf-tv-auth-inline-error" role="status"><WarningCircle size={15} /> {error}</p> : null}</> : null}
    </section>
  </main>;
}
