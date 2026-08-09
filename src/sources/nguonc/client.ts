import { cleanParams, fetchSourceJson, fetchSourceText, readRecord } from "@/sources/fetcher";
import type { MovieDetail, MoviePage, MovieSourceClient } from "@/sources/types";
import type { NguonCDetailResponse, NguonCFilterResponse, NguonCListResponse } from "@/sources/nguonc/types";
import { mapDetail, mapFilteredHtml, mapList } from "@/sources/nguonc/mapper";

const apiBaseUrl = "https://phim.nguonc.com/api";
const filterPageUrl = "https://phim.nguonc.com/danh-sach-phim";
const fallbackFilterToken = "Jebj1wXFKhwl37wNIrmwjR8pXrdS2zJfeHrpwHot";
type NextRequestInit = RequestInit & { next?: { revalidate?: number } };

// These requests run on the Netlify server, not in a browser. Sending browser-only
// Sec-Fetch/Origin headers makes NguonC's edge protection treat the request as a
// forged same-origin browser request. The mobile app uses the API without them.
const nguoncApiRequestInit: NextRequestInit = {
  next: { revalidate: 120 },
  headers: {
    Accept: "application/json, text/plain, */*",
    "Accept-Language": "vi,en-US;q=0.9,en;q=0.8",
    "User-Agent": "HomeFlix Web/1.0",
  },
};

const nguoncDetailRequestInit: RequestInit = {
  cache: "no-store",
  headers: {
    Accept: "application/json, text/plain, */*",
    "Accept-Language": "vi,en-US;q=0.9,en;q=0.8",
    "User-Agent": "HomeFlix Web/1.0",
  },
};

const nguoncPageRequestInit: RequestInit = {
  cache: "no-store",
  headers: {
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "vi,en-US;q=0.9,en;q=0.8",
    Referer: "https://phim.nguonc.com/",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
  },
};

const nguoncAjaxRequestInit: RequestInit = {
  cache: "no-store",
  headers: {
    Accept: "application/json",
    "Accept-Language": "vi,en-US;q=0.9,en;q=0.8",
    Referer: "https://phim.nguonc.com/",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
  },
};

export const nguoncClient: MovieSourceClient = {
  source: "nguonc",

  async getNewMovies({ page = 1 } = {}): Promise<MoviePage> {
    return withAjaxFallback(
      async () => {
        const response = await fetchSourceJson<NguonCListResponse>(`${apiBaseUrl}/films/phim-moi-cap-nhat?page=${page}`, nguoncApiRequestInit, "nguonc");
        return mapList(response, page);
      },
      () => nguoncClient.getFilteredMovies({ sort: "new", page }),
    );
  },

  async getMoviesByCategory({ slug, page = 1 }): Promise<MoviePage> {
    const fallback = categoryFallback(slug);
    return withAjaxFallback(
      async () => {
        const response = await fetchSourceJson<NguonCListResponse>(`${apiBaseUrl}/films/danh-sach/${encodeURIComponent(slug)}?page=${page}`, nguoncApiRequestInit, "nguonc");
        return mapList(response, page);
      },
      () => fallback ? nguoncClient.getFilteredMovies({ ...fallback, page }) : nguoncClient.getNewMovies({ page }),
    );
  },

  async getFilteredMovies({ formatId, genreId, countryId, yearId, sort = "new", page = 1 } = {}): Promise<MoviePage> {
    const normalizedFormatId = normalizeFormatId(formatId);
    const query = new URLSearchParams(cleanParams({
      load: 1,
      sort_field: normalizeSort(sort),
      page,
      "cats[1]": normalizedFormatId,
      "cats[6]": normalizeId(genreId, genreSlugs),
      "cats[25]": normalizeId(yearId, yearIds),
      "cats[47]": normalizeId(countryId, countrySlugs),
    })).toString();
    const response = await fetchSourceJson<NguonCFilterResponse>(`${filterPageUrl}?${query}`, {
      ...nguoncAjaxRequestInit,
      headers: {
        ...nguoncAjaxRequestInit.headers,
        _token: await getFilterToken(),
        "X-Requested-With": "XMLHttpRequest",
        Accept: "application/json",
      },
    }, "nguonc");
    const block = response.view_up?.find((item) => Array.isArray(item) && (item[0] === "#content" || item[0] === "content")) || response.view_up?.[0];
    const html = Array.isArray(block) && block.length > 1 ? String(block[1] || "") : "";
    return mapFilteredHtml(html, page);
  },

  async searchMovies({ keyword, page = 1 }): Promise<MoviePage> {
    const response = await fetchSourceJson<NguonCListResponse>(`${apiBaseUrl}/films/search?keyword=${encodeURIComponent(keyword)}&page=${page}`, nguoncApiRequestInit, "nguonc");
    return mapList(response, page);
  },

  async getMovieDetail({ slug }): Promise<MovieDetail | null> {
    const [response, html] = await Promise.all([
      fetchSourceJson<NguonCDetailResponse>(`${apiBaseUrl}/film/${encodeURIComponent(slug)}`, nguoncDetailRequestInit, "nguonc"),
      fetchNguoncHtml(`https://phim.nguonc.com/phim/${encodeURIComponent(slug)}`).catch(() => "")
    ]);
    const detail = mapDetail(response);
    if (detail && html) {
      const match = html.match(/src=["'](https:\/\/phim\.nguonc\.com\/public\/images\/Post\/[^"']+)["']/i);
      if (match && match[1]) {
        detail.posterUrl = match[1];
        detail.thumbUrl = match[1];
        detail.backdropUrl = match[1];
      }
    }
    return detail;
  },
};

