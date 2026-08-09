import type { ReactNode } from "react";

export type BadgeTone = "quality" | "language" | "episode" | "live";

export function Badge({ tone = "language", children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={`hf-badge hf-badge--${tone}`}>{children}</span>;
}
