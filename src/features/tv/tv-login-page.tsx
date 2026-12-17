"use client";

import Image from "next/image";
import Link from "next/link";
import { create as createQrCode } from "qrcode";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowClockwise,
  ArrowLeft,
  CheckCircle,
  Copy,
  DeviceMobile,
  LinkSimple,
  QrCode,
  Television,
  WarningCircle,
} from "@phosphor-icons/react";
import { ProgressBar } from "@/components/ui/progress-bar";
import { applyTvSession, createTvSession, pollTvSession, type TvSession } from "@/services/tv/tv-auth-service";

const TV_SESSION_DURATION_SECONDS = 300;

export function TvLoginPage() {
  const [session, setSession] = useState<TvSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<"waiting" | "success" | "expired" | "invalid">("waiting");
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(TV_SESSION_DURATION_SECONDS);
  const pollTimer = useRef<number | null>(null);
  const pollInFlight = useRef(false);
  const schedulePollRef = useRef<(current: TvSession, delay: number) => void>(() => undefined);

  const clearPoll = useCallback(() => {
    if (pollTimer.current !== null) window.clearTimeout(pollTimer.current);
    pollTimer.current = null;
  }, []);

  const schedulePoll = useCallback(
    (current: TvSession, delay: number) => {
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
    },
    [clearPoll],
  );

  useEffect(() => {
    schedulePollRef.current = schedulePoll;
  }, [schedulePoll]);

  const startSession = useCallback(async () => {
    clearPoll();
    setLoading(true);
    setError("");
    setStatus("waiting");
    setRemainingSeconds(TV_SESSION_DURATION_SECONDS);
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
    const timer = window.setTimeout(() => {
      void startSession();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      clearPoll();
    };
  }, [clearPoll, startSession]);

  useEffect(() => {
    if (!session || status !== "waiting") return;
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((session.expiresAt - Date.now()) / 1000));
      setRemainingSeconds(seconds);
      if (seconds <= 0) {
        clearPoll();
        setStatus("expired");
      }
    };
    const timer = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [clearPoll, session, status]);

  async function copyText(value: string, kind: "code" | "link") {
    try {
      await navigator.clipboard.writeText(value);
      if (kind === "code") {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 1600);
      } else {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 1600);
      }
    } catch {
      // Clipboard can be blocked on non-secure origins.
    }
  }

  return (
    <main className="hf-tv-auth-page" id="main-content">
      <div className="hf-tv-auth-brand">
        <Link href="/" className="hf-brand-lockup" aria-label="HomeFlix trang chủ">
          <span className="hf-brand-lockup__mark">
            <Image src="/homeflix-logo.png" alt="" width={36} height={36} priority />
          </span>
          <span className="hf-brand-lockup__word">
            Home<span>Flix</span>
          </span>
        </Link>
        <small>TV SIGN IN</small>
      </div>

      <section className="hf-tv-pairing-card">
        {loading ? (
          <div className="hf-tv-auth-state hf-tv-auth-state--column">
            <QrCode size={32} className="spin" />
            <strong>Đang khởi tạo phiên ghép nối TV...</strong>
          </div>
        ) : status === "success" ? (
          <div className="hf-tv-pairing-body">
            <p className="hf-kicker">
              <span className="hf-kicker__dot" /> Đã kết nối
            </p>
            <h1>TV đã sẵn sàng.</h1>
            <div className="hf-tv-auth-success">
              <CheckCircle size={22} weight="fill" />
              <span>Phiên đăng nhập đã được xác nhận và áp dụng cho thiết bị TV.</span>
            </div>
            <div className="hf-tv-pairing-actions">
              <button type="button" className="hf-button hf-button--primary" onClick={() => void startSession()}>
                <ArrowClockwise size={16} /> Tạo phiên TV mới
              </button>
              <Link href="/" className="hf-button hf-button--quiet">
                <ArrowLeft size={16} /> Về cổng chính
              </Link>
            </div>
          </div>
        ) : error && !session ? (
          <div className="hf-tv-auth-state hf-tv-auth-state--column hf-tv-auth-state--error">
            <WarningCircle size={28} />
            <strong>{error}</strong>
            <button type="button" className="hf-button hf-button--quiet" onClick={() => void startSession()}>
              <ArrowClockwise size={16} /> Thử lại
            </button>
          </div>
        ) : status === "invalid" || status === "expired" ? (
          <div className="hf-tv-auth-state hf-tv-auth-state--column hf-tv-auth-state--error">
            <WarningCircle size={28} />
            <strong>{status === "expired" ? "Mã ghép nối đã hết hạn." : error || "Mã TV không còn tồn tại."}</strong>
            <span>Tạo mã mới để tiếp tục đăng nhập thiết bị TV.</span>
            <button type="button" className="hf-button hf-button--primary" onClick={() => void startSession()}>
              <ArrowClockwise size={16} /> Lấy mã mới
            </button>
          </div>
        ) : session ? (
          <div className="hf-tv-pairing-grid">
            <div className="hf-tv-qr-panel">
              <div className="hf-tv-qr-frame">
                <QrCodeSvg value={session.webUrl} />
              </div>
              <span className="hf-tv-qr-caption">Quét bằng camera điện thoại để mở trang xác nhận</span>
            </div>

            <div className="hf-tv-pairing-body">
              <div>
                <p className="hf-kicker">
                  <span className="hf-kicker__dot" /> Đăng nhập nhanh trên TV
                </p>
                <h1>Quét QR hoặc nhập mã kích hoạt.</h1>
              </div>

              <p className="hf-tv-auth-card__intro">
                Mở camera điện thoại quét mã QR bên cạnh, hoặc truy cập <strong>/tv/activate</strong> và nhập 6 ký tự dưới đây.
              </p>

              <div className="hf-tv-code-tiles" aria-label={`Mã kích hoạt ${session.code}`}>
                {session.code.split("").map((char, index) => (
                  <span className="hf-tv-code-tile" key={`${index}-${char}`}>
                    {char}
                  </span>
                ))}
              </div>

              <div className="hf-tv-countdown">
                <div className="hf-tv-countdown__row">
                  <span>
                    <DeviceMobile size={15} style={{ verticalAlign: "-2px", marginRight: 6 }} />
                    Đang chờ xác nhận từ điện thoại
                  </span>
                  <strong>{formatCountdown(remainingSeconds)}</strong>
                </div>
                <ProgressBar
                  value={remainingSeconds}
                  max={TV_SESSION_DURATION_SECONDS}
                  label="Thời gian hiệu lực mã TV"
                />
              </div>

              {error ? (
                <p className="hf-tv-auth-inline-error" role="status">
                  <WarningCircle size={16} /> {error}
                </p>
              ) : null}

              <div className="hf-tv-pairing-actions">
                <button
                  type="button"
                  className="hf-button hf-button--primary"
                  onClick={() => void copyText(session.code, "code")}
                >
                  {copiedCode ? <CheckCircle size={16} weight="fill" /> : <Copy size={16} />}
                  {copiedCode ? "Đã chép mã" : "Sao chép mã"}
                </button>
                <button
                  type="button"
                  className="hf-button hf-button--quiet"
                  onClick={() => void copyText(session.webUrl, "link")}
                >
                  {copiedLink ? <CheckCircle size={16} weight="fill" /> : <LinkSimple size={16} />}
                  {copiedLink ? "Đã chép link" : "Sao chép link"}
                </button>
                <button type="button" className="hf-button hf-button--quiet" onClick={() => void startSession()}>
                  <Television size={16} /> Làm mới mã
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      <Link href="/" className="hf-inline-back">
        <ArrowLeft size={15} /> Về cổng HomeFlix
      </Link>
    </main>
  );
}

function QrCodeSvg({ value }: { value: string }) {
  const qrPath = useMemo(() => {
    const qr = createQrCode(value, { errorCorrectionLevel: "M" });
    const size = qr.modules.size;
    let d = "";
    for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        if (qr.modules.get(row, col)) {
          d += `M${col},${row}h1v1h-1z`;
        }
      }
    }
    return { size, d };
  }, [value]);

  return (
    <svg
      viewBox={`-1 -1 ${qrPath.size + 2} ${qrPath.size + 2}`}
      role="img"
      aria-label="Mã QR đăng nhập TV"
      shapeRendering="crispEdges"
    >
      <rect x={-1} y={-1} width={qrPath.size + 2} height={qrPath.size + 2} fill="#ffffff" />
      <path d={qrPath.d} fill="#08090b" />
    </svg>
  );
}

function formatCountdown(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