export function parseNguoncResponse(value: unknown) {
  return readRecord(value, "nguonc");
}

export function fetchNguoncHtml(url: string) {
  return fetchSourceText(url, nguoncPageRequestInit, "nguonc");
}

async function withAjaxFallback(primary: () => Promise<MoviePage>, fallback: () => Promise<MoviePage>): Promise<MoviePage> {
  let primaryResult: MoviePage | null = null;
  let primaryError: unknown;

  try {
    primaryResult = await primary();
    if (primaryResult.items.length > 0) return primaryResult;
  } catch (error) {
    primaryError = error;
  }

  try {
    const fallbackResult = await fallback();
    if (fallbackResult.items.length > 0 || !primaryError) return fallbackResult;
  } catch {
    // Preserve the primary API error below so the route reports the useful source.
  }

  if (primaryResult) return primaryResult;
  throw primaryError instanceof Error ? primaryError : new Error("NguonC không trả về dữ liệu");
}

function categoryFallback(slug: string): { formatId?: string; genreId?: string } | null {
  if (slug === "phim-bo") return { formatId: "phim-bo" };
  if (slug === "phim-le") return { formatId: "phim-le" };
  if (slug === "tv-shows") return { formatId: "tv-shows" };
  if (slug === "dang-chieu") return { formatId: "dang-chieu" };
  if (slug === "hoat-hinh") return { genreId: "hoat-hinh" };
  return null;
}

async function getFilterToken(): Promise<string> {
  try {
    const html = await fetchNguoncHtml("https://phim.nguonc.com/");
    const token = /Hn_Framework\s*=\s*\{[\s\S]*?_token:\s*["']([^"']+)["']/i.exec(html)?.[1]?.trim();
    if (token) return token;
  } catch {
    // Use the last known token when the landing page is temporarily unavailable.
  }
  return fallbackFilterToken;
}

function normalizeFormatId(value?: string): string | undefined {
  const normalized = value?.trim();
  if (!normalized) return undefined;
  return ({ "phim-bo": "3", "phim-le": "4", "tv-shows": "5", "dang-chieu": "163" } as Record<string, string>)[normalized] || normalized;
}

function normalizeId(value: string | undefined, aliases: Record<string, string>): string | undefined {
  const normalized = value?.trim();
  return normalized ? aliases[normalized] || normalized : undefined;
}

function normalizeSort(value: string): string {
  return ["new", "update", "view", "year"].includes(value) ? value : "new";
}

const genreSlugs: Record<string, string> = {
  "hanh-dong": "7", "phieu-luu": "8", "hoat-hinh": "9", "hai-huoc": "10", "hinh-su": "11", "tai-lieu": "12", "chinh-kich": "13", "gia-dinh": "14", "vien-tuong": "15", "lich-su": "16", "kinh-di": "17", "lang-man": "20", "co-trang": "142", "tam-ly": "143", "tinh-cam": "155",
};

const countrySlugs: Record<string, string> = {
  "au-my": "48", "anh": "49", "trung-quoc": "50", "viet-nam": "52", "hong-kong": "71", "han-quoc": "72", "nhat-ban": "73", "thai-lan": "74", "an-do": "96",
};

const yearIds: Record<string, string> = {
  "2026": "166", "2025": "164", "2024": "79", "2023": "46", "2022": "45", "2021": "44", "2020": "43", "2019": "42", "2018": "41", "2017": "40", "2016": "39", "2015": "38", "2014": "37", "2013": "36",
};
