import { mapDetail as mapKkphimDetail } from "@/sources/kkphim/mapper";
import type { KkPhimDetailResponse } from "@/sources/kkphim/types";
import { mapDetail as mapNguoncDetail } from "@/sources/nguonc/mapper";
import type { NguonCDetailResponse } from "@/sources/nguonc/types";
import { mapDetail as mapOphimDetail } from "@/sources/ophim/mapper";
import type { OPhimDetailResponse } from "@/sources/ophim/types";
import type { ApiSource, MovieDetail } from "@/sources/types";

const detailUrls: Record<ApiSource, (slug: string) => string> = {
  nguonc: (slug) => `https://phim.nguonc.com/api/film/${encodeURIComponent(slug)}`,
  ophim: (slug) => `https://ophim1.com/phim/${encodeURIComponent(slug)}`,
  kkphim: (slug) => `https://phimapi.com/phim/${encodeURIComponent(slug)}`,
};

export async function fetchBrowserMovieDetail(source: ApiSource, slug: string, signal?: AbortSignal): Promise<MovieDetail | null> {
  const response = await fetch(detailUrls[source](slug), {
    signal,
    cache: "no-store",
    headers: { Accept: "application/json, text/plain, */*" },
  });
  if (!response.ok) throw new Error(`${source.toUpperCase()} direct detail failed with ${response.status}`);
  const payload = await response.json() as unknown;
  if (source === "nguonc") return mapNguoncDetail(payload as NguonCDetailResponse);
  if (source === "ophim") return mapOphimDetail(payload as OPhimDetailResponse);
  return mapKkphimDetail(payload as KkPhimDetailResponse);
}
