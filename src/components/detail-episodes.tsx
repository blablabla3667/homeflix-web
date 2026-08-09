"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CaretRight, MagnifyingGlass, Television } from "@phosphor-icons/react";
import { ProgressBar } from "@/components/ui/progress-bar";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { listLocalProgress } from "@/services/history/history-storage";
import { normalizeEpisodeName } from "@/services/history/episode-name";
import type { ApiSource, EpisodeServer } from "@/sources/types";

export function DetailEpisodes({ source, slug, servers }: { source: ApiSource; slug: string; servers: EpisodeServer[] }) {
  const { user } = useAuthUser();
  const activeUserId = user?.id || "guest";
  const [activeServer, setActiveServer] = useState(servers[0]?.name || "");
  const [query, setQuery] = useState("");
  const [progressByEpisode, setProgressByEpisode] = useState<Record<string, number>>({});
  const selectedServer = servers.find((server) => server.name === activeServer) || servers[0];
  const filteredEpisodes = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return (selectedServer?.episodes || []).filter((episode) => !normalized || episode.name.toLowerCase().includes(normalized));
  }, [query, selectedServer]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const progress = listLocalProgress(activeUserId)
        .filter((entry) => entry.source === source && entry.slug === slug)
        .reduce<Record<string, number>>((result, entry) => {
          const percent = entry.totalSeconds > 0 ? Math.min(100, Math.round((entry.progressSeconds / entry.totalSeconds) * 100)) : 0;
          result[normalizeEpisodeName(entry.episodeName)] = percent;
          return result;
        }, {});
      setProgressByEpisode(progress);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeUserId, slug, source]);

  if (!servers.length) {
    return <div className="hf-detail-empty"><Television size={24} weight="duotone" /><span>Danh sách tập đang được cập nhật.</span></div>;
  }

  return (
    <div className="hf-detail-episode-browser">
      <div className="hf-detail-episode-tools">
        <div className="hf-detail-episode-tabs" role="group" aria-label="Nguồn tập phim">
          {servers.map((server) => <button key={server.name} type="button" aria-pressed={selectedServer?.name === server.name} className={`hf-detail-episode-tab ${selectedServer?.name === server.name ? "hf-detail-episode-tab--active" : ""}`} onClick={() => { setActiveServer(server.name); setQuery(""); }}>{server.name || "Direct HLS"}<span>{server.episodes.length}</span></button>)}
        </div>
        <label className="hf-detail-episode-search">
          <MagnifyingGlass size={16} aria-hidden="true" />
          <span className="sr-only">Tìm tập phim</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm tập..." aria-label="Tìm tập phim" />
        </label>
      </div>

      {filteredEpisodes.length ? <div className="hf-detail-episode-buttons">{filteredEpisodes.map((episode) => {
        const percent = progressByEpisode[normalizeEpisodeName(episode.name)] || 0;
        return <Link key={`${selectedServer?.name}-${episode.name}`} href={`/watch/${source}/${slug}?episode=${encodeURIComponent(episode.name)}`} className={`hf-detail-episode-button ${percent > 0 ? "hf-detail-episode-button--watched" : ""}`} aria-label={`Xem tập ${episode.name}`}>
          <span className="hf-detail-episode-button__copy"><strong>{episode.name}</strong>{percent > 0 ? <small>Đã xem {percent}%</small> : <small>Chưa xem</small>}</span>
          <CaretRight size={14} weight="bold" aria-hidden="true" />
          {percent > 0 ? <ProgressBar value={percent} label={`Đã xem tập ${episode.name} ${percent}%`} /> : null}
        </Link>;
      })}</div> : <div className="hf-detail-empty hf-detail-empty--compact"><MagnifyingGlass size={22} weight="duotone" /><span>Không có tập khớp với “{query}”.</span></div>}
    </div>
  );
}
