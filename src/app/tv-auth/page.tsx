import { Suspense } from "react";
import type { Metadata } from "next";
import { TvActivatePage } from "@/features/tv/tv-activate-page";

export const metadata: Metadata = { title: "Kích hoạt TV" };

export default function TvAuthAliasRoute() {
  return <Suspense fallback={<main className="hf-tv-auth-page" aria-busy="true" />}><TvActivatePage /></Suspense>;
}
