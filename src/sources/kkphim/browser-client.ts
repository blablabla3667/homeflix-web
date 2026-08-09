import { mapLegacyList, mapV1List } from "@/sources/kkphim/mapper";
import type { KkPhimListResponse } from "@/sources/kkphim/types";
import type { MoviePage } from "@/sources/types";

const baseUrl = "https://phimapi.com";
const legacyListTypes = new Set(["phim-bo", "phim-le", "tv-shows", "hoat-hinh"]);

export async function fetchKkphimBrowserMovies(params: URLSearchParams, signal: AbortSignal): Promise<MoviePage> {
  const page = readPage(params.get("page"));
  const action = params.get("action") || "new";
  const url = new URL(baseUrl);
  const query = new URLSearchParams({ page: String(page) });
  let mapResponse: (response: KkPhimListResponse, currentPage: number) => MoviePage = mapLegacyList;

  if (action === "category") {
    const slug = params.get("slug")?.trim();
    if (!slug) throw new Error("Thiếu category slug KKPhim.");
    url.pathname = slug === "phim-moi-cap-nhat" ? "/danh-sach/phim-moi-cap-nhat-v3" : `/danh-sach/${encodeURIComponent(slug)}`;
  } else if (action === "search") {
    const keyword = params.get("keyword")?.trim();
    if (!keyword) throw new Error("Thiếu từ khóa tìm kiếm KKPhim.");
    url.pathname = "/v1/api/tim-kiem";
    query.set("keyword", keyword);
    mapResponse = mapV1List;
  } else if (action === "filter") {
    const format = params.get("formatId") || "";
    url.pathname = format && legacyListTypes.has(format) ? `/v1/api/danh-sach/${encodeURIComponent(format)}` : "/v1/api/danh-sach";
    query.set("sort_field", params.get("sort") || "modified.time");
    query.set("sort_type", "desc");
    appendIfPresent(query, "category", params.get("genreId"));
    appendIfPresent(query, "country", params.get("countryId"));
    appendIfPresent(query, "year", params.get("yearId"));
    mapResponse = mapV1List;
  } else {
    url.pathname = "/danh-sach/phim-moi-cap-nhat-v3";
  }

  url.search = query.toString();
  const response = await fetch(url, { signal, cache: "no-store", headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`KKPhim direct request failed with ${response.status}`);
  return mapResponse(await response.json() as KkPhimListResponse, page);
}

function appendIfPresent(params: URLSearchParams, key: string, value: string | null) {
  if (value?.trim()) params.set(key, value.trim());
}

function readPage(value: string | null): number {
  const page = Number(value || "1");
  return Number.isInteger(page) && page > 0 ? page : 1;
}
