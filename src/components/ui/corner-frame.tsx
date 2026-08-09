export function CornerFrame({ className = "" }: { className?: string }) {
  return (
    <span className={`hf-corner-frame ${className}`.trim()} aria-hidden="true">
      <span className="hf-corner-frame__corner hf-corner-frame__corner--top-left" />
      <span className="hf-corner-frame__corner hf-corner-frame__corner--top-right" />
      <span className="hf-corner-frame__corner hf-corner-frame__corner--bottom-left" />
      <span className="hf-corner-frame__corner hf-corner-frame__corner--bottom-right" />
    </span>
  );
}
