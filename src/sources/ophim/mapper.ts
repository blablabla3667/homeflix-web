import { asNumber, asString, asStringList, readArray, readRecord } from "@/sources/fetcher";
import { isDirectMediaUrl, type EpisodeServer, type Movie, type MovieDetail, type MoviePage } from "@/sources/types";
import type { OPhimDetailResponse, OPhimListResponse } from "@/sources/ophim/types";

const source = "ophim" as const;
const defaultImageDomain = "https://ophim1.com";

export function mapList(response: OPhimListResponse, page: number): MoviePage {
  const data = response.data || (response as unknown as NonNullable<OPhimListResponse["data"]>);
  const rawItems = response.items || data?.items;
  if (!rawItems) return { page, items: [] };
  
  const imageDomain = normalizeImageDomain(data?.APP_DOMAIN_CDN_IMAGE || defaultImageDomain);
  const pagination = data?.params?.pagination || (response as unknown as { pagination?: { totalItems?: number; totalItemsPerPage?: number } }).pagination;
  const totalItems = asNumber(pagination?.totalItems);
  const perPage = asNumber(pagination?.totalItemsPerPage) || 24;
  return {
    page,
    items: readArray(rawItems).map((item) => mapMovie(readRecord(item, source), imageDomain)).filter((movie) => movie.slug && movie.name),
    totalItems,
    totalPages: totalItems && perPage > 0 ? Math.ceil(totalItems / perPage) : undefined,
  };
}


export function mapDetail(response: OPhimDetailResponse): MovieDetail | null {
  if (!response.movie) return null;
  const movie = response.movie;
  const imageDomain = defaultImageDomain;
  const episodes = readArray(response.episodes).map((server) => {
    const rawServer = readRecord(server, source);
    return {
      name: asString(rawServer.server_name),
      episodes: readArray(rawServer.server_data).map((item) => {
        const raw = readRecord(item, source);
        const directCandidate = normalizeStreamUrl(asString(raw.link_m3u8 || raw.m3u8Url || raw.m3u8));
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
    ...mapMovie(movie, imageDomain),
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
    thumbUrl: resolveOPhimImage(movie.thumb_url, imageDomain),
    posterUrl: resolveOPhimImage(movie.poster_url || movie.thumb_url, imageDomain),
    backdropUrl: resolveOPhimImage(movie.thumb_url || movie.poster_url, imageDomain),
    episodeCurrent: asString(movie.episode_current),
    quality: asString(movie.quality),
    language: asString(movie.lang),
    year: asString(movie.year),
    type: asString(movie.type),
  };
}

function normalizeImageDomain(value: string): string {
  const domain = value.replace(/\/+$/, "");
  try {
    if (isOPhimImageHost(new URL(domain).hostname)) return defaultImageDomain;
  } catch {
    // Keep the configured value when it is not a valid absolute URL.
  }
  return domain.replace(/\/uploads\/movies$/i, "");
}

function resolveOPhimImage(value: unknown, domain: string): string {
  const path = asString(value);
  if (!path) return "";

  try {
    const url = new URL(path);
    if (url.protocol === "http:" || url.protocol === "https:") {
      if (isOPhimImageHost(url.hostname)) return `${defaultImageDomain}${url.pathname}${url.search}`;
      return path;
    }
  } catch {
    // Relative paths are resolved against the OPhim image host below.
  }

  const relativePath = path.replace(/^\/+/, "");
  const imagePath = /^uploads\/movies(?:\/|$)/i.test(relativePath)
    ? relativePath
    : `uploads/movies/${relativePath}`;
  return `${domain.replace(/\/+$/, "")}/${imagePath}`;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isOPhimImageHost(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return normalized === "img.ophim.live" || normalized === "img.ophimimg.com" || normalized === "ophim1.com";
}

function normalizeStreamUrl(value: string): string {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && /^vip\.opstream\d+\.com$/i.test(url.hostname)) url.protocol = "http:";
    return url.toString();
  } catch {
    return value;
  }
}
