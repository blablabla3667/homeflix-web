import Link from "next/link";
import { ArrowLeft, WarningCircle } from "@phosphor-icons/react/dist/ssr";

export default function NotFound() {
  return (
    <main className="hf-error-page" id="main-content">
      <span className="hf-error-page__mark">
        <WarningCircle size={27} />
      </span>
      <p className="hf-kicker">
        <span className="hf-kicker__dot" /> 404 · Không tìm thấy
      </p>
      <h1>Đường dẫn không tồn tại.</h1>
      <p>Trang bạn truy cập không khả dụng hoặc đã được gỡ khỏi cổng HomeFlix.</p>
      <div className="hf-error-page__actions">
        <Link href="/" className="hf-button hf-button--primary">
          <ArrowLeft size={16} /> Về cổng chính
        </Link>
      </div>
    </main>
  );
}
