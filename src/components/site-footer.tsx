import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUp, FilmStrip, Gear, House, MagnifyingGlass, Pulse, Popcorn, Television, UserCircle } from "@phosphor-icons/react/dist/ssr";
import type { ApiSource } from "@/sources/types";

const sourceLabels: Record<ApiSource, string> = { nguonc: "NguonC", ophim: "OPhim", kkphim: "KKPhim" };

export function SiteFooter({ source = "nguonc" }: { source?: ApiSource }) {
  return (
    <footer className="hf-site-footer">
      <div className="hf-site-footer__orb hf-site-footer__orb--one" aria-hidden="true" />
      <div className="hf-site-footer__orb hf-site-footer__orb--two" aria-hidden="true" />
      <div className="hf-site-footer__inner">
        <div className="hf-site-footer__top">
          <div className="hf-site-footer__brand">
            <Link href="/" className="hf-site-footer__logo" aria-label="HomeFlix - Trang chủ"><Image src="/homeflix-logo.png" alt="HomeFlix" width={168} height={48} unoptimized /></Link>
            <p>Xem phim theo cách của bạn. Khám phá thư viện từ nguồn yêu thích và tiếp tục hành trình trên mọi thiết bị.</p>
            <Link href={`/explore?source=${source}`} className="hf-site-footer__cta">Khám phá thư viện <ArrowRight size={15} weight="bold" /></Link>
          </div>

          <FooterLinkGroup title="Khám phá" links={[{ href: "/", label: "Trang chủ", icon: <House size={15} /> }, { href: `/explore?source=${source}&type=series`, label: "Phim bộ", icon: <Television size={15} /> }, { href: `/explore?source=${source}&type=single`, label: "Phim lẻ", icon: <Popcorn size={15} /> }, { href: `/explore?source=${source}&type=hoathinh`, label: "Hoạt hình", icon: <FilmStrip size={15} /> }]} />
          <FooterLinkGroup title="Không gian của bạn" links={[{ href: `/search?source=${source}`, label: "Tìm kiếm", icon: <MagnifyingGlass size={15} /> }, { href: "/profile", label: "Lịch sử & yêu thích", icon: <UserCircle size={15} /> }, { href: "/settings", label: "Cài đặt", icon: <Gear size={15} /> }, { href: "/iptv", label: "Live TV", icon: <Television size={15} /> }]} />

          <div className="hf-site-footer__status" aria-label="Trạng thái HomeFlix">
            <div className="hf-site-footer__status-heading"><span className="hf-site-footer__status-dot" aria-hidden="true" /><span>HomeFlix system</span><Pulse size={15} weight="bold" /></div>
            <strong>Streaming, ready.</strong>
            <p>Luồng direct HLS/MP4 được xử lý theo nguồn bạn chọn.</p>
            <span className="hf-site-footer__source"><i aria-hidden="true" /> Nguồn hiện tại: {sourceLabels[source]}</span>
          </div>
        </div>

        <div className="hf-site-footer__bottom">
          <span>© {new Date().getFullYear()} HomeFlix</span>
          <span className="hf-site-footer__bottom-note">Một không gian xem phim, nhiều nguồn nội dung.</span>
          <Link href="#main-content" className="hf-site-footer__back-top">Lên đầu <ArrowUp size={14} weight="bold" /></Link>
        </div>
      </div>
    </footer>
  );
}

function FooterLinkGroup({ title, links }: { title: string; links: Array<{ href: string; label: string; icon: React.ReactNode }> }) {
  return <nav className="hf-site-footer__group" aria-label={title}><p>{title}</p>{links.map((link) => <Link href={link.href} key={link.href}><span aria-hidden="true">{link.icon}</span>{link.label}</Link>)}</nav>;
}
