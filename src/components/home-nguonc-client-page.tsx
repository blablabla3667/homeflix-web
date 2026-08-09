"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CircleNotch, FilmStrip, Info, Play, Popcorn, Sparkle, Television, WarningCircle } from "@phosphor-icons/react";
import { ContinueWatchingRail } from "@/components/continue-watching-rail";
import { HomeHeroBackdrop } from "@/components/home-hero-backdrop";
import { HomeSourceReady } from "@/components/home-source-ready";
import { HomeScrollReset } from "@/components/home-scroll-reset";
import { MovieRail } from "@/components/movie-rail";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getOptimizedImageUrl } from "@/lib/image-optimizer";
import { fetchBrowserCatalog } from "@/sources/browser-catalog-client";
import type { ApiSource, Movie } from "@/sources/types";

type RemoteHomeData = {
  featured: Movie;
  featuredHasEpisodes: boolean;
  newReleases: Movie[];
  trendingMovies: Movie[];
  seriesMovies: Movie[];
  singleMovies: Movie[];
  animeMovies: Movie[];
};

type RemoteHomeState =
  | { status: "loading"; data: null; error: string }
  | { status: "ready"; data: RemoteHomeData; error: string }
  | { status: "error"; data: null; error: string };

const sourceLabels: Record<ApiSource, string> = { nguonc: "NguonC", ophim: "OPhim", kkphim: "KKPhim" };

export function HomeSourceClientPage({ source }: { source: ApiSource }) {
  const [retryKey, setRetryKey] = useState(0);
  const [state, setState] = useState<RemoteHomeState>({ status: "loading", data: null, error: "" });

  useEffect(() => {
    const controller = new AbortController();
    void loadRemoteHome(source, controller.signal)
      .then((nextData) => {
        setState({ status: "ready", data: nextData, error: "" });
        window.dispatchEvent(new CustomEvent("homeflix:source-ready", { detail: { source } }));
      })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setState({ status: "error", data: null, error: reason instanceof Error ? reason.message : `Không thể tải dữ liệu ${sourceLabels[source]}.` });
      });
    return () => controller.abort();
  }, [retryKey, source]);

  const loading = state.status === "loading";
  const data = state.status === "ready" ? state.data : null;
  const error = state.status === "error" ? state.error : "";
  const retry = () => {
    setState({ status: "loading", data: null, error: "" });
    setRetryKey((value) => value + 1);
  };

  return <div className="hf-home">
    <HomeScrollReset source={source} ready={state.status !== "loading"} />
    <SiteHeader />
    {loading ? <main id="main-content" className="hf-route-loading"><CircleNotch size={28} className="animate-spin" /><span>Đang tải thư viện {sourceLabels[source]}...</span></main> : error || !data ? <main id="main-content" className="hf-route-loading"><WarningCircle size={30} /><strong>Không tải được dữ liệu {sourceLabels[source]}</strong><span>{error || `${sourceLabels[source]} chưa trả về danh sách phim.`}</span><button type="button" className="hf-button hf-button--primary" onClick={retry}>Thử lại</button></main> : <HomeRemoteContent data={data} source={source} />}
    <SiteFooter source={source} />
  </div>;
}

export function HomeNguoncClientPage() {
  return <HomeSourceClientPage source="nguonc" />;
}

