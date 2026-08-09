export type ApiSource = "nguonc" | "ophim" | "kkphim";

export const apiSources = ["nguonc", "ophim", "kkphim"] as const;

export function isApiSource(value: string): value is ApiSource {
  return apiSources.includes(value as ApiSource);
}

export function isDirectMediaUrl(value?: string): boolean {
  const raw = value?.trim() || "";
  if (!raw) return false;
  try {
    // A number of providers wrap a real manifest in a player URL such as
    // /player/?url=https://.../index.m3u8. Only the URL pathname identifies
    // the resource itself; checking the whole string misclassifies wrappers.
    return /\.(?:m3u8|mp4)$/i.test(new URL(raw).pathname);
  } catch {
    return /\.(?:m3u8|mp4)(?:$|[?#])/i.test(raw);
  }
}

export interface Movie {
  source: ApiSource;
  slug: string;
  name: string;
  originalName?: string;
  thumbUrl?: string;
  originName?: string;
  posterUrl: string;
  backdropUrl?: string;
  description?: string;
  episodeCurrent?: string;
  quality?: string;
  language?: string;
  year?: string;
  type?: string;
}

export interface MoviePage {
  items: Movie[];
  page: number;
  totalPages?: number;
  totalItems?: number;
}

export interface MovieDetail extends Movie {
  genres: string[];
  countries: string[];
  actors?: string[];
  directors?: string[];
  time?: string;
  totalEpisodes?: string | number;
  episodes: EpisodeServer[];
}

export interface EpisodeServer {
  name: string;
  episodes: EpisodeItem[];
}

export interface EpisodeItem {
  name: string;
  slug?: string;
  m3u8Url?: string;
  /** Internal resolver input. This URL is never rendered as a player source. */
  embedUrl?: string;
}

export interface MovieSourceClient {
  source: ApiSource;

  getNewMovies(params?: { page?: number }): Promise<MoviePage>;

  getMoviesByCategory(params: { slug: string; page?: number }): Promise<MoviePage>;

  getFilteredMovies(params?: {
    formatId?: string;
    genreId?: string;
    countryId?: string;
    yearId?: string;
    sort?: string;
    page?: number;
  }): Promise<MoviePage>;

  searchMovies(params: { keyword: string; page?: number }): Promise<MoviePage>;

  getMovieDetail(params: { slug: string }): Promise<MovieDetail | null>;
}
