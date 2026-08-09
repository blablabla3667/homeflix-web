import { fetchKkphimBrowserMovies } from "@/sources/kkphim/browser-client";
import { fetchNguoncBrowserMovies, type BrowserMovieRequest } from "@/sources/nguonc/browser-client";
import { fetchOphimBrowserMovies } from "@/sources/ophim/browser-client";
import type { ApiSource, MoviePage } from "@/sources/types";

export async function fetchBrowserCatalog(source: ApiSource, params: URLSearchParams, signal: AbortSignal): Promise<MoviePage> {
  if (source === "ophim") return fetchOphimBrowserMovies(params, signal);
  if (source === "kkphim") return fetchKkphimBrowserMovies(params, signal);
  const request = toNguoncBrowserRequest(params, signal);
  if (!request) throw new Error("Bộ lọc NguonC này cần AJAX server-side.");
  return fetchNguoncBrowserMovies(request);
}

function toNguoncBrowserRequest(params: URLSearchParams, signal: AbortSignal): BrowserMovieRequest | null {
  const page = readPage(params.get("page"));
  const action = params.get("action");
  if (action === "new") return { action, page, signal };
  if (action === "category") {
    const slug = params.get("slug")?.trim();
    if (slug) return { action, slug, page, signal };
  }
  if (action === "search") {
    const keyword = params.get("keyword")?.trim();
    if (keyword) return { action, keyword, page, signal };
  }
  if (action === "filter") {
    const formatId = params.get("formatId") || "";
    const hasOtherFilter = Boolean(params.get("genreId") || params.get("countryId") || params.get("yearId"));
    const sort = params.get("sort") || "";
    const categorySlug = ({ "3": "phim-bo", "4": "phim-le", "5": "tv-shows", "hoat-hinh": "hoat-hinh" } as Record<string, string>)[formatId];
    if (categorySlug && !hasOtherFilter && (!sort || sort === "new")) return { action: "category", slug: categorySlug, page, signal };
  }
  return null;
}

function readPage(value: string | null): number {
  const page = Number(value || "1");
  return Number.isInteger(page) && page > 0 ? page : 1;
}
