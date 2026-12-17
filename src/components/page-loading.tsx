import { SpinnerGap } from "@phosphor-icons/react/dist/ssr";

export function PageLoading({ label = "Đang tải HomeFlix..." }: { label?: string }) {
  return (
    <main className="hf-route-loading" aria-busy="true">
      <span className="hf-route-loading__mark">
        <SpinnerGap size={24} className="spin" />
      </span>
      <p>{label}</p>
    </main>
  );
}
