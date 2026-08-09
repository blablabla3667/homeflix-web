import { mapList } from "@/sources/ophim/mapper";
import type { OPhimListResponse } from "@/sources/ophim/types";
import type { MoviePage } from "@/sources/types";

const baseUrl = "https://ophim1.com";

export async function fetchOphimBrowserMovies(params: URLSearchParams, signal: AbortSignal): Promise<MoviePage> {
  const page = readPage(params.get("page"));
  const action = params.get("action") || "new";
  const url = new URL(baseUrl);
  const query = new URLSearchParams({ page: String(page) });

  if (action === "category") {
    const slug = params.get("slug")?.trim();
    if (!slug) throw new Error("Thiếu category slug OPhim.");
    url.pathname = `/v1/api/danh-sach/${encodeURIComponent(slug)}`;
  } else if (action === "search") {
    const keyword = params.get("keyword")?.trim();
    if (!keyword) throw new Error("Thiếu từ khóa tìm kiếm OPhim.");
    url.pathname = "/v1/api/tim-kiem";
    query.set("keyword", keyword);
  } else if (action === "filter") {
    const formatPaths: Record<string, string> = { series: "phim-bo", single: "phim-le", tvshows: "tv-shows", hoathinh: "hoat-hinh" };
    const format = params.get("formatId") || "";
    url.pathname = `/v1/api/danh-sach/${formatPaths[format] || "phim-moi"}`;
    appendIfPresent(query, "sort_field", params.get("sort"));
    appendIfPresent(query, "sort_type", params.get("sort") ? "desc" : null);
    appendIfPresent(query, "category", params.get("genreId"));
    appendIfPresent(query, "country", params.get("countryId"));
    appendIfPresent(query, "year", params.get("yearId"));
  } else {
    url.pathname = "/v1/api/danh-sach/phim-moi";
  }

  url.search = query.toString();
  const response = await fetch(url, { signal, cache: "no-store", headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`OPhim direct request failed with ${response.status}`);
  return mapList(await response.json() as OPhimListResponse, page);
}

function appendIfPresent(params: URLSearchParams, key: string, value: string | null) {
  if (value?.trim()) params.set(key, value.trim());
}

function readPage(value: string | null): number {
  const page = Number(value || "1");
  return Number.isInteger(page) && page > 0 ? page : 1;
}
