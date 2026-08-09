import { cookies } from "next/headers";
import type { Metadata } from "next";
import { HomeSourceClientPage } from "@/components/home-nguonc-client-page";
import { defaultSourceCookieKey, sourceFromCookie } from "@/services/settings/settings-storage";
import { isApiSource, type ApiSource } from "@/sources/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams?: Promise<{ source?: string }> }): Promise<Metadata> {
  const params = searchParams ? await searchParams : {};
  return { title: params.source && isApiSource(params.source) ? `Trang chủ · ${params.source}` : "Trang chủ" };
}

export default async function HomePage({ searchParams }: { searchParams?: Promise<{ source?: string }> }) {
  const resolvedParams = searchParams ? await searchParams : {};
  const cookieStore = await cookies();
  const requestedSource = resolvedParams.source || "";
  const source: ApiSource = isApiSource(requestedSource)
    ? requestedSource
    : sourceFromCookie(cookieStore.get(defaultSourceCookieKey)?.value);

  return <HomeSourceClientPage source={source} />;
}
