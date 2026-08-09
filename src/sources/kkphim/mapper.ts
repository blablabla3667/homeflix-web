import { asNumber, asString, asStringList, readArray, readRecord, resolveImage } from "@/sources/fetcher";
import { isDirectMediaUrl, type EpisodeServer, type Movie, type MovieDetail, type MoviePage } from "@/sources/types";
import type { KkPhimDetailResponse, KkPhimListResponse } from "@/sources/kkphim/types";

const source = "kkphim" as const;
const fallbackImageDomain = "https://phimapi.com/uploads/movies";

export function mapLegacyList(response: KkPhimListResponse, page: number): MoviePage {
  requireSuccess(response);
  const domain = asString(response.pathImage) || fallbackImageDomain;
  return { page, items: readArray(response.items).map((item) => mapMovie(readRecord(item, source), domain)).filter((movie) => movie.slug && movie.name), totalPages: readTotalPages(response.pagination) };
}

export function mapV1List(response: KkPhimListResponse, page: number): MoviePage {
  requireSuccess(response);
  const data = response.data;
  if (!data) throw new Error("KKPhim v1 response is missing data");
  const domain = asString(data.APP_DOMAIN_CDN_IMAGE) || fallbackImageDomain;
  const pagination = data.params?.pagination;
  return { page, items: readArray(data.items).map((item) => mapMovie(readRecord(item, source), domain)).filter((movie) => movie.slug && movie.name), totalPages: readTotalPages(pagination) };
}

export function mapDetail(response: KkPhimDetailResponse): MovieDetail | null {
  requireSuccess(response);
  if (!response.movie) return null;
  const movie = response.movie;
  const episodes = readArray(response.episodes).map((server) => {
    const rawServer = readRecord(server, source);
    return {
      name: asString(rawServer.server_name),
      episodes: readArray(rawServer.server_data).map((item) => {
        const raw = readRecord(item, source);
        const directCandidate = asString(raw.link_m3u8 || raw.m3u8Url || raw.m3u8);
        const embedCandidate = asString(raw.link_embed || raw.embed || raw.embed_url || raw.embedUrl);
        const directUrl = isDirectMediaUrl(directCandidate)
          ? directCandidate
          : isDirectMediaUrl(embedCandidate)
            ? embedCandidate
            : "";
        const embedUrl = isHttpUrl(embedCandidate) && embedCandidate !== directUrl ? embedCandidate : "";
        return {
          name: asString(raw.name),
          slug: asString(raw.slug),
          ...(directUrl ? { m3u8Url: directUrl } : {}),
          ...(embedUrl ? { embedUrl } : {}),
        };
      }).filter((item) => item.name && Boolean(item.m3u8Url || item.embedUrl)),
    } satisfies EpisodeServer;
  }).filter((server) => server.name && server.episodes.length);
  return {
    ...mapMovie(movie, fallbackImageDomain),
    description: asString(movie.content || movie.description),
    genres: asStringList(movie.category || movie.categories || movie.genre),
    countries: asStringList(movie.country || movie.countries),
    actors: asStringList(movie.actor || movie.actors),
    directors: asStringList(movie.director || movie.directors),
    time: asString(movie.time),
    totalEpisodes: asString(movie.episode_total),
    episodes,
  };
}

function mapMovie(movie: Record<string, unknown>, imageDomain: string): Movie {
  return {
    source,
    slug: asString(movie.slug),
    name: asString(movie.name),
    originalName: asString(movie.origin_name),
    originName: asString(movie.origin_name),
    thumbUrl: resolveImage(movie.poster_url || movie.thumb_url, imageDomain),
    posterUrl: resolveImage(movie.thumb_url || movie.poster_url, imageDomain),
    backdropUrl: resolveImage(movie.thumb_url || movie.poster_url, imageDomain),
    episodeCurrent: asString(movie.episode_current),
    quality: asString(movie.quality),
    language: asString(movie.lang),
    year: asString(movie.year),
    type: asString(movie.type),
  };
}

function readTotalPages(pagination: Record<string, unknown> | undefined): number | undefined {
  if (!pagination) return undefined;
  const explicit = asNumber(pagination.totalPages);
  if (explicit && explicit > 0) return explicit;
  const totalItems = asNumber(pagination.totalItems);
  const perPage = asNumber(pagination.totalItemsPerPage) || 24;
  return totalItems && perPage > 0 ? Math.ceil(totalItems / perPage) : undefined;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function requireSuccess(response: KkPhimListResponse | KkPhimDetailResponse) {
  const status = asString(response.status).toLowerCase();
  if (response.status === true || status === "success" || status === "true") return;
  throw new Error(asString(response.message || response.msg) || "KKPhim request failed");
}
