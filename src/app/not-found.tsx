import Link from "next/link";
import { ArrowLeft, WarningCircle } from "@phosphor-icons/react/dist/ssr";

export default function NotFound() {
  return <main className="hf-error-page"><span className="hf-error-page__mark"><WarningCircle size={27} /></span><p className="hf-profile-kicker">404 / Không tìm thấy</p><h1>Trang này đã đi lạc.</h1><p>Đường dẫn không còn tồn tại hoặc nội dung vừa được thay đổi.</p><div className="hf-error-page__actions"><Link href="/" className="hf-button hf-button--primary"><ArrowLeft size={16} /> Về trang chủ</Link></div></main>;
}
