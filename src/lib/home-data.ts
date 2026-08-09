import { movieSources } from "@/sources/registry";
import { apiSources, type ApiSource, type Movie } from "@/sources/types";

export async function getHomeData(sourceParam?: ApiSource) {
  const activeSource: ApiSource = (sourceParam && apiSources.includes(sourceParam)) ? sourceParam : "nguonc";
  const client = movieSources[activeSource] || movieSources.nguonc;

  // Fetch categorized movies in parallel from the chosen active source
  const [newMoviesRes, newMoviesPage2Res, seriesRes, singleRes, animeRes] = await Promise.allSettled([
    client.getNewMovies({ page: 1 }),
    client.getNewMovies({ page: 2 }),
    client.getMoviesByCategory({ slug: "phim-bo", page: 1 }).catch(() => client.getNewMovies({ page: 3 })),
    client.getMoviesByCategory({ slug: "phim-le", page: 1 }).catch(() => client.getNewMovies({ page: 4 })),
    client.getMoviesByCategory({ slug: "hoat-hinh", page: 1 }).catch(() => client.getNewMovies({ page: 5 })),
  ]);

  const newMovies = newMoviesRes.status === "fulfilled" ? newMoviesRes.value.items : [];
  const newMoviesPage2 = newMoviesPage2Res.status === "fulfilled" ? newMoviesPage2Res.value.items : [];
  const seriesMovies = seriesRes.status === "fulfilled" ? seriesRes.value.items : [];
  const singleMovies = singleRes.status === "fulfilled" ? singleRes.value.items : [];
  const animeMovies = animeRes.status === "fulfilled" ? animeRes.value.items : [];

  const allActiveMovies = dedupeMovies([...newMovies, ...newMoviesPage2, ...seriesMovies, ...singleMovies, ...animeMovies]);
  const first = allActiveMovies[0];
  // The catalog is the critical path for the homepage. A slow detail/HTML request
  // must not make a Netlify serverless render wait until its function timeout.
  const featuredDetail = first ? await withTimeout(client.getMovieDetail({ slug: first.slug }), 3_500) : null;
  const featuredHasEpisodes = Boolean(featuredDetail?.episodes.some((server) => server.episodes.length > 0));
  const featured: Movie | null = first ? {
    ...first,
    ...(featuredDetail?.description ? { description: cleanDescription(featuredDetail.description) } : {}),
    backdropUrl: featuredDetail?.backdropUrl || first.backdropUrl || first.posterUrl,
  } : null;

  return {
    activeSource,
    featured,
    featuredHasEpisodes,
    newReleases: newMovies.slice(0, 12),
    trendingMovies: newMoviesPage2.slice(0, 10),
    seriesMovies: seriesMovies.length ? seriesMovies.slice(0, 12) : allActiveMovies.slice(0, 10),
    singleMovies: singleMovies.length ? singleMovies.slice(0, 12) : allActiveMovies.slice(5, 15),
    animeMovies: animeMovies.length ? animeMovies.slice(0, 12) : allActiveMovies.slice(10, 20),
  };
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function dedupeMovies(movies: Movie[]) {
  const seen = new Set<string>();
  return movies.filter((movie) => {
    const key = `${movie.source}:${movie.slug}`;
    if (!movie.slug || !movie.posterUrl || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function cleanDescription(value: string) {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}
