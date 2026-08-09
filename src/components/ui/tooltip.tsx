import type { ReactNode } from "react";

export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  return <span className="hf-tooltip"><span className="hf-tooltip__anchor">{children}</span><span className="hf-tooltip__content" role="tooltip">{label}</span></span>;
}
