import Link from "next/link";
import { ArrowLeft, Compass, FilmSlate, LockKey } from "@phosphor-icons/react/dist/ssr";
import { SiteHeader } from "@/components/site-header";

export function RoutePlaceholder({ title, eyebrow, description, href = "/", action = "Về trang chủ", icon = "film" }: { title: string; eyebrow: string; description: string; href?: string; action?: string; icon?: "film" | "compass" | "lock" }) {
  const Icon = icon === "compass" ? Compass : icon === "lock" ? LockKey : FilmSlate;

  return (
    <div className="app-shell">
      <SiteHeader />
      <main id="main-content" className="placeholder-page">
        <div className="placeholder-page__icon"><Icon size={28} weight="duotone" /></div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="placeholder-page__copy">{description}</p>
        <Link href={href} className="button button--primary"><ArrowLeft size={18} weight="bold" /> {action}</Link>
      </main>
    </div>
  );
}
