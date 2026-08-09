import { mapList } from "@/sources/nguonc/mapper";
import type { NguonCListResponse } from "@/sources/nguonc/types";
import type { MoviePage } from "@/sources/types";

const apiBaseUrl = "https://phim.nguonc.com/api";

export type BrowserMovieRequest =
  | { action: "new"; page: number; signal?: AbortSignal }
  | { action: "category"; slug: string; page: number; signal?: AbortSignal }
  | { action: "search"; keyword: string; page: number; signal?: AbortSignal };

/**
 * NguonC allows CORS on its public JSON API. This is the browser fallback for
 * deployments whose server function IP is rejected by NguonC's edge (403).
 */
export async function fetchNguoncBrowserMovies(request: BrowserMovieRequest): Promise<MoviePage> {
  const url = new URL(apiBaseUrl);
  if (request.action === "new") {
    url.pathname = "/api/films/phim-moi-cap-nhat";
  } else if (request.action === "category") {
    url.pathname = `/api/films/danh-sach/${encodeURIComponent(request.slug)}`;
  } else {
    url.pathname = "/api/films/search";
    url.searchParams.set("keyword", request.keyword);
  }
  url.searchParams.set("page", String(request.page));

  const response = await fetch(url, {
    signal: request.signal,
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`NguonC direct request failed with ${response.status}`);
  return mapList(await response.json() as NguonCListResponse, request.page);
}