function HomeRemoteContent({ data, source }: { data: RemoteHomeData; source: ApiSource }) {
  const { featured, featuredHasEpisodes, trendingMovies, newReleases, seriesMovies, singleMovies, animeMovies } = data;
  const label = sourceLabels[source];
  const heroBackdrop = getOptimizedImageUrl(featured.backdropUrl || featured.posterUrl, { width: 1280, quality: 75 });
  const heroPoster = getOptimizedImageUrl(featured.posterUrl, { width: 480, quality: 80 });

  return <>
    <HomeSourceReady source={source} />
    <main id="main-content">
      <section className="hf-home-hero" data-header-scroll-target>
        <HomeHeroBackdrop src={heroBackdrop} />
        <div className="hf-home-hero__inner">
          <div className="hf-home-hero__copy">
            <p className="hf-kicker"><span className="hf-kicker__dot" /> Đề xuất từ {label}</p>
            <h1>{featured.name}</h1>
            {featured.originName ? <p className="hf-home-hero__original">{featured.originName}</p> : null}
            <div className="hf-meta">
              {featured.year ? <span>{featured.year}</span> : null}
              {featured.quality ? <span>{featured.quality}</span> : null}
              {featured.language ? <span>{featured.language}</span> : null}
              {featured.episodeCurrent ? <span className="hf-meta__accent">{featured.episodeCurrent}</span> : null}
            </div>
            <p className="hf-home-hero__description">{featured.description || `Khám phá nội dung mới từ ${label} và tiếp tục xem trên HomeFlix.`}</p>
            <div className="hf-hero-actions">
              {featuredHasEpisodes ? <Link href={`/watch/${source}/${featured.slug}`} className="hf-button hf-button--primary"><Play size={15} weight="fill" /> Xem ngay</Link> : <button type="button" className="hf-button hf-button--primary" disabled><Play size={15} weight="fill" /> Chưa có tập</button>}
              <Link href={`/movie/${source}/${featured.slug}`} className="hf-button hf-button--quiet"><Info size={15} weight="bold" /> Chi tiết</Link>
            </div>
          </div>
          <div className="hf-feature">
            <div className="hf-feature__poster"><Image src={heroPoster} alt={featured.name} fill priority unoptimized sizes="280px" /></div>
            <div className="hf-feature__caption"><span>Đang nổi bật</span><strong>{featured.name}</strong></div>
          </div>
        </div>
      </section>

      <nav className="hf-shortcuts" aria-label="Lối tắt danh mục">
        <Link href={`/explore?source=${source}`} className="hf-shortcut hf-shortcut--active"><Sparkle size={14} weight="fill" /> Tất cả</Link>
        <Link href={`/explore?source=${source}&type=series`} className="hf-shortcut"><Television size={14} weight="fill" /> Phim bộ</Link>
        <Link href={`/explore?source=${source}&type=single`} className="hf-shortcut"><Popcorn size={14} weight="fill" /> Phim lẻ</Link>
        <Link href={`/explore?source=${source}&type=hoathinh`} className="hf-shortcut"><FilmStrip size={14} weight="fill" /> Hoạt hình</Link>
      </nav>

      <div className="hf-home-content">
        <ContinueWatchingRail />
        <MovieRail eyebrow={`Xếp hạng nguồn ${label}`} title="Đang được xem nhiều" movies={trendingMovies} href={`/explore?source=${source}`} ranked />
        <MovieRail eyebrow="Cập nhật liên tục" title="Phim mới phát hành" movies={newReleases} href={`/explore?source=${source}`} />
        <MovieRail eyebrow="Đang chiếu và trọn bộ" title="Phim bộ nổi bật" movies={seriesMovies} href={`/explore?source=${source}&type=series`} />
        <MovieRail eyebrow="Bom tấn điện ảnh" title="Phim lẻ chọn lọc" movies={singleMovies} href={`/explore?source=${source}&type=single`} />
        <MovieRail eyebrow="Anime và hoạt hình" title="Thế giới hoạt hình" movies={animeMovies} href={`/explore?source=${source}&type=hoathinh`} />
      </div>
    </main>
  </>;
}

async function loadRemoteHome(source: ApiSource, signal: AbortSignal): Promise<RemoteHomeData> {
  const [newResult, pageTwoResult, seriesResult, singleResult, animeResult] = await Promise.all([
    fetchHomeCatalog(source, { action: "new", page: "1" }, signal),
    fetchHomeCatalog(source, { action: "new", page: "2" }, signal),
    fetchHomeCatalog(source, { action: "category", slug: "phim-bo", page: "1" }, signal),
    fetchHomeCatalog(source, { action: "category", slug: "phim-le", page: "1" }, signal),
    fetchHomeCatalog(source, { action: "category", slug: "hoat-hinh", page: "1" }, signal),
  ]);
  const allMovies = dedupeMovies([...newResult.items, ...pageTwoResult.items, ...seriesResult.items, ...singleResult.items, ...animeResult.items]);
  const featured = allMovies[0];
  if (!featured) throw new Error(`${sourceLabels[source]} chưa trả về danh sách phim.`);
  return {
    featured,
    featuredHasEpisodes: Boolean(featured.episodeCurrent),
    newReleases: newResult.items.slice(0, 12),
    trendingMovies: pageTwoResult.items.slice(0, 10),
    seriesMovies: seriesResult.items.slice(0, 12),
    singleMovies: singleResult.items.slice(0, 12),
    animeMovies: animeResult.items.slice(0, 12),
  };
}

async function fetchHomeCatalog(source: ApiSource, values: Record<string, string>, signal: AbortSignal): Promise<{ items: Movie[] }> {
  const params = new URLSearchParams(values);
  try {
    return await fetchBrowserCatalog(source, params, signal);
  } catch (directError) {
    if (signal.aborted) throw directError;
    const response = await fetch(`/api/sources/${source}?${params.toString()}`, { signal, cache: "no-store", headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`${sourceLabels[source]} request failed with ${response.status}`);
    return await response.json() as { items: Movie[] };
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
