export function ProgressBar({ value, max = 100, label }: { value: number; max?: number; label?: string }) {
  const percentage = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div className="hf-progress-bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <span className="hf-progress-bar__fill" style={{ width: `${percentage}%` }} />
    </div>
  );
}
