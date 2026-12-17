"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowCounterClockwise, ArrowLeft, WarningCircle } from "@phosphor-icons/react";
import { reportClientError } from "@/services/telemetry/error-telemetry";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    void reportClientError({
      message: error.message || "Route error",
      stack: error.stack,
      stage: "react-error-boundary",
      context: { digest: error.digest || null },
    });
  }, [error]);

  return (
    <main className="hf-error-page" id="main-content">
      <div className="hf-error-page__mark">
        <WarningCircle size={28} />
      </div>
      <p className="hf-kicker">
        <span className="hf-kicker__dot" /> HomeFlix
      </p>
      <h1>Trang này gặp lỗi ngoài dự kiến.</h1>
      <p>Hãy thử tải lại nội dung. Thông tin chẩn đoán đã được ghi nhận để kiểm tra.</p>
      <div className="hf-error-page__actions">
        <button type="button" className="hf-button hf-button--primary" onClick={reset}>
          <ArrowCounterClockwise size={16} /> Thử lại
        </button>
        <Link href="/" className="hf-button hf-button--quiet">
          <ArrowLeft size={16} /> Về cổng chính
        </Link>
      </div>
    </main>
  );
}
