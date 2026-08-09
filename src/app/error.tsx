"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowLeft, ArrowCounterClockwise, WarningCircle } from "@phosphor-icons/react";
import { reportClientError } from "@/services/telemetry/error-telemetry";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    void reportClientError({ message: error.message || "Route error", stack: error.stack, stage: "react-error-boundary", context: { digest: error.digest || null } });
  }, [error]);

  return <main className="hf-error-page"><div className="hf-error-page__mark"><WarningCircle size={30} /></div><p className="hf-profile-kicker">HomeFlix</p><h1>Trang này gặp một nhịp lỗi.</h1><p>Thử tải lại nội dung. Nếu lỗi lặp lại, mã chẩn đoán đã được ghi để kiểm tra.</p><div className="hf-error-page__actions"><button type="button" className="hf-button hf-button--primary" onClick={reset}><ArrowCounterClockwise size={16} /> Thử lại</button><Link href="/" className="hf-button hf-button--quiet"><ArrowLeft size={16} /> Về trang chủ</Link></div></main>;
}
