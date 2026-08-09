"use client";

import { useEffect, useState } from "react";
import { CircleNotch, WarningCircle } from "@phosphor-icons/react";
import { MovieDetailView } from "@/features/movie/movie-detail-view";
import { PlayerPage } from "@/features/player/player-page";
import { fetchBrowserMovieDetail } from "@/sources/browser-detail-client";
import type { ApiSource, MovieDetail } from "@/sources/types";

type BrowserMovieDetailProps = {
  source: ApiSource;
  slug: string;
  mode: "detail" | "watch";
  initialEpisode?: string;
  fallbackMessage?: string;
};

export function BrowserMovieDetail({ source, slug, mode, initialEpisode, fallbackMessage }: BrowserMovieDetailProps) {
  const [state, setState] = useState<{ status: "loading" | "ready" | "error"; movie: MovieDetail | null; error: string }>({ status: "loading", movie: null, error: "" });

  useEffect(() => {
    const controller = new AbortController();
    void fetchBrowserMovieDetail(source, slug, controller.signal)
      .then((movie) => {
        if (!movie) throw new Error("Nguồn không trả về thông tin phim.");
        document.title = mode === "watch" && initialEpisode ? `${movie.name} · ${initialEpisode} | HomeFlix` : `${movie.name} | HomeFlix`;
        setState({ status: "ready", movie, error: "" });
      })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setState({ status: "error", movie: null, error: reason instanceof Error ? reason.message : "Không thể tải trực tiếp dữ liệu phim." });
      });
    return () => controller.abort();
  }, [initialEpisode, mode, slug, source]);

  if (state.status === "loading") {
    return <main className="hf-route-loading" aria-busy="true"><CircleNotch size={30} className="animate-spin" /><strong>Đang tải dữ liệu trực tiếp</strong><span>Đang kết nối tới {source.toUpperCase()} từ trình duyệt.</span></main>;
  }
  if (state.status === "error" || !state.movie) {
    return <main className="hf-route-loading"><WarningCircle size={30} /><strong>Không tải được dữ liệu phim</strong><span>{state.error || fallbackMessage || "Nguồn phim chưa phản hồi."}</span><button type="button" className="hf-button hf-button--primary" onClick={() => window.location.reload()}>Thử lại</button></main>;
  }
  if (mode === "watch") return <PlayerPage movie={toPlayerMovie(state.movie)} initialEpisode={initialEpisode} />;
  return <MovieDetailView movie={state.movie} />;
}

function toPlayerMovie(movie: MovieDetail): MovieDetail {
  return {
    ...movie,
    episodes: movie.episodes.map((server) => ({
      name: server.name,
      episodes: server.episodes.map((episode) => ({
        name: episode.name,
        ...(episode.slug ? { slug: episode.slug } : {}),
        ...(episode.m3u8Url ? { m3u8Url: episode.m3u8Url } : {}),
        ...(episode.embedUrl ? { embedUrl: episode.embedUrl } : {}),
      })),
    })),
  };
}
