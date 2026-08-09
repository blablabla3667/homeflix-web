"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function HomeScrollReset() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const source = searchParams.get("source") || "default";

  useEffect(() => {
    if (pathname !== "/") return;
    const firstFrame = window.requestAnimationFrame(() => {
      const secondFrame = window.requestAnimationFrame(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      });
      return () => window.cancelAnimationFrame(secondFrame);
    });
    return () => window.cancelAnimationFrame(firstFrame);
  }, [pathname, source]);

  return null;
}
