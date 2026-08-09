"use client";

import { useEffect, useState } from "react";

const sourceLabels: Record<string, string> = {
  nguonc: "NguonC",
  ophim: "OPhim",
  kkphim: "KKPhim",
};

export function NavigationProgress() {
  const [active, setActive] = useState(false);
  const [sourceLoading, setSourceLoading] = useState(false);
  const [sourceLabel, setSourceLabel] = useState("nguồn phim");

  useEffect(() => {
    const timers = new Set<number>();
    const start = () => {
      setActive(true);
      const timer = window.setTimeout(() => setActive(false), 1600);
      timers.add(timer);
    };
    const complete = () => setActive(false);
    const startSource = (event: Event) => {
      const source = (event as CustomEvent<{ source?: string }>).detail?.source || "";
      setSourceLabel(sourceLabels[source] || source || "nguồn phim");
      setSourceLoading(true);
      const timer = window.setTimeout(() => setSourceLoading(false), 12_000);
      timers.add(timer);
    };
    const completeSource = () => setSourceLoading(false);
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!target || target.target === "_blank" || target.hasAttribute("download") || target.origin !== window.location.origin || target.href === window.location.href) return;
      start();
    };
    window.addEventListener("homeflix:navigation-start", start);
    window.addEventListener("homeflix:navigation-complete", complete);
    window.addEventListener("homeflix:source-loading", startSource);
    window.addEventListener("homeflix:source-ready", completeSource);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("homeflix:navigation-start", start);
      window.removeEventListener("homeflix:navigation-complete", complete);
      window.removeEventListener("homeflix:source-loading", startSource);
      window.removeEventListener("homeflix:source-ready", completeSource);
      document.removeEventListener("click", onClick, true);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  return <>
    <div className={`hf-navigation-progress ${active ? "hf-navigation-progress--active" : ""}`} aria-hidden="true"><span /></div>
    {sourceLoading ? <div className="hf-source-loading" role="status" aria-live="polite">
      <div className="hf-source-loading__card">
        <span className="hf-source-loading__spinner" aria-hidden="true" />
        <div>
          <strong>Đang chuyển sang {sourceLabel}</strong>
          <span>Đang tải thư viện phim mới nhất...</span>
        </div>
      </div>
    </div> : null}
  </>;
}
