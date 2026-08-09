"use client";

import { useEffect } from "react";
import type { ApiSource } from "@/sources/types";

export function HomeSourceReady({ source }: { source: ApiSource }) {
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("homeflix:source-ready", { detail: { source } }));
  }, [source]);

  return null;
}
