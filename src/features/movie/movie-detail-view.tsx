"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Clock, FilmStrip, User, UserList } from "@phosphor-icons/react";
import { DetailEpisodes } from "@/components/detail-episodes";
import { DetailWatchButton } from "@/components/detail-watch-button";
import { Badge } from "@/components/ui/badge";
import { CornerFrame } from "@/components/ui/corner-frame";
import { FavoriteButton } from "@/features/favorites/favorite-button";
import { getOptimizedImageUrl } from "@/lib/image-optimizer";
import { SiteHeader } from "@/components/site-header";
import type { MovieDetail } from "@/sources/types";

export function MovieDetailView({ movie }: { movie: MovieDetail }) {
  const firstEpisode = movie.episodes.flatMap((server) => server.episodes)[0];
  const description = cleanDescription(movie.description || "Chưa có mô tả chi tiết cho bộ phim này.");
  const episodeCount = movie.episodes.reduce((total, server) => total + server.episodes.length, 0);
  const genres = movie.genres?.filter(Boolean) || [];
  const countries = movie.countries?.filter(Boolean) || [];
  const backdropSource = movie.backdropUrl || movie.thumbUrl || movie.posterUrl;
  const backdropImg = getOptimizedImageUrl(backdropSource, { width: 1440, quality: 76, fallback: "" });
  const optimizedPoster = getOptimizedImageUrl(movie.posterUrl || movie.thumbUrl, { width: 520, quality: 82, fallback: "" });
  const quickFacts = [
    episodeCount ? { label: "Tập phim", value: `${episodeCount} tập` } : null,
    movie.time ? { label: "Thời lượng", value: movie.time } : null,
    movie.year ? { label: "Năm phát hành", value: movie.year } : null,
  ].filter((fact): fact is { label: string; value: string } => Boolean(fact));

  return (
    <div className="hf-detail-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd({
        "@context": "https://schema.org",
        "@type": movie.episodes.length > 1 ? "TVSeries" : "Movie",
        name: movie.name,
        ...(movie.originalName ? { alternateName: movie.originalName } : {}),
        description,
        ...(backdropSource ? { image: [backdropSource] } : {}),
        ...(movie.year ? { dateCreated: String(movie.year) } : {}),
        ...(genres.length ? { genre: genres } : {}),
        ...(movie.actors?.filter(Boolean).length ? { actor: movie.actors.filter(Boolean).map((name) => ({ "@type": "Person", name })) } : {}),
        potentialAction: { "@type": "WatchAction", target: `/watch/${movie.source}/${movie.slug}` },
      }) }} />
      <SiteHeader />
      <main id="main-content" className="hf-detail-main">
        <div className="hf-detail-topline">
          <Link href="/explore" className="hf-detail-back"><ArrowLeft size={15} weight="bold" /> Quay lại khám phá</Link>
          <span className="hf-detail-source"><i aria-hidden="true" /> Nguồn {movie.source}</span>
        </div>

        <section className="hf-detail-hero" data-header-scroll-target style={backdropImg ? { backgroundImage: `url("${backdropImg}")` } : undefined}>
          <div className="hf-detail-hero__scrim" aria-hidden="true" />
          <div className="hf-detail-hero__inner">
            <div className="hf-detail-poster-wrap">
              <div className="hf-detail-poster">
                {optimizedPoster ? <Image src={optimizedPoster} alt={`Poster ${movie.name}`} fill sizes="(max-width: 680px) 142px, 208px" unoptimized /> : <div className="hf-detail-poster__empty"><FilmStrip size={30} weight="duotone" /></div>}
                <CornerFrame />
              </div>
            </div>
            <div className="hf-detail-copy">
              <p className="hf-detail-kicker">Chi tiết phim</p>
              <h1>{movie.name}</h1>
              {movie.originalName ? <p className="hf-detail-original">{movie.originalName}</p> : null}
              {movie.year || movie.quality || movie.language || movie.episodeCurrent ? <div className="hf-detail-meta" aria-label="Thông tin tóm tắt">
                {movie.year ? <span className="hf-detail-meta__year">{movie.year}</span> : null}
                {movie.quality ? <Badge tone="quality">{movie.quality}</Badge> : null}
                {movie.language ? <Badge tone="language">{movie.language}</Badge> : null}
                {movie.episodeCurrent ? <Badge tone="episode">{movie.episodeCurrent}</Badge> : null}
              </div> : null}
              <p className="hf-detail-description">{description}</p>
              <div className="hf-detail-actions">
                <DetailWatchButton source={movie.source} slug={movie.slug} episodes={movie.episodes} firstEpisode={firstEpisode?.name} />
                <FavoriteButton movie={movie} />
              </div>
            </div>
            {quickFacts.length ? <aside className="hf-detail-quickfacts" aria-label="Thông tin nhanh">{quickFacts.map((fact) => <div key={fact.label}><span>{fact.label}</span><strong>{fact.value}</strong></div>)}</aside> : null}
          </div>
        </section>

        <section className="hf-detail-body">
          <div className="hf-detail-story">
            <div className="hf-detail-section-heading"><p className="hf-detail-eyebrow">Nội dung</p><h2>Một câu chuyện đáng để bắt đầu</h2></div>
            <p className="hf-detail-story__copy">{description}</p>
            <div className="hf-detail-facts">
              <DetailFact icon={<User size={17} />} label="Đạo diễn" value={movie.directors?.filter(Boolean).join(", ") || "Đang cập nhật"} />
              <DetailFact icon={<UserList size={17} />} label="Diễn viên" value={movie.actors?.filter(Boolean).join(", ") || "Đang cập nhật"} />
              <DetailFact icon={<Clock size={17} />} label="Thời lượng" value={movie.time || "Đang cập nhật"} />
            </div>
          </div>
          <aside className="hf-detail-side">
            <div className="hf-detail-side-block"><span>Thể loại</span><div className="hf-detail-tags">{(genres.length ? genres : ["Đang cập nhật"]).map((genre) => <span key={genre}>{genre}</span>)}</div></div>
            <div className="hf-detail-side-block"><span>Quốc gia</span><p>{countries.length ? countries.join(", ") : "Đang cập nhật"}</p></div>
            <div className="hf-detail-side-block"><span>Nguồn phát</span><p className="hf-detail-side__source"><i aria-hidden="true" /> {movie.source.toUpperCase()}</p></div>
          </aside>
        </section>

        <section className="hf-detail-episodes">
          <div className="hf-detail-episodes__heading"><div><p className="hf-detail-eyebrow">Danh sách tập</p><h2>Chọn tập để xem</h2></div><span>{episodeCount ? `${episodeCount} tập` : "Đang cập nhật"}</span></div>
          <DetailEpisodes source={movie.source} slug={movie.slug} servers={movie.episodes} />
          <div className="hf-detail-direct-note"><strong>Phát trực tiếp từ nguồn phim</strong><span>HomeFlix sẽ ưu tiên m3u8 trực tiếp từ nguồn, không sử dụng iframe embed.</span></div>
        </section>
      </main>
    </div>
  );
}

function cleanDescription(value: string): string {
  return value.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>\s*<p[^>]*>/gi, "\n\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/[ \t]+\n/g, "\n").trim();
}

function safeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

function DetailFact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <div className="hf-detail-fact"><span className="hf-detail-fact__icon" aria-hidden="true">{icon}</span><div><span>{label}</span><strong>{value}</strong></div></div>;
}
