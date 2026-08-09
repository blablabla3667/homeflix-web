"use client";

import Link from "next/link";
import { ArrowClockwise, ArrowRight, CaretLeft, CaretRight, FilmStrip, WarningCircle } from "@phosphor-icons/react";
import { useId, useRef } from "react";
import type { Movie } from "@/sources/types";
import { MovieCard } from "@/components/movie-card";
import { EmptyState } from "@/components/ui/empty-state";

type MovieRailProps = {
  title: string;
  eyebrow?: string;
  movies: Movie[];
  href?: string;
  ranked?: boolean;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
};

export function MovieRail({ title, eyebrow, movies, href = "/explore", ranked = false, loading = false, error = "", onRetry }: MovieRailProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const headingId = useId();

  const handleScroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const offset = Math.max(420, scrollRef.current.clientWidth * 0.82);
    scrollRef.current.scrollBy({ left: direction === "left" ? -offset : offset, behavior: "smooth" });
  };

  return (
    <section className={`hf-rail ${loading || error || !movies.length ? "hf-rail--state" : ""}`} aria-labelledby={headingId}>
      <div className="hf-rail__heading">
        <div className="hf-rail__heading-copy">
          {eyebrow ? <p className="hf-rail__eyebrow">{eyebrow}</p> : null}
          <h2 id={headingId}>{title}</h2>
        </div>
        {!loading && !error && movies.length ? <div className="hf-rail__controls">
          <button type="button" onClick={() => handleScroll("left")} aria-label={`Cuộn ${title} sang trái`}><CaretLeft size={15} weight="bold" /></button>
          <button type="button" onClick={() => handleScroll("right")} aria-label={`Cuộn ${title} sang phải`}><CaretRight size={15} weight="bold" /></button>
          <Link href={href} className="hf-section-link">Xem tất cả <ArrowRight size={13} weight="bold" /></Link>
        </div> : null}
        {!loading && !error && movies.length ? <Link href={href} className="hf-section-link hf-rail__mobile-link">Tất cả <ArrowRight size={13} weight="bold" /></Link> : null}
      </div>
      {loading ? <div className="hf-rail__track hf-rail__track--skeleton" aria-label={`Đang tải ${title}`}>
        {Array.from({ length: 6 }, (_, index) => <div key={index} className="hf-rail__item"><div className="hf-rail__skeleton hf-skeleton" /></div>)}
      </div> : null}
      {!loading && error ? <EmptyState icon={<WarningCircle size={24} weight="duotone" />} title="Không tải được danh sách" description={error} action={onRetry ? <button type="button" className="hf-button hf-button--quiet" onClick={onRetry}><ArrowClockwise size={15} weight="bold" /> Thử lại</button> : undefined} /> : null}
      {!loading && !error && !movies.length ? <EmptyState icon={<FilmStrip size={24} weight="duotone" />} title="Chưa có phim trong mục này" description="Nguồn phim chưa trả về nội dung phù hợp. Hãy thử lại sau hoặc mở thư viện phim." action={<Link href={href} className="hf-button hf-button--quiet"><ArrowRight size={15} weight="bold" /> Mở thư viện</Link>} /> : null}
      {!loading && !error && movies.length ? <div ref={scrollRef} className="hf-rail__track">
        {movies.map((movie, index) => (
          <div key={`${movie.source}-${movie.slug}`} className="hf-rail__item">
            {ranked ? <span className="hf-rail__rank" aria-hidden="true">{index + 1}</span> : null}
            <MovieCard movie={movie} />
          </div>
        ))}
      </div> : null}
    </section>
  );
}
