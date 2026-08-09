import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import type { Metadata } from "next";
import { FilmStrip, Info, Play, Popcorn, Sparkle, Television } from "@phosphor-icons/react/dist/ssr";
import { ContinueWatchingRail } from "@/components/continue-watching-rail";
import { HomeHeroBackdrop } from "@/components/home-hero-backdrop";
import { HomeNguoncClientPage } from "@/components/home-nguonc-client-page";
import { HomeSourceReady } from "@/components/home-source-ready";
import { HomeScrollReset } from "@/components/home-scroll-reset";
import { MovieRail } from "@/components/movie-rail";
import { RoutePlaceholder } from "@/components/route-placeholder";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getOptimizedImageUrl } from "@/lib/image-optimizer";
import { getHomeData } from "@/lib/home-data";
import { defaultSourceCookieKey, sourceFromCookie } from "@/services/settings/settings-storage";
import { isApiSource } from "@/sources/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams?: Promise<{ source?: string }> }): Promise<Metadata> {
  const params = searchParams ? await searchParams : {};
  return { title: params.source && isApiSource(params.source) ? `Trang chủ · ${params.source}` : "Trang chủ" };
}

export default async function HomePage({ searchParams }: { searchParams?: Promise<{ source?: string }> }) {
  const resolvedParams = searchParams ? await searchParams : {};
  const cookieStore = await cookies();
  const requestedSource = resolvedParams.source || "";
  const activeSourceParam = isApiSource(requestedSource) ? requestedSource : sourceFromCookie(cookieStore.get(defaultSourceCookieKey)?.value);
  if (activeSourceParam === "nguonc") return <HomeNguoncClientPage />;
  const { activeSource, featured, featuredHasEpisodes, trendingMovies, newReleases, seriesMovies, singleMovies, animeMovies } = await getHomeData(activeSourceParam);

  if (!featured) {
    return <RoutePlaceholder eyebrow="HomeFlix" title="Chưa có dữ liệu phim" description="Nguồn phim chưa trả về danh sách. Hãy thử lại sau ít phút." action="Thử lại" />;
  }

  const heroBackdrop = getOptimizedImageUrl(featured.backdropUrl || featured.posterUrl, { width: 1280, quality: 75 });
  const heroPoster = getOptimizedImageUrl(featured.posterUrl, { width: 480, quality: 80 });

  return (
    <div className="hf-home">
      <HomeScrollReset />
      <HomeSourceReady source={activeSource} />
      <SiteHeader />
      <main id="main-content">
        <section className="hf-home-hero" data-header-scroll-target>
          <HomeHeroBackdrop src={heroBackdrop} />
          <div className="hf-home-hero__inner">
            <div className="hf-home-hero__copy">
              <p className="hf-kicker"><span className="hf-kicker__dot" /> Đề xuất từ {activeSource}</p>
              <h1>{featured.name}</h1>
              {featured.originName ? <p className="hf-home-hero__original">{featured.originName}</p> : null}
              <div className="hf-meta">
                {featured.year ? <span>{featured.year}</span> : null}
                {featured.quality ? <span>{featured.quality}</span> : null}
                {featured.language ? <span>{featured.language}</span> : null}
                {featured.episodeCurrent ? <span className="hf-meta__accent">{featured.episodeCurrent}</span> : null}
              </div>
              <p className="hf-home-hero__description">{featured.description || `Mở trang chi tiết để xem thông tin phim, lịch tập và lựa chọn phát trực tiếp từ nguồn ${activeSource}.`}</p>
              <div className="hf-hero-actions">
                {featuredHasEpisodes ? <Link href={`/watch/${featured.source}/${featured.slug}`} className="hf-button hf-button--primary"><Play size={15} weight="fill" /> Xem ngay</Link> : <button type="button" className="hf-button hf-button--primary" disabled title="Phim chưa có tập để phát"><Play size={15} weight="fill" /> Chưa có tập</button>}
                <Link href={`/movie/${featured.source}/${featured.slug}`} className="hf-button hf-button--quiet"><Info size={15} weight="bold" /> Chi tiết</Link>
              </div>
            </div>
            <div className="hf-feature">
              <div className="hf-feature__poster"><Image src={heroPoster} alt={featured.name} fill priority unoptimized sizes="280px" /></div>
              <div className="hf-feature__caption"><span>Đang nổi bật</span><strong>{featured.name}</strong></div>
            </div>
          </div>
        </section>

        <nav className="hf-shortcuts" aria-label="Lối tắt danh mục">
          <Link href={`/explore?source=${activeSource}`} className="hf-shortcut hf-shortcut--active"><Sparkle size={14} weight="fill" /> Tất cả</Link>
          <Link href={`/explore?source=${activeSource}&type=series`} className="hf-shortcut"><Television size={14} weight="fill" /> Phim bộ</Link>
          <Link href={`/explore?source=${activeSource}&type=single`} className="hf-shortcut"><Popcorn size={14} weight="fill" /> Phim lẻ</Link>
          <Link href={`/explore?source=${activeSource}&type=hoathinh`} className="hf-shortcut"><FilmStrip size={14} weight="fill" /> Hoạt hình</Link>
        </nav>

        <div className="hf-home-content">
          <ContinueWatchingRail />
          <MovieRail eyebrow={`Xếp hạng nguồn ${activeSource}`} title="Đang được xem nhiều" movies={trendingMovies} href={`/explore?source=${activeSource}`} ranked />
          <MovieRail eyebrow="Cập nhật liên tục" title="Phim mới phát hành" movies={newReleases} href={`/explore?source=${activeSource}`} />
          <MovieRail eyebrow="Đang chiếu và trọn bộ" title="Phim bộ nổi bật" movies={seriesMovies} href={`/explore?source=${activeSource}&type=series`} />
          <MovieRail eyebrow="Bom tấn điện ảnh" title="Phim lẻ chọn lọc" movies={singleMovies} href={`/explore?source=${activeSource}&type=single`} />
          <MovieRail eyebrow="Anime và hoạt hình" title="Thế giới hoạt hình" movies={animeMovies} href={`/explore?source=${activeSource}&type=hoathinh`} />
        </div>
      </main>
      <SiteFooter source={activeSource} />
    </div>
  );
}
