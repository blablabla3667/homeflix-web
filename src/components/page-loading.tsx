export function PageLoading({ label = "Đang tải HomeFlix..." }: { label?: string }) {
  return <main className="hf-route-loading" aria-busy="true"><div className="hf-route-loading__brand"><span className="hf-route-loading__mark">H</span><span><i aria-hidden="true" /> HOMEFLIX</span></div><div className="hf-route-loading__skeleton" aria-hidden="true"><span /><span /><span /></div><p>{label}</p></main>;
}
