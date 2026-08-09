import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SourceBrowser } from "@/components/source-browser";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string }> }): Promise<Metadata> {
  const params = await searchParams;
  const query = params.q?.trim();
  return { title: query ? `Tìm kiếm “${query}”` : "Tìm kiếm" };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const params = await searchParams;
  const query = params.q?.trim() || "";
  return (
    <Suspense fallback={<div className="app-shell" aria-busy="true" />}>
      <div className="app-shell"><SiteHeader /><SourceBrowser mode="search" initialQuery={query} /></div>
    </Suspense>
  );
}
