"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Key, QrCode, SignIn, SignOut } from "@phosphor-icons/react";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { getTvSupabaseBrowserClient } from "@/lib/supabase/browser";

export function PortalHeader() {
  const pathname = usePathname();
  const { user, loading } = useAuthUser("tv");

  async function signOut() {
    await getTvSupabaseBrowserClient()?.auth.signOut();
    window.location.reload();
  }

  return (
    <header className="hf-portal-header">
      <div className="hf-portal-header__inner">
        <div className="hf-portal-header__brand">
          <Link href="/" className="hf-brand-lockup" aria-label="HomeFlix trang chủ">
            <span className="hf-brand-lockup__mark">
              <Image src="/homeflix-logo.png" alt="" width={36} height={36} priority />
            </span>
            <span className="hf-brand-lockup__word">
              Home<span>Flix</span>
            </span>
          </Link>
          <span className="hf-pill hf-pill--accent">Companion</span>
        </div>

        <nav className="hf-portal-header__nav" aria-label="Điều hướng chính">
          <Link
            href="/"
            className={`hf-portal-nav-link ${pathname === "/" ? "hf-portal-nav-link--active" : ""}`}
          >
            Tổng quan
          </Link>
          <Link
            href="/tv/activate"
            className={`hf-portal-nav-link ${pathname === "/tv/activate" || pathname === "/tv-auth" ? "hf-portal-nav-link--active" : ""}`}
          >
            <Key size={15} /> Kích hoạt TV
          </Link>
          <Link
            href="/tv/login"
            className={`hf-portal-nav-link ${pathname === "/tv/login" ? "hf-portal-nav-link--active" : ""}`}
          >
            <QrCode size={15} /> Màn hình QR
          </Link>
        </nav>

        <div className="hf-portal-header__actions">
          {loading ? null : user ? (
            <div className="hf-session-chip">
              <span className="hf-session-chip__avatar">
                {(user.displayName || user.email || "U").slice(0, 1).toUpperCase()}
              </span>
              <span className="hf-session-chip__email">{user.email}</span>
              <button type="button" aria-label="Đăng xuất tài khoản TV" onClick={() => void signOut()}>
                <SignOut size={14} weight="bold" />
              </button>
            </div>
          ) : (
            <Link href="/login" className="hf-button hf-button--quiet">
              <SignIn size={16} /> Đăng nhập
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

