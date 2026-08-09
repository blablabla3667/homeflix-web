"use client";

import { useEffect, useLayoutEffect } from "react";
import { usePathname } from "next/navigation";

type HomeScrollResetProps = {
  source?: string;
  ready?: boolean;
};

export function HomeScrollReset({ source = "default", ready = false }: HomeScrollResetProps) {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname !== "/") return;
    const previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => {
      window.history.scrollRestoration = previousRestoration;
    };
  }, [pathname]);

  useLayoutEffect(() => {
    if (pathname !== "/") return;

    const reset = () => {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    const settle = () => {
      reset();
      window.requestAnimationFrame(reset);
      window.setTimeout(reset, 80);
    };

    settle();
    const firstFrame = window.requestAnimationFrame(settle);
    const secondFrame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(reset);
    });
    const settleTimer = window.setTimeout(settle, ready ? 220 : 120);
    const onPageShow = () => settle();
    const onSourceReady = (event: Event) => {
      const detail = (event as CustomEvent<{ source?: string }>).detail;
      if (!detail?.source || detail.source === source) settle();
    };

    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("homeflix:source-ready", onSourceReady);
    return () => {
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
      window.clearTimeout(settleTimer);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("homeflix:source-ready", onSourceReady);
    };
  }, [pathname, ready, source]);

  useEffect(() => {
    if (pathname !== "/") return;
    const onPopState = () => {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [pathname]);

  return null;
}
