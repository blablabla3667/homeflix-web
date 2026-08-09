"use client";

import Image from "next/image";
import Link from "next/link";
import { CaretLeft, CaretRight, Clock, Play, Trash } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { getOptimizedImageUrl } from "@/lib/image-optimizer";
import { listLocalProgress, removeLocalProgress, type LocalWatchProgress } from "@/services/history/history-storage";
import { ProgressBar } from "@/components/ui/progress-bar";

export function ContinueWatchingRail() {
  const { user } = useAuthUser();
  const activeUserId = user?.id || "guest";
  const [history, setHistory] = useState<LocalWatchProgress[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const initialScrollRestoredRef = useRef(false);

  useEffect(() => {
    initialScrollRestoredRef.current = false;
    const load = () => {
      const grouped = listLocalProgress(activeUserId).reduce((accumulator, item) => {
        const key = `${item.source}:${item.slug}`;
        if (!accumulator[key] || new Date(item.watchedAt) > new Date(accumulator[key].watchedAt)) accumulator[key] = item;
        return accumulator;
      }, {} as Record<string, LocalWatchProgress>);
      setHistory(Object.values(grouped).sort((a, b) => b.watchedAt.localeCompare(a.watchedAt)));
    };
    const timer = window.setTimeout(load, 0);
    window.addEventListener("homeflix:history-changed", load);
    return () => { window.clearTimeout(timer); window.removeEventListener("homeflix:history-changed", load); };
  }, [activeUserId]);

  useEffect(() => {
    if (!history.length || initialScrollRestoredRef.current) return;
    initialScrollRestoredRef.current = true;
    const timer = window.setTimeout(() => scrollRef.current?.scrollTo({ left: 0, behavior: "auto" }), 0);
    return () => window.clearTimeout(timer);
  }, [history.length]);

  if (!history.length) return null;

  const handleRemove = (event: React.MouseEvent, item: LocalWatchProgress) => {
    event.preventDefault();
    event.stopPropagation();
    listLocalProgress(activeUserId).filter((entry) => entry.source === item.source && entry.slug === item.slug).forEach((entry) => removeLocalProgress({ source: entry.source, slug: entry.slug, episodeName: entry.episodeName }, activeUserId));
    setHistory((previous) => previous.filter((entry) => !(entry.source === item.source && entry.slug === item.slug)));
  };

  const scrollHistory = (direction: "left" | "right") => {
    const track = scrollRef.current;
    if (!track) return;
    const offset = Math.max(360, track.clientWidth * 0.82);
    track.scrollBy({ left: direction === "left" ? -offset : offset, behavior: "smooth" });
  };

  const handleTrackKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      scrollHistory("left");
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      scrollHistory("right");
    }
  };

  return (
    <section className="hf-history-rail">
      <div className="hf-rail__heading">
        <div className="hf-rail__heading-copy"><p className="hf-rail__eyebrow"><Clock size={12} weight="fill" /> Lịch sử xem của bạn</p><h2>Phim đang xem</h2></div>
        <div className="hf-rail__controls" aria-label="Điều khiển lịch sử xem"><button type="button" onClick={() => scrollHistory("left")} aria-label="Cuộn lịch sử xem sang trái"><CaretLeft size={15} weight="bold" /></button><button type="button" onClick={() => scrollHistory("right")} aria-label="Cuộn lịch sử xem sang phải"><CaretRight size={15} weight="bold" /></button></div>
      </div>
      <div ref={scrollRef} className="hf-history-rail__track" tabIndex={0} role="region" aria-label="Danh sách phim đang xem" onKeyDown={handleTrackKeyDown}>
        {history.map((item) => {
          const percent = item.totalSeconds > 0 ? Math.min(100, Math.round((item.progressSeconds / item.totalSeconds) * 100)) : 0;
          const thumbnail = getOptimizedImageUrl(item.backdropUrl || item.posterUrl, { width: 480, height: 270, quality: 80 });
          const watchHref = `/watch/${item.source}/${item.slug}?episode=${encodeURIComponent(item.episodeName)}`;
          const movieLabel = item.name || item.slug;

          return (
            <div key={`${item.source}-${item.slug}-${item.episodeName}`} className="hf-history-card group">
              <div className="hf-history-card__image">
                <Link
                  href={watchHref}
                  className="hf-history-card__link"
                  aria-label={`Xem tiếp ${movieLabel}, ${item.episodeName}`}
                >
                  <Image src={thumbnail} alt={movieLabel} fill sizes="(max-width: 680px) 78vw, 310px" unoptimized />
                  <span className="hf-history-card__shade" aria-hidden="true" />
                  <span className="hf-history-card__play" aria-hidden="true"><Play size={15} weight="fill" /></span>
                  <span className="hf-history-card__episode">{item.episodeName}</span>
                </Link>
                <button
                  type="button"
                  className="hf-history-card__remove"
                  onClick={(event) => handleRemove(event, item)}
                  title="Xóa khỏi lịch sử"
                  aria-label={`Xóa ${movieLabel} khỏi lịch sử`}
                >
                  <Trash size={16} weight="bold" />
                </button>
              </div>
              <Link href={watchHref} className="hf-history-card__body-link">
                <div className="hf-history-card__body">
                  <strong>{movieLabel}</strong>
                  <ProgressBar value={Math.max(4, percent)} label={`Đã xem ${percent}%`} />
                  <div className="hf-history-card__meta"><span>Đã xem {percent}%</span><span>{item.source}</span></div>
                </div>
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}
