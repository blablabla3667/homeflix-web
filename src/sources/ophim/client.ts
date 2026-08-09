import { cleanParams, fetchSourceJson } from "@/sources/fetcher";
import type { MovieDetail, MoviePage, MovieSourceClient } from "@/sources/types";
import type { OPhimDetailResponse, OPhimListResponse } from "@/sources/ophim/types";
import { mapDetail, mapList } from "@/sources/ophim/mapper";

const baseUrl = "https://ophim1.com";
const browserRequestInit: RequestInit = {
  headers: {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
  },
};

export const ophimClient: MovieSourceClient = {
  source: "ophim",

  async getNewMovies({ page = 1 } = {}): Promise<MoviePage> {
    return getList(`/v1/api/danh-sach/phim-moi?page=${page}`, page);
  },

  async getMoviesByCategory({ slug, page = 1 }): Promise<MoviePage> {
    return getList(`/v1/api/danh-sach/${encodeURIComponent(slug)}?page=${page}`, page);
  },

  async getFilteredMovies({ formatId, genreId, countryId, yearId, sort = "new", page = 1 } = {}): Promise<MoviePage> {
    const supportedSorts = new Set(["modified.time", "year", "_id"]);
    const query = new URLSearchParams(cleanParams({ page, sort_field: supportedSorts.has(sort) ? sort : "modified.time", sort_type: "desc", category: genreId, country: countryId, year: yearId }));
    const formatPaths: Record<string, string> = { series: "phim-bo", single: "phim-le", tvshows: "tv-shows", hoathinh: "hoat-hinh" };
    const listFormat = formatId ? formatPaths[formatId] || formatId : "";
    const listPath = listFormat === "phim-bo" || listFormat === "phim-le" || listFormat === "tv-shows" || listFormat === "hoat-hinh"
      ? `/v1/api/danh-sach/${listFormat}`
      : "/v1/api/danh-sach/phim-moi";
    return getList(`${listPath}?${query}`, page);
  },

  async searchMovies({ keyword, page = 1 }): Promise<MoviePage> {
    return getList(`/v1/api/tim-kiem?keyword=${encodeURIComponent(keyword)}&page=${page}`, page);
  },

  async getMovieDetail({ slug }): Promise<MovieDetail | null> {
    const response = await fetchSourceJson<OPhimDetailResponse>(`${baseUrl}/phim/${encodeURIComponent(slug)}`, {}, "ophim");
    return mapDetail(response);
  },
};

async function getList(path: string, page: number): Promise<MoviePage> {
  const response = await fetchSourceJson<OPhimListResponse>(`${baseUrl}${path}`, browserRequestInit, "ophim");
  return mapList(response, page);
}
