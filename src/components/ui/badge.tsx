import type { ReactNode } from "react";

export type BadgeTone = "accent" | "success" | "warning" | "danger" | "neutral";

export function Badge({ tone = "neutral", className = "", children }: { tone?: BadgeTone; className?: string; children: ReactNode }) {
  const toneClass = tone === "neutral" ? "" : `hf-badge--${tone}`;
  return <span className={`hf-badge ${toneClass} ${className}`.trim()}>{children}</span>;
}
