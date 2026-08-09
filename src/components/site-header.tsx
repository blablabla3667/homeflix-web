"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CaretDown, Check, FilmStrip, Gear, House, Lightning, MagnifyingGlass, Popcorn, Television, UserCircle, X } from "@phosphor-icons/react";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { getDefaultAppSettings, readAppSettings, saveAppSettings, type AppSettings } from "@/services/settings/settings-storage";
import { saveSearchHistory } from "@/services/search/search-history";
import { type ApiSource } from "@/sources/types";

const sourceOptions: { id: ApiSource; name: string; tag: string; dot: string }[] = [
  { id: "nguonc", name: "NguonC", tag: "Source #1", dot: "hf-source-dot" },
  { id: "ophim", name: "OPhim", tag: "Source #2", dot: "hf-source-dot hf-source-dot--ophim" },
  { id: "kkphim", name: "KKPhim", tag: "Source #3", dot: "hf-source-dot hf-source-dot--kkphim" },
];

const categories = [
  { name: "Hành Động", slug: "hanh-dong" },
  { name: "Tình Cảm", slug: "tinh-cam" },
  { name: "Hài Hước", slug: "hai-huoc" },
  { name: "Viễn Tưởng", slug: "vien-tuong" },
  { name: "Kinh Dị", slug: "kinh-di" },
  { name: "Cổ Trang", slug: "co-trang" },
  { name: "Tâm Lý", slug: "tam-ly" },
  { name: "Hoạt Hình", slug: "hoat-hinh" },
];

const countries = [
  { name: "Trung Quốc", slug: "trung-quoc" },
  { name: "Hàn Quốc", slug: "han-quoc" },
  { name: "Âu Mỹ", slug: "au-my" },
  { name: "Nhật Bản", slug: "nhat-ban" },
  { name: "Việt Nam", slug: "viet-nam" },
  { name: "Thái Lan", slug: "thai-lan" },
  { name: "Ấn Độ", slug: "an-do" },
];

