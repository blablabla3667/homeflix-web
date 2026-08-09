import { cleanParams, fetchSourceJson } from "@/sources/fetcher";
import type { MovieDetail, MoviePage, MovieSourceClient } from "@/sources/types";
import type { KkPhimDetailResponse, KkPhimListResponse } from "@/sources/kkphim/types";
import { mapDetail, mapLegacyList, mapV1List } from "@/sources/kkphim/mapper";

const baseUrl = "https://phimapi.com";
const legacyListTypes = new Set(["phim-bo", "phim-le", "tv-shows", "hoat-hinh"]);

export const kkphimClient: MovieSourceClient = {
  source: "kkphim",

  async getNewMovies({ page = 1 } = {}): Promise<MoviePage> {
    const response = await fetchSourceJson<KkPhimListResponse>(`${baseUrl}/danh-sach/phim-moi-cap-nhat-v3?page=${page}`, {}, "kkphim");
    return mapLegacyList(response, page);
  },

  async getMoviesByCategory({ slug, page = 1 }): Promise<MoviePage> {
    if (slug === "phim-moi-cap-nhat") return this.getNewMovies({ page });
    const response = await fetchSourceJson<KkPhimListResponse>(`${baseUrl}/danh-sach/${encodeURIComponent(slug)}?page=${page}`, {}, "kkphim");
    return mapLegacyList(response, page);
  },

  async getFilteredMovies({ formatId, genreId, countryId, yearId, sort = "new", page = 1 } = {}): Promise<MoviePage> {
    const type = formatId?.trim();
    const path = type && legacyListTypes.has(type) ? `/v1/api/danh-sach/${encodeURIComponent(type)}` : "/v1/api/danh-sach";
    const supportedSorts = new Set(["modified.time", "year", "_id"]);
    const query = new URLSearchParams(cleanParams({ page, sort_field: supportedSorts.has(sort) ? sort : "modified.time", sort_type: "desc", category: genreId, country: countryId, year: yearId }));
    const response = await fetchSourceJson<KkPhimListResponse>(`${baseUrl}${path}?${query}`, {}, "kkphim");
    return mapV1List(response, page);
  },

  async searchMovies({ keyword, page = 1 }): Promise<MoviePage> {
    const response = await fetchSourceJson<KkPhimListResponse>(`${baseUrl}/v1/api/tim-kiem?keyword=${encodeURIComponent(keyword)}&page=${page}`, {}, "kkphim");
    return mapV1List(response, page);
  },

  async getMovieDetail({ slug }): Promise<MovieDetail | null> {
    const response = await fetchSourceJson<KkPhimDetailResponse>(`${baseUrl}/phim/${encodeURIComponent(slug)}`, {}, "kkphim");
    return mapDetail(response);
  },
};
