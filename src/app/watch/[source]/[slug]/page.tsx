import type { Metadata } from "next";
import { cache } from "react";
import { RoutePlaceholder } from "@/components/route-placeholder";
import { PlayerPage } from "@/features/player/player-page";
import { getMovieSource } from "@/sources/registry";
import { isApiSource, type MovieDetail } from "@/sources/types";

const getMovieDetail = cache(async (source: "nguonc" | "ophim" | "kkphim", slug: string) => getMovieSource(source).getMovieDetail({ slug }));

export async function generateMetadata({ params, searchParams }: { params: Promise<{ source: string; slug: string }>; searchParams: Promise<{ episode?: string }> }): Promise<Metadata> {
  const { source, slug } = await params;
  const query = await searchParams;
  if (!isApiSource(source)) return { title: "Player không tồn tại" };
  try {
    const movie = await getMovieDetail(source, slug);
    if (!movie) return { title: "Không tìm thấy phim" };
    const episode = query.episode?.trim();
    return { title: episode ? `${movie.name} · ${episode}` : movie.name };
  } catch {
    return { title: "HomeFlix" };
  }
}

export default async function WatchPage({ params, searchParams }: { params: Promise<{ source: string; slug: string }>; searchParams: Promise<{ episode?: string }> }) {
  const { source, slug } = await params;
  const query = await searchParams;
  if (!isApiSource(source)) return <RoutePlaceholder eyebrow="Player" title="Nguồn không hợp lệ" description="Source này chưa được đăng ký trong HomeFlix." />;
  let movie = null;
  let errorMessage = "";
  try {
    movie = await getMovieDetail(source, slug);
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : "Nguồn đang tạm thời không phản hồi.";
  }
  if (errorMessage) return <RoutePlaceholder eyebrow={`${source} / player`} title="Không tải được player" description={errorMessage} />;
  if (!movie) return <RoutePlaceholder eyebrow={`${source} / player`} title="Không tìm thấy phim" description="Nguồn không trả về episode cho slug này." />;
  return <PlayerPage movie={toPlayerMovie(movie)} initialEpisode={query.episode} />;
}

function toPlayerMovie(movie: MovieDetail): MovieDetail {
  return {
    ...movie,
    episodes: movie?.episodes.map((server) => ({
      name: server.name,
      episodes: server.episodes.map((episode) => ({
        name: episode.name,
        ...(episode.slug ? { slug: episode.slug } : {}),
      })),
    })),
  };
}