export function SiteHeader({ desktopHidden = false }: { desktopHidden?: boolean } = {}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [sourceDropdownOpen, setSourceDropdownOpen] = useState(false);
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(() => getDefaultAppSettings());
  const [activeSource, setActiveSource] = useState<ApiSource>("nguonc");
  const [avatarFailedUrl, setAvatarFailedUrl] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const { user } = useAuthUser();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const sourceRef = useRef<HTMLDivElement>(null);
  const categoryRef = useRef<HTMLDivElement>(null);
  const countryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const applySettings = () => {
      const next = readAppSettings();
      setSettings(next);
      const urlSource = searchParams?.get("source") as ApiSource | null;
      setActiveSource(urlSource && sourceOptions.some((source) => source.id === urlSource) ? urlSource : next.defaultSource);
      document.documentElement.dataset.reducedMotion = next.reducedMotion ? "true" : "false";
      document.documentElement.dataset.compactCards = next.compactMovieCards ? "true" : "false";
      document.documentElement.dataset.blurBottomNavigation = next.blurBottomNavigation ? "true" : "false";
    };
    const timer = window.setTimeout(applySettings, 0);
    window.addEventListener("homeflix:settings-changed", applySettings);
    return () => { window.clearTimeout(timer); window.removeEventListener("homeflix:settings-changed", applySettings); };
  }, [pathname, searchParams]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (sourceRef.current && !sourceRef.current.contains(target)) setSourceDropdownOpen(false);
      if (categoryRef.current && !categoryRef.current.contains(target)) setCategoryDropdownOpen(false);
      if (countryRef.current && !countryRef.current.contains(target)) setCountryDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const target = document.querySelector<HTMLElement>("[data-header-scroll-target]");
    if (!target) {
      const timer = window.setTimeout(() => setIsScrolled(true), 0);
      return () => window.clearTimeout(timer);
    }

    const observer = new IntersectionObserver(([entry]) => {
      setIsScrolled(!entry.isIntersecting);
    }, { threshold: 0.08, rootMargin: "-72px 0px 0px" });

    observer.observe(target);
    return () => observer.disconnect();
  }, [pathname]);

  const handleSourceSelect = (sourceId: ApiSource) => {
    const sourceContentRoute = pathname === "/" || pathname.startsWith("/explore") || pathname.startsWith("/search");
    if (sourceContentRoute) {
      window.dispatchEvent(new CustomEvent("homeflix:source-loading", { detail: { source: sourceId } }));
    }
    setActiveSource(sourceId);
    const updated = { ...settings, defaultSource: sourceId };
    setSettings(updated);
    saveAppSettings(updated);
    setSourceDropdownOpen(false);
    if (pathname === "/") {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      router.push("/", { scroll: false });
      router.refresh();
      return;
    }
    const params = new URLSearchParams(searchParams?.toString() || "");
    params.set("source", sourceId);
    if (pathname.startsWith("/explore")) {
      ["type", "category", "country", "year", "sort", "page"].forEach((key) => params.delete(key));
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  const activeOption = sourceOptions.find((source) => source.id === activeSource) || sourceOptions[0];
  const activeType = searchParams?.get("type");
  const closeMenus = () => {
    setSourceDropdownOpen(false);
    setCategoryDropdownOpen(false);
    setCountryDropdownOpen(false);
  };

  return (
    <>
      <a href="#main-content" className="hf-skip-link">Bỏ qua điều hướng</a>
      {!desktopHidden ? <header className={`hf-header ${isScrolled ? "hf-header--scrolled" : ""}`}>
        <div className="hf-header__inner">
          <div className="hf-brand">
            <Link href="/" className="hf-brand__link" aria-label="HomeFlix trang chủ">
              <span className="hf-brand__mark"><Image src="/homeflix-logo.png" alt="" width={34} height={34} priority /></span>
              <span className="hf-brand__word">Home<span>Flix</span></span>
            </Link>
            <span className="hf-header__context">web</span>
            <div className="hf-source-switcher" ref={sourceRef}>
              <button type="button" className="hf-source-button" onClick={() => { setSourceDropdownOpen((open) => !open); setCategoryDropdownOpen(false); setCountryDropdownOpen(false); }} aria-expanded={sourceDropdownOpen} aria-label="Chọn nguồn phim">
                <i className={activeOption.dot} aria-hidden="true" />
                {activeOption.name}
                <CaretDown size={11} weight="bold" />
              </button>
              {sourceDropdownOpen ? (
                <div className="hf-popover hf-popover--source">
                  <div className="hf-popover__heading"><span>Nguồn phát</span><Lightning size={13} weight="fill" color="var(--hf-red-soft)" /></div>
                  {sourceOptions.map((source) => (
                    <button key={source.id} type="button" className={`hf-source-option ${activeSource === source.id ? "hf-source-option--active" : ""}`} onClick={() => handleSourceSelect(source.id)}>
                      <span className="hf-source-option__main"><i className={source.dot} aria-hidden="true" /><span className="hf-source-option__copy"><strong>{source.name}</strong><small>{source.tag}</small></span></span>
                      {activeSource === source.id ? <Check size={14} weight="bold" /> : null}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <nav className="hf-nav" aria-label="Điều hướng chính">
            <Link href="/" className={`hf-nav-link ${pathname === "/" ? "hf-nav-link--active" : ""}`}>Trang chủ</Link>
            <Link href={`/explore?source=${activeSource}&type=series`} className={`hf-nav-link ${activeType === "series" ? "hf-nav-link--active" : ""}`}>Phim bộ</Link>
            <Link href={`/explore?source=${activeSource}&type=single`} className={`hf-nav-link ${activeType === "single" ? "hf-nav-link--active" : ""}`}>Phim lẻ</Link>
            <Link href={`/explore?source=${activeSource}&type=hoathinh`} className={`hf-nav-link ${activeType === "hoathinh" ? "hf-nav-link--active" : ""}`}>Hoạt hình</Link>
            <Link href="/iptv" className={`hf-nav-link ${pathname.startsWith("/iptv") || pathname.startsWith("/watch/iptv") ? "hf-nav-link--active" : ""}`}><Television size={14} weight="duotone" /> Live TV</Link>
            <div className="hf-menu" ref={categoryRef}>
              <button type="button" className="hf-menu-button" onClick={() => { setCategoryDropdownOpen((open) => !open); setSourceDropdownOpen(false); setCountryDropdownOpen(false); }} aria-expanded={categoryDropdownOpen}>Thể loại <CaretDown size={11} weight="bold" /></button>
              {categoryDropdownOpen ? <div className="hf-popover hf-popover--grid">{categories.map((category) => <Link key={category.slug} href={`/explore?source=${activeSource}&category=${category.slug}`} className="hf-popover-link" onClick={closeMenus}>{category.name}</Link>)}</div> : null}
            </div>
            <div className="hf-menu" ref={countryRef}>
              <button type="button" className="hf-menu-button" onClick={() => { setCountryDropdownOpen((open) => !open); setSourceDropdownOpen(false); setCategoryDropdownOpen(false); }} aria-expanded={countryDropdownOpen}>Quốc gia <CaretDown size={11} weight="bold" /></button>
              {countryDropdownOpen ? <div className="hf-popover hf-popover--country">{countries.map((country) => <Link key={country.slug} href={`/explore?source=${activeSource}&country=${country.slug}`} className="hf-popover-link" onClick={closeMenus}>{country.name}</Link>)}</div> : null}
            </div>
          </nav>

          <div className="hf-header__actions">
            <button type="button" className="hf-icon-button" aria-label="Mở tìm kiếm" onClick={() => setSearchOpen(true)}><MagnifyingGlass size={18} weight="bold" /></button>
            <Link href="/profile" className="hf-icon-button" aria-label="Lịch sử xem phim"><FilmStrip size={18} weight="bold" /></Link>
            <Link href="/settings" className="hf-icon-button" aria-label="Mở cài đặt"><Gear size={18} weight="bold" /></Link>
            {user ? <Link href="/profile" className="hf-user-link" aria-label="Mở hồ sơ"><span className="hf-user-avatar">{user.avatarUrl && avatarFailedUrl !== user.avatarUrl ? <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={user.avatarUrl} alt="" aria-hidden="true" onError={() => setAvatarFailedUrl(user.avatarUrl)} />
            </> : initials(user.displayName || user.email || "U")}</span></Link> : <Link href="/login" className="hf-login">Đăng nhập</Link>}
          </div>
        </div>
      </header> : null}

      {searchOpen ? (
        <div className="hf-search-overlay" role="dialog" aria-modal="true" aria-label="Tìm kiếm phim">
          <div className="hf-search-overlay__inner">
            <div className="hf-search-overlay__bar">
              <MagnifyingGlass size={24} weight="bold" />
              <input autoFocus placeholder="Tìm phim, diễn viên..." onKeyDown={(event) => { if (event.key === "Escape") setSearchOpen(false); if (event.key === "Enter" && event.currentTarget.value.trim()) { const query = event.currentTarget.value.trim(); saveSearchHistory(query, activeSource); router.push(`/search?q=${encodeURIComponent(query)}&source=${activeSource}`); setSearchOpen(false); } }} />
              <button type="button" className="hf-icon-button" aria-label="Đóng tìm kiếm" onClick={() => setSearchOpen(false)}><X size={20} weight="bold" /></button>
            </div>
            <div className="hf-search-overlay__hint"><span>Tìm nhanh</span><button type="button" onClick={() => { saveSearchHistory("The Last of Us", activeSource); router.push(`/search?q=The%20Last%20of%20Us&source=${activeSource}`); setSearchOpen(false); }}>The Last of Us</button><button type="button" onClick={() => { saveSearchHistory("Severance", activeSource); router.push(`/search?q=Severance&source=${activeSource}`); setSearchOpen(false); }}>Severance</button></div>
          </div>
        </div>
      ) : null}

      <nav className="hf-mobile-nav" aria-label="Điều hướng mobile">
        <Link href="/" className={`hf-mobile-link ${pathname === "/" ? "hf-mobile-link--active" : ""}`}><House size={18} weight={pathname === "/" ? "fill" : "regular"} /><span>Trang chủ</span></Link>
        <Link href={`/explore?source=${activeSource}`} className={`hf-mobile-link ${pathname.startsWith("/explore") ? "hf-mobile-link--active" : ""}`}><Popcorn size={18} weight={pathname.startsWith("/explore") ? "fill" : "regular"} /><span>Khám phá</span></Link>
        <Link href="/profile" className={`hf-mobile-link ${pathname.startsWith("/profile") ? "hf-mobile-link--active" : ""}`}><UserCircle size={18} weight={pathname.startsWith("/profile") ? "fill" : "regular"} /><span>Của tôi</span></Link>
      </nav>
    </>
  );
}

function initials(value: string) {
  return value.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "M";
}
