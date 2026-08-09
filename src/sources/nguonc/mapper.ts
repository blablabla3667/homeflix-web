import { asNumber, asString, asStringList, readArray, readRecord, resolveImage } from "@/sources/fetcher";
import { isDirectMediaUrl, type EpisodeItem, type EpisodeServer, type Movie, type MovieDetail, type MoviePage } from "@/sources/types";
import type { NguonCDetailResponse, NguonCListResponse } from "@/sources/nguonc/types";

const source = "nguonc" as const;

export function mapList(response: NguonCListResponse, page: number): MoviePage {
  const paginate = response.paginate;
  return {
    page: asNumber(paginate?.current_page) || page,
    items: readArray(response.items).map((item) => mapMovie(readRecord(item, source))).filter((movie) => movie.slug && movie.name),
    totalPages: asNumber(paginate?.total_page),
    totalItems: asNumber(paginate?.total_items),
  };
}

export function mapDetail(response: NguonCDetailResponse): MovieDetail | null {
  if (!response.movie) return null;
  const movie = response.movie;
  const rawServers = readArray(movie.episodes);
  return {
    ...mapMovie(movie),
    description: asString(movie.description || movie.content),
    genres: asStringList(movie.genre || movie.genres),
    countries: asStringList(movie.country || movie.countries),
    actors: asStringList(movie.casts || movie.actor),
    directors: asStringList(movie.director),
    time: asString(movie.time),
    totalEpisodes: asString(movie.total_episodes || movie.episode_total),
    episodes: rawServers.map((server) => mapEpisodeServer(readRecord(server, source))).filter((server) => server.name && server.episodes.length),
  };
}

export function mapFilteredHtml(html: string, page: number): MoviePage {
  const items: Movie[] = [];
  const rowPattern = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  for (const match of html.matchAll(rowPattern)) {
    const row = match[1] || "";
    const href = firstMatch(row, /href=["']([^"']*\/phim\/[^"']+)["']/i);
    const slug = slugFromHref(href);
    const name = textFrom(row, /class=["'][^"']*nc-movie-copy[^"']*["'][^>]*>[\s\S]*?<strong[^>]*>([\s\S]*?)<\/strong>/i) || textFrom(row, /<h3[^>]*>([\s\S]*?)<\/h3>/i);
    if (!slug || !name) continue;
    const originalName = textFrom(row, /class=["'][^"']*nc-movie-copy[^"']*["'][^>]*>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/i) || textFrom(row, /<h4[^>]*>([\s\S]*?)<\/h4>/i);
    const dataSrc = firstMatch(row, /data-src=["']([^"']+)["']/i);
    const src = firstMatch(row, /src=["']([^"']+)["']/i);
    const image = (dataSrc || src).replace("data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "");
    const episode = textFrom(row, /class=["'][^"']*(?:nc-status-badge|status)[^"']*["'][^>]*>([\s\S]*?)<\//i);
    items.push({ source, slug, name, originalName, posterUrl: decodeHtml(image), thumbUrl: decodeHtml(image), episodeCurrent: episode });
  }
  return { page, items, totalPages: readMaxPage(html) };
}

function mapMovie(movie: Record<string, unknown>): Movie {
  const poster = resolveImage(movie.poster_url || movie.posterUrl || movie.thumb_url || movie.thumbUrl);
  const thumb = resolveImage(movie.thumb_url || movie.thumbUrl || movie.poster_url || movie.posterUrl);
  return {
    source,
    slug: asString(movie.slug),
    name: asString(movie.name),
    originalName: asString(movie.original_name || movie.origin_name || movie.originalName),
    originName: asString(movie.origin_name || movie.original_name),
    thumbUrl: thumb,
    posterUrl: poster || thumb,
    backdropUrl: thumb || poster,
    episodeCurrent: asString(movie.current_episode || movie.episode_current || movie.currentEpisode),
    quality: asString(movie.quality),
    language: asString(movie.language || movie.lang),
    year: asString(movie.year || movie.release_year || movie.releaseYear) || yearFromDate(movie.created || movie.modified),
    type: asString(movie.type),
  };
}

function yearFromDate(value: unknown): string {
  const match = /\b(19|20)\d{2}\b/.exec(asString(value));
  return match?.[0] || "";
}

function mapEpisodeServer(server: Record<string, unknown>): EpisodeServer {
  const items = readArray(server.items || server.server_data).map((item) => {
    const raw = readRecord(item, source);
    const directCandidate = asString(raw.link_m3u8 || raw.m3u8Url || raw.m3u8);
    const embedCandidate = asString(raw.embed || raw.link_embed || raw.embed_url || raw.embedUrl);
    const directUrl = isDirectMediaUrl(directCandidate)
      ? directCandidate
      : isDirectMediaUrl(embedCandidate)
        ? embedCandidate
        : "";
    const embedUrl = isHttpUrl(embedCandidate) && embedCandidate !== directUrl ? embedCandidate : "";
    const episode: EpisodeItem = {
      name: asString(raw.name),
      slug: asString(raw.slug),
      ...(directUrl ? { m3u8Url: directUrl } : {}),
      ...(embedUrl ? { embedUrl } : {}),
    };
    return episode;
  }).filter((item) => item.name && Boolean(item.m3u8Url || item.embedUrl));
  return { name: asString(server.server_name || server.serverName), episodes: items };
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function textFrom(value: string, pattern: RegExp): string {
  return decodeHtml(firstMatch(value, pattern).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

function firstMatch(value: string, pattern: RegExp): string {
  return pattern.exec(value)?.[1] || "";
}

function slugFromHref(href: string): string {
  const match = /\/phim\/([^/?#"']+)/i.exec(href);
  return match?.[1] || "";
}

function readMaxPage(html: string): number | undefined {
  const hrefPages = [...html.matchAll(/(?:\?|&|&amp;|%3F|%26)page(?:=|%3D)(\d+)/gi)].map((match) => Number(match[1])).filter(Number.isFinite);
  const labelPages = [...html.matchAll(/class=["'][^"']*page-link[^"']*["'][^>]*>\s*(\d+)\s*</gi)].map((match) => Number(match[1])).filter(Number.isFinite);
  const pages = [...hrefPages, ...labelPages];
  return pages.length ? Math.max(...pages) : undefined;
}

function decodeHtml(value: string): string {
  return value.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
}
