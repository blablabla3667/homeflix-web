"use client";

import { useEffect, useState } from "react";

export function NavigationProgress() {
  const [active, setActive] = useState(false);

  useEffect(() => {
    const timers = new Set<number>();
    const start = () => {
      setActive(true);
      const timer = window.setTimeout(() => setActive(false), 1600);
      timers.add(timer);
    };
    const complete = () => setActive(false);
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const target = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!target || target.target === "_blank" || target.hasAttribute("download") || target.origin !== window.location.origin || target.href === window.location.href) {
        return;
      }
      start();
    };
    window.addEventListener("homeflix:navigation-start", start);
    window.addEventListener("homeflix:navigation-complete", complete);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("homeflix:navigation-start", start);
      window.removeEventListener("homeflix:navigation-complete", complete);
      document.removeEventListener("click", onClick, true);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  return (
    <div className={`hf-navigation-progress ${active ? "hf-navigation-progress--active" : ""}`} aria-hidden="true">
      <span />
    </div>
  );
}
