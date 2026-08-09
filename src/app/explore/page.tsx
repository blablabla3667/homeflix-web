import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SourceBrowser } from "@/components/source-browser";

export const metadata: Metadata = { title: "Khám phá" };

export default function ExplorePage() {
  return (
    <Suspense fallback={<div className="app-shell" aria-busy="true" />}>
      <div className="app-shell"><SiteHeader /><SourceBrowser mode="explore" /></div>
    </Suspense>
  );
}
